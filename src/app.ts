import cookie from '@fastify/cookie';
import formbody from '@fastify/formbody';
import Fastify, { type FastifyInstance } from 'fastify';
import type pg from 'pg';
import { registerAuthRoutes } from './auth/routes.ts';
import { registerSessions } from './auth/sessions.ts';
import { registerOrganizerRoutes } from './events/organizer-routes.ts';
import { registerShowcaseRoutes } from './events/showcase-routes.ts';
import { partnerRoutes } from './partner/routes.ts';
import { registerTicketRoutes } from './tickets/routes.ts';
import { html, page, sendHtml } from './web/html.ts';

export async function buildApp(pool: pg.Pool): Promise<FastifyInstance> {
  const app = Fastify({ routerOptions: { maxParamLength: 500 } });
  app.decorate('pool', pool);
  // Antes do que é do site: a API não herda sessão, formulários nem páginas de erro em HTML.
  await app.register(partnerRoutes, { prefix: '/api/partner' });
  await app.register(cookie);
  await app.register(formbody);
  registerSessions(app);
  app.addHook('onRequest', async (request, reply) => {
    if (request.url.includes('%00')) return reply.callNotFound();
  });

  app.setNotFoundHandler((request, reply) =>
    sendHtml(
      reply.code(404),
      page({ title: 'Página não encontrada', user: request.user, body: html`<p>O endereço não existe.</p>` }),
    ),
  );
  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    const status = error.statusCode ?? 500;
    if (status >= 500) console.error(error);
    return sendHtml(
      reply.code(status),
      page({ title: 'Algo deu errado', user: request.user, body: html`<p>Não foi possível atender o pedido.</p>` }),
    );
  });

  registerAuthRoutes(app);
  registerShowcaseRoutes(app);
  registerTicketRoutes(app);
  registerOrganizerRoutes(app);
  return app;
}
