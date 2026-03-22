#!/usr/bin/env bash
set -e

echo "=== Installing client dependencies ==="
npm install

echo "=== Building Expo web frontend ==="
npx expo export --platform web

echo "=== Installing server dependencies ==="
cd server
npm ci

echo "=== Building server ==="
npm run build

echo "=== Running database migrations ==="
if [ -n "$DATABASE_URL" ]; then
  node -e "
  const { Pool } = require('pg');
  const fs = require('fs');
  const path = require('path');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true } });
  const dir = path.join(__dirname, 'src', 'db', 'migrations');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
  (async () => {
    await pool.query('CREATE TABLE IF NOT EXISTS applied_migrations (filename TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT NOW())');
    for (const file of files) {
      const { rows } = await pool.query('SELECT 1 FROM applied_migrations WHERE filename = \$1', [file]);
      if (rows.length === 0) {
        const sql = fs.readFileSync(path.join(dir, file), 'utf-8');
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          await client.query(sql);
          await client.query('INSERT INTO applied_migrations (filename) VALUES (\$1)', [file]);
          await client.query('COMMIT');
          console.log('Applied: ' + file);
        } catch (err) {
          await client.query('ROLLBACK');
          throw err;
        } finally {
          client.release();
        }
      } else {
        console.log('Skipped (already applied): ' + file);
      }
    }
    await pool.end();
    console.log('Migrations complete.');
  })().catch(e => { console.error('Migration failed (non-fatal):', e.message); pool.end(); });
  "
else
  echo "DATABASE_URL not set, skipping migrations"
fi

echo "=== Build complete ==="
