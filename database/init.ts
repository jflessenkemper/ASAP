import type { SQLiteDatabase } from 'expo-sqlite';

const TECH_PROBLEMS = [
  'My computer won\'t turn on',
  'Slow internet connection',
  'Software installation help',
  'Virus or malware removal',
  'Email setup or issues',
  'Printer not working',
  'Wi-Fi connectivity problems',
  'Data backup & recovery',
  'Screen or display issues',
  'Keyboard or mouse not working',
  'Operating system update',
  'Password reset assistance',
  'Phone or tablet setup',
  'Smart home device help',
  'Other',
];

export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS CompanyDivisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS SpecificTechnologyProblems (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      division_id INTEGER NOT NULL,
      description TEXT NOT NULL,
      FOREIGN KEY (division_id) REFERENCES CompanyDivisions(id)
    );
  `);

  const existing = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM CompanyDivisions'
  );

  if (existing && existing.count > 0) return;

  await db.execAsync(
    `INSERT INTO CompanyDivisions (name) VALUES ('🖥️ Technology');`
  );

  const division = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM CompanyDivisions LIMIT 1'
  );

  if (!division) return;

  const placeholders = TECH_PROBLEMS.map(() => `(${division.id}, ?)`).join(', ');
  await db.runAsync(
    `INSERT INTO SpecificTechnologyProblems (division_id, description) VALUES ${placeholders}`,
    TECH_PROBLEMS
  );
}
