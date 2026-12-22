import { createHash, randomBytes } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { html, page, sendHtml } from '../web/html.ts';
import type { Role, User } from './accounts.ts';

export type Flash = { kind: 'ok' | 'error'; text: string };

const cookieName = 'catraca_session';

declare module 'fastify' {
  interface FastifyRequest {
    user: User | null;
    sessionHash: string | null;
  }
  interface FastifyInstance {
    pool: pg.Pool;
  }
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export function registerSessions(app: FastifyInstance): void {
  app.decorateRequest('user', null);
  app.decorateRequest('sessionHash', null);
  app.addHook('preHandler', async (request) => {
    const token = request.cookies[cookieName];
    if (!token) return;
    const tokenHash = hashToken(token);
    const result = await app.pool.query<User>(
      `SELECT u.id, u.name, u.email, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1`,
      [tokenHash],
    );
    if (!result.rows[0]) return;
    request.user = result.rows[0];
    request.sessionHash = tokenHash;
  });
}

export async function startSession(request: FastifyRequest, reply: FastifyReply, user: User): Promise<void> {
  await endSession(request, reply);
  const token = randomBytes(32).toString('hex');
  await request.server.pool.query('INSERT INTO sessions (token_hash, user_id) VALUES ($1, $2)', [
    hashToken(token),
    user.id,
  ]);
  reply.setCookie(cookieName, token, { path: '/', httpOnly: true, sameSite: 'lax' });
}

export async function endSession(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (request.sessionHash) {
    await request.server.pool.query('DELETE FROM sessions WHERE token_hash = $1', [request.sessionHash]);
  }
  reply.clearCookie(cookieName, { path: '/' });
}

/** Guarda a mensagem para a próxima página aberta nesta sessão. */
export async function setFlash(request: FastifyRequest, flash: Flash): Promise<void> {
  await request.server.pool.query('UPDATE sessions SET flash = $2 WHERE token_hash = $1', [
    request.sessionHash,
    JSON.stringify(flash),
  ]);
}

export async function takeFlash(request: FastifyRequest): Promise<Flash | null> {
  if (!request.sessionHash) return null;
  const result = await request.server.pool.query<{ flash: Flash }>(
    `WITH taken AS (SELECT token_hash, flash FROM sessions WHERE token_hash = $1 AND flash IS NOT NULL FOR UPDATE)
     UPDATE sessions s SET flash = NULL FROM taken t WHERE s.token_hash = t.token_hash RETURNING t.flash`,
    [request.sessionHash],
  );
  return result.rows[0]?.flash ?? null;
}

export function requireRole(role: Role) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.user) return reply.redirect('/entrar', 303);
    if (request.user.role !== role) {
      return sendHtml(
        reply.code(403),
        page({ title: 'Acesso negado', user: request.user, body: html`<p>Sua conta não tem acesso a esta área.</p>` }),
      );
    }
  };
}
