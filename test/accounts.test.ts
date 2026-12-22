import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { seed } from '../src/seed.ts';
import { Browser, createTestApp, signIn, signUp, type TestApp } from './helpers.ts';

let t: TestApp;
before(async () => {
  t = await createTestApp();
});
after(() => t.close());

test('participante cria conta, sai e entra de novo', async () => {
  const browser = new Browser(t.app);
  const created = await browser.post('/cadastro', { name: 'Ana', email: 'Ana@example.com', password: 'segredo' });
  assert.equal(created.statusCode, 200);
  assert.match(created.body, /Ana/);

  const oldCookie = browser.cookie;
  await browser.post('/sair');
  assert.equal(browser.cookie, '');
  browser.cookie = oldCookie;
  assert.match((await browser.get('/')).body, /href="\/entrar"/, 'a sessão encerrada não vale mais');

  await browser.post('/entrar', { email: 'ana@example.com', password: 'segredo' });
  assert.match((await browser.get('/')).body, /Ana/);
});

test('cadastro rejeita e-mail repetido, e-mail inválido e campo vazio', async () => {
  for (const form of [
    { name: 'X', email: 'participante@catraca.test', password: 'x' },
    { name: 'X', email: 'sem-arroba', password: 'x' },
    { name: '', email: 'x@example.com', password: 'x' },
    { name: 'X', email: 'x@example.com', password: '' },
  ]) {
    const browser = new Browser(t.app);
    assert.equal((await browser.post('/cadastro', form)).statusCode, 422);
    assert.equal(browser.cookie, '');
  }
});

test('senha errada não abre sessão', async () => {
  const browser = new Browser(t.app);
  const response = await browser.post('/entrar', { email: 'participante@catraca.test', password: 'errada' });
  assert.equal(response.statusCode, 401);
  assert.match(response.body, /E-mail ou senha incorretos/);
  assert.equal(browser.cookie, '');
});

test('cadastro nunca cria organizador (R13)', async () => {
  const browser = new Browser(t.app);
  await browser.post('/cadastro', { name: 'M', email: 'm@example.com', password: 'x', role: 'organizer' });
  assert.equal((await browser.get('/organizador/eventos')).statusCode, 403);
});

test('área de organizador só abre para organizador (R13)', async () => {
  assert.equal((await (await signIn(t.app, 'a')).get('/organizador/eventos')).statusCode, 200);
  assert.equal((await (await signUp(t.app, 'p@example.com')).get('/organizador/eventos')).statusCode, 403);
  assert.equal((await new Browser(t.app).get('/organizador/eventos')).url, '/entrar');
});

test('seed roda de novo sem duplicar', async () => {
  const count = async () =>
    (await t.pool.query(`SELECT role, count(*)::int AS n FROM users WHERE email LIKE '%@catraca.test' GROUP BY role ORDER BY role`)).rows;
  await seed(t.pool);
  await seed(t.pool);
  assert.deepEqual(await count(), [
    { role: 'organizer', n: 2 },
    { role: 'participant', n: 1 },
  ]);
});

test('texto do usuário sai escapado no HTML', async () => {
  const browser = new Browser(t.app);
  const response = await browser.post('/cadastro', { name: '<script>x</script>', email: 'h@example.com', password: 'x' });
  assert.doesNotMatch(response.body, /<script>/);
  assert.match(response.body, /&lt;script&gt;/);
});
