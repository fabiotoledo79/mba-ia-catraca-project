import { pathToFileURL } from 'node:url';
import { hashPassword } from './auth/passwords.ts';
import { config } from './config.ts';
import { createPool, type Db } from './db/pool.ts';
import { newId } from './ids.ts';

export const seedUsers = [
  { name: 'Organizadora A', email: 'organizador.a@catraca.test', password: 'organizador-a', role: 'organizer' },
  { name: 'Organizador B', email: 'organizador.b@catraca.test', password: 'organizador-b', role: 'organizer' },
  { name: 'Participante Seed', email: 'participante@catraca.test', password: 'participante', role: 'participant' },
];

export async function seed(db: Db): Promise<void> {
  for (const user of seedUsers) {
    await db.query(
      `INSERT INTO users (id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO UPDATE
       SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, role = EXCLUDED.role`,
      [newId('usr'), user.name, user.email, await hashPassword(user.password), user.role],
    );
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const pool = createPool(config.databaseUrl);
  await seed(pool);
  await pool.end();
  console.log('Seed carregada.');
}
