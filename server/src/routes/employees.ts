import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import pool from '../db/pool';
import { AuthRequest, requireAuth, requireEmployee } from '../middleware/auth';
import { uploadFile } from '../services/storage';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only images are allowed'));
  },
});

function computeLevel(totalMinutes: number) {
  const level = Math.min(1000, Math.floor(totalMinutes / 1000));
  const xpInLevel = totalMinutes % 1000;
  const taxRate = Math.max(10, 25 - level * 0.015);
  return { level, xp: xpInLevel, xpToNext: 1000, totalMinutes, taxRate: parseFloat(taxRate.toFixed(2)) };
}

// ─── Get employee profile ───
router.get('/profile', requireAuth, requireEmployee, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT id, username, email, rate_per_minute, is_active, total_minutes,
              profile_picture_url, banner_url, bio, latitude, longitude, created_at
       FROM employees WHERE id = $1`,
      [req.auth!.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Employee not found' });
      return;
    }
    const emp = result.rows[0];
    const levelInfo = computeLevel(emp.total_minutes || 0);
    res.json({ ...emp, ...levelInfo });
  } catch (err) {
    console.error('Get profile error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Couldn’t load your profile. Please try again.' });
  }
});

// ─── Update profile (bio, pictures) ───
router.patch('/profile', requireAuth, requireEmployee, upload.fields([
  { name: 'profile_picture', maxCount: 1 },
  { name: 'banner', maxCount: 1 },
]), async (req: AuthRequest, res: Response) => {
  try {
    const employeeId = req.auth!.userId;
    const { bio } = req.body;
    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;

    const updates: string[] = [];
    const values: any[] = [];
    let paramIdx = 1;

    if (bio !== undefined) {
      if (String(bio).length > 500) {
        res.status(400).json({ error: 'Bio must be 500 characters or less' });
        return;
      }
      updates.push(`bio = $${paramIdx++}`);
      values.push(String(bio));
    }

    if (files?.profile_picture?.[0]) {
      const f = files.profile_picture[0];
      const destinationPath = `employee-assets/${employeeId}/profile.${f.mimetype.split('/')[1]}`;
      const url = await uploadFile(f.buffer, f.mimetype, destinationPath);
      updates.push(`profile_picture_url = $${paramIdx++}`);
      values.push(url);
    }
    if (files?.banner?.[0]) {
      const f = files.banner[0];
      const destinationPath = `employee-assets/${employeeId}/banner.${f.mimetype.split('/')[1]}`;
      const url = await uploadFile(f.buffer, f.mimetype, destinationPath);
      updates.push(`banner_url = $${paramIdx++}`);
      values.push(url);
    }

    if (updates.length === 0) {
      res.status(400).json({ error: 'No profile data to update' });
      return;
    }

    const q = `UPDATE employees SET ${updates.join(', ')} WHERE id = $${paramIdx} RETURNING *`;
    values.push(employeeId);

    const { rows } = await pool.query(q, values);
    res.json(rows[0]);

  } catch (err) {
    console.error('Update profile error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Couldn\u2019t update profile' });
  }
});

// ─── Update location ───
router.patch('/profile/location', requireAuth, requireEmployee, async (req: AuthRequest, res: Response) => {
  const { latitude, longitude } = req.body;
  const employeeId = req.auth!.userId;

  if (typeof latitude !== 'number' || typeof longitude !== 'number') {
    return res.status(400).json({ error: 'Invalid latitude or longitude' });
  }

  // Basic validation for coordinate ranges
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return res.status(400).json({ error: 'Latitude or longitude out of bounds.' });
  }

  try {
    await pool.query(
      `UPDATE employees
       SET latitude = $1, longitude = $2, last_location_update = NOW()
       WHERE id = $3`,
      [latitude, longitude, employeeId]
    );
    res.status(204).send();
  } catch (err) {
    console.error('Update location error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Failed to update location' });
  }
});


// ─── Get all-time earnings and stats ───
router.get('/earnings', requireAuth, requireEmployee, async (req: AuthRequest, res: Response) => {
  try {
    const employeeId = req.auth!.userId;
    const result = await pool.query(
      `SELECT
        (SELECT COALESCE(SUM(price),0) FROM jobs WHERE employee_id = $1 AND status = 'completed' AND completed_at >= date_trunc('day', NOW())) as today,
        (SELECT COALESCE(SUM(price),0) FROM jobs WHERE employee_id = $1 AND status = 'completed' AND completed_at >= date_trunc('week', NOW())) as this_week,
        (SELECT COALESCE(SUM(price),0) FROM jobs WHERE employee_id = $1 AND status = 'completed' AND completed_at >= date_trunc('month', NOW())) as this_month,
        (SELECT total_minutes FROM employees WHERE id = $1) as total_minutes,
        (SELECT COUNT(*) FROM jobs WHERE employee_id = $1) as job_count
      `,
      [employeeId]
    );

    const recentJobsResult = await pool.query(
      `SELECT j.id, j.price, j.completed_at, c.first_name as client_first_name, c.last_name as client_last_name
       FROM jobs j
       JOIN clients c ON j.client_id = c.id
       WHERE j.employee_id = $1 AND j.status = 'completed'
       ORDER BY j.completed_at DESC LIMIT 5`,
      [employeeId]
    );

    const earnings = result.rows[0];
    const levelInfo = computeLevel(earnings.total_minutes || 0);

    const employeeData = await pool.query('SELECT rate_per_minute FROM employees WHERE id = $1', [employeeId]);
    const ratePerMinute = employeeData.rows.length > 0 ? employeeData.rows[0].rate_per_minute : 0;
    const allTimeGross = parseFloat(earnings.total_minutes) * ratePerMinute;
    const taxRate = levelInfo.taxRate / 100;

    const recentJobs = recentJobsResult.rows.map(j => {
      const gross = parseFloat(j.price);
      const tax = parseFloat((gross * taxRate).toFixed(2));
      return {
        id: j.id,
        completed_at: j.completed_at,
        gross_earnings: gross,
        client_name: `${j.client_first_name} ${j.client_last_name}`.trim(),
        tax_amount: tax,
        net_earnings: parseFloat((gross - tax).toFixed(2)),
      };
    });

    res.json({
      today: parseFloat(earnings.today),
      this_week: parseFloat(earnings.this_week),
      this_month: parseFloat(earnings.this_month),
      all_time_gross: allTimeGross,
      all_time_tax: parseFloat((allTimeGross * taxRate).toFixed(2)),
      all_time_net: parseFloat((allTimeGross * (1 - taxRate)).toFixed(2)),
      tax_rate_percent: levelInfo.taxRate,
      total_jobs: parseInt(earnings.job_count, 10),
      level: levelInfo.level,
      recent_jobs: recentJobs,
    });
  } catch (err) {
    console.error('Get earnings error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Failed to fetch earnings' });
  }
});

export default router;
