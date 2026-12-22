import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { LightMyRequestResponse } from 'fastify';
import type pg from 'pg';
import { buildApp } from '../src/app.ts';
import { config } from '../src/config.ts';
import { migrate } from '../src/db/migrate.ts';
import { createPool } from '../src/db/pool.ts';
import { seed, seedUsers } from '../src/seed.ts';

export type TestApp = { app: FastifyInstance; pool: pg.Pool; close: () => Promise<void> };

/** Aplicação com banco próprio, migrado e com a seed. */
export async function createTestApp(): Promise<TestApp> {
  const name = `test_${randomBytes(6).toString('hex')}`;
  const admin = createPool(config.databaseUrl);
  await admin.query(`CREATE DATABASE ${name}`);
  await admin.end();

  const url = new URL(config.databaseUrl);
  url.pathname = `/${name}`;
  const pool = createPool(url.href);
  await migrate(pool);
  await seed(pool);
  const app = await buildApp(pool);
  return {
    app,
    pool,
    close: async () => {
      await app.close();
      await pool.end();
    },
  };
}

/** Navegador mínimo: guarda o cookie e segue redirecionamentos. */
export class Browser {
  readonly app: FastifyInstance;
  cookie = '';
  constructor(app: FastifyInstance) {
    this.app = app;
  }

  async request(method: 'GET' | 'POST', url: string, form?: Record<string, string>): Promise<LightMyRequestResponse> {
    const response = await this.app.inject({
      method,
      url,
      headers: {
        ...(this.cookie && { cookie: this.cookie }),
        ...(form && { 'content-type': 'application/x-www-form-urlencoded' }),
      },
      ...(form && { payload: new URLSearchParams(form).toString() }),
    });
    const session = response.cookies.findLast((item) => item.name === 'catraca_session');
    if (session) this.cookie = session.value ? `catraca_session=${session.value}` : '';
    return response;
  }

  async get(url: string) {
    return this.follow(await this.request('GET', url));
  }

  async post(url: string, form: Record<string, string> = {}) {
    return this.follow(await this.request('POST', url, form));
  }

  private async follow(response: LightMyRequestResponse): Promise<LightMyRequestResponse & { url?: string }> {
    let current: LightMyRequestResponse & { url?: string } = response;
    while (current.statusCode === 303) {
      const url = String(current.headers.location);
      current = await this.request('GET', url);
      current.url = url;
    }
    return current;
  }
}

export async function signIn(app: FastifyInstance, who: 'a' | 'b' | 'participant'): Promise<Browser> {
  const user = seedUsers[{ a: 0, b: 1, participant: 2 }[who]];
  const browser = new Browser(app);
  await browser.post('/entrar', { email: user.email, password: user.password });
  return browser;
}

export async function signUp(app: FastifyInstance, email: string): Promise<Browser> {
  const browser = new Browser(app);
  await browser.post('/cadastro', { name: email, email, password: 'segredo' });
  return browser;
}

export const eventForm = {
  name: 'Jazz no Porão',
  startsAt: '2099-12-05T21:00',
  venue: 'Porão',
  capacity: '2',
  price: '100,00',
};

/** Cria um evento pela interface e devolve o id. */
export async function createEvent(
  organizer: Browser,
  overrides: Partial<typeof eventForm> = {},
  publish = true,
): Promise<string> {
  const response = await organizer.post('/organizador/eventos/novo', { ...eventForm, ...overrides });
  const id = response.url!.split('/').at(-1)!;
  if (publish) await organizer.post(`/organizador/eventos/${id}/publicar`);
  return id;
}
