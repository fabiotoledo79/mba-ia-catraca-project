import type { FastifyInstance } from 'fastify';
import { field, type FormBody } from '../web/form.ts';
import { html, page, sendHtml } from '../web/html.ts';
import { authenticate, isValidEmail, registerParticipant, type User } from './accounts.ts';
import { endSession, requireRole, startSession, takeFlash } from './sessions.ts';

const homeOf = (user: User) => (user.role === 'organizer' ? '/organizador/eventos' : '/');

function signUpPage(user: User | null, values: { name: string; email: string }, error?: string) {
  return page({
    title: 'Criar conta',
    user,
    flash: error ? { kind: 'error', text: error } : null,
    body: html`<form class="stack" method="post" action="/cadastro">
<label>Nome <input name="name" value="${values.name}" required></label>
<label>E-mail <input name="email" type="email" value="${values.email}" required></label>
<label>Senha <input name="password" type="password" required></label>
<button>Criar conta</button>
</form>`,
  });
}

function signInPage(user: User | null, email: string, error?: string) {
  return page({
    title: 'Entrar',
    user,
    flash: error ? { kind: 'error', text: error } : null,
    body: html`<form class="stack" method="post" action="/entrar">
<label>E-mail <input name="email" type="email" value="${email}" required></label>
<label>Senha <input name="password" type="password" required></label>
<button>Entrar</button>
</form>`,
  });
}

/** A senha não passa por trim: espaços fazem parte dela. */
function passwordOf(body: FormBody): string {
  return typeof body?.password === 'string' ? body.password : '';
}

export function registerAuthRoutes(app: FastifyInstance): void {
  app.get('/cadastro', (request, reply) => sendHtml(reply, signUpPage(request.user, { name: '', email: '' })));

  app.post<{ Body: FormBody }>('/cadastro', async (request, reply) => {
    const name = field(request.body, 'name');
    const email = field(request.body, 'email');
    const password = passwordOf(request.body);
    const fail = (error: string) => sendHtml(reply.code(422), signUpPage(request.user, { name, email }, error));

    if (!name || !password) return fail('Preencha nome, e-mail e senha.');
    if (!isValidEmail(email)) return fail('E-mail inválido.');
    const user = await registerParticipant(app.pool, { name, email, password });
    if (!user) return fail('Já existe uma conta com este e-mail.');
    await startSession(request, reply, user);
    return reply.redirect(homeOf(user), 303);
  });

  app.get('/entrar', (request, reply) => sendHtml(reply, signInPage(request.user, '')));

  app.post<{ Body: FormBody }>('/entrar', async (request, reply) => {
    const email = field(request.body, 'email');
    const user = await authenticate(app.pool, email, passwordOf(request.body));
    if (!user) return sendHtml(reply.code(401), signInPage(request.user, email, 'E-mail ou senha incorretos.'));
    await startSession(request, reply, user);
    return reply.redirect(homeOf(user), 303);
  });

  app.post('/sair', async (request, reply) => {
    await endSession(request, reply);
    return reply.redirect('/', 303);
  });

  app.get('/', async (request, reply) =>
    sendHtml(
      reply,
      page({
        title: 'Eventos',
        user: request.user,
        flash: await takeFlash(request),
        body: html`<p>Nenhum evento à venda.</p>`,
      }),
    ),
  );

  app.get('/organizador/eventos', { preHandler: requireRole('organizer') }, async (request, reply) =>
    sendHtml(
      reply,
      page({
        title: 'Meus eventos',
        user: request.user,
        flash: await takeFlash(request),
        body: html`<p>Nenhum evento criado.</p>`,
      }),
    ),
  );
}
