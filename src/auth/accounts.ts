import type { Db } from '../db/pool.ts';
import { newId } from '../ids.ts';
import { hashPassword, verifyPassword } from './passwords.ts';

export type Role = 'organizer' | 'participant';
export type User = { id: string; name: string; email: string; role: Role };

const emailPattern = /^[^\s@\x00]+@[^\s@\x00]+\.[^\s@\x00]+$/;

export function isValidEmail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 254 && emailPattern.test(value);
}

export async function registerParticipant(
  db: Db,
  input: { name: string; email: string; password: string },
): Promise<User | null> {
  const result = await db.query<User>(
    `INSERT INTO users (id, name, email, password_hash, role)
     VALUES ($1, $2, $3, $4, 'participant')
     ON CONFLICT (email) DO NOTHING
     RETURNING id, name, email, role`,
    [newId('usr'), input.name, input.email.toLowerCase(), await hashPassword(input.password)],
  );
  return result.rows[0] ?? null;
}

export async function authenticate(db: Db, email: string, password: string): Promise<User | null> {
  const result = await db.query<User & { password_hash: string }>(
    'SELECT id, name, email, role, password_hash FROM users WHERE email = $1',
    [email.toLowerCase()],
  );
  const row = result.rows[0];
  if (!row || !(await verifyPassword(password, row.password_hash))) return null;
  return { id: row.id, name: row.name, email: row.email, role: row.role };
}
