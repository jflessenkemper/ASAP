import type { SQLiteDatabase } from 'expo-sqlite';

export interface CompanyDivision {
  id: number;
  name: string;
}

export interface TechProblem {
  id: number;
  division_id: number;
  description: string;
}

export async function getCompanyDivisions(db: SQLiteDatabase): Promise<CompanyDivision[]> {
  return db.getAllAsync<CompanyDivision>('SELECT * FROM CompanyDivisions ORDER BY id');
}

export async function getSpecificProblems(
  db: SQLiteDatabase,
  divisionId: number
): Promise<TechProblem[]> {
  return db.getAllAsync<TechProblem>(
    'SELECT * FROM SpecificTechnologyProblems WHERE division_id = ? ORDER BY id',
    [divisionId]
  );
}
