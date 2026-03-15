#!/usr/bin/env bash
set -e

echo "=== Installing client dependencies ==="
npm install

echo "=== Building Expo web frontend ==="
npx expo export --platform web

echo "=== Installing server dependencies ==="
cd server
npm install

echo "=== Building server ==="
npm run build

echo "=== Running database migrations ==="
if [ -n "$DATABASE_URL" ]; then
  node -e "
  const { Pool } = require('pg');
  const fs = require('fs');
  const path = require('path');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  const dir = path.join(__dirname, 'src', 'db', 'migrations');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
  (async () => {
    await pool.query('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT NOW())');
    for (const file of files) {
      const { rows } = await pool.query('SELECT 1 FROM _migrations WHERE name = \$1', [file]);
      if (rows.length === 0) {
        const sql = fs.readFileSync(path.join(dir, file), 'utf-8');
        await pool.query(sql);
        await pool.query('INSERT INTO _migrations (name) VALUES (\$1)', [file]);
        console.log('Applied: ' + file);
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
})().catch(e => { console.error(e); process.exit(1); });
"

echo "=== Build complete ==="
