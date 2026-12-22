import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { parsePriceCents, parseStartsAt } from '../src/events/input.ts';
import { formatMoney, toLocalInput } from '../src/web/format.ts';
import { Browser, createEvent, createTestApp, eventForm, signIn, type TestApp } from './helpers.ts';

let t: TestApp;
before(async () => {
  t = await createTestApp();
});
after(() => t.close());

const manage = (id: string) => `/organizador/eventos/${id}`;
const countEvents = async () => (await t.pool.query('SELECT count(*)::int AS n FROM events')).rows[0].n;
const yesterday = () => toLocalInput(new Date(Date.now() - 24 * 60 * 60 * 1000));

test('preço e data são convertidos sem perda', () => {
  for (const [text, cents] of [
    ['100', 10000], ['100,00', 10000], ['100.00', 10000], ['1.234,56', 123456], ['R$ 0,01', 1], ['19,9', 1990], ['1.000', 100000],
  ] as const) {
    assert.equal(parsePriceCents(text), cents, text);
  }
  for (const text of ['', '0', '0,00', '-1', 'abc', '1,234', '1e3', '99999999999']) assert.equal(parsePriceCents(text), null, text);
  assert.equal(parseStartsAt('2099-12-05T21:00')?.toISOString(), '2099-12-06T00:00:00.000Z');
  assert.equal(parseStartsAt('2099-02-30T21:00'), null);
  assert.equal(formatMoney(123456), 'R$ 1.234,56');
  assert.equal(formatMoney(35000), 'R$ 350,00');
});

const invalid: Partial<typeof eventForm>[] = [
  { name: ' ' }, { venue: '' }, { startsAt: '' }, { capacity: '0' }, { capacity: '1.5' }, { capacity: '' },
  { capacity: '-1' }, { price: '0' }, { price: '-5' }, { price: 'x' },
];

test('criação rejeita dados inválidos e data passada (R01)', async () => {
  const a = await signIn(t.app, 'a');
  const before = await countEvents();
  for (const change of [...invalid, { startsAt: yesterday() }]) {
    assert.equal((await a.post('/organizador/eventos/novo', { ...eventForm, ...change })).statusCode, 422, JSON.stringify(change));
  }
  assert.equal(await countEvents(), before);
});

test('edição aplica a mesma validação (R01) e grava dados válidos (R04)', async () => {
  const a = await signIn(t.app, 'a');
  const id = await createEvent(a);
  const row = async () => (await t.pool.query('SELECT * FROM events WHERE id = $1', [id])).rows[0];
  const original = await row();
  for (const change of [...invalid, { startsAt: yesterday() }]) {
    assert.match((await a.post(`${manage(id)}/editar`, { ...eventForm, ...change })).body, /flash error/);
  }
  assert.deepEqual(await row(), original);

  const edited = await a.post(`${manage(id)}/editar`, {
    name: 'Samba', startsAt: '2099-01-02T03:04', venue: 'Rua', capacity: '7', price: '12,50',
  });
  assert.equal(edited.url, manage(id));
  for (const text of ['Samba', '02/01/2099 às 03:04', 'Rua', 'R$ 12,50']) assert.ok(edited.body.includes(text), text);
});

test('rascunho fica fora da vitrine e publicado aparece (R02)', async () => {
  const a = await signIn(t.app, 'a');
  const visitor = new Browser(t.app);
  const id = await createEvent(a, { name: 'Segredo' }, false);
  assert.ok(!(await visitor.get('/')).body.includes('Segredo'));
  assert.equal((await visitor.get(`/eventos/${id}`)).statusCode, 404);

  await a.post(`${manage(id)}/publicar`);
  const showcase = await visitor.get('/');
  assert.ok(showcase.body.includes('Segredo') && showcase.body.includes('R$ 100,00'));
  assert.equal((await visitor.get(`/eventos/${id}`)).statusCode, 200);
});

test('cada um só opera os próprios eventos (R13)', async () => {
  const a = await signIn(t.app, 'a');
  const b = await signIn(t.app, 'b');
  const id = await createEvent(a, { name: 'Só do A' }, false);
  await createEvent(b, { name: 'Só do B' });

  assert.ok(!(await a.get('/organizador/eventos')).body.includes('Só do B'));
  assert.ok(!(await b.get('/organizador/eventos')).body.includes('Só do A'));

  const participant = await signIn(t.app, 'participant');
  const visitor = new Browser(t.app);
  for (const [browser, status] of [[b, 404], [participant, 403], [visitor, 200]] as const) {
    for (const response of [
      await browser.get(manage(id)),
      await browser.post(`${manage(id)}/editar`, { ...eventForm, name: 'Invadido' }),
      await browser.post(`${manage(id)}/publicar`),
    ]) {
      assert.equal(response.statusCode, status);
      assert.ok(!response.body.includes('Só do A'));
      if (browser === visitor) assert.equal(response.url, '/entrar');
    }
  }
  const row = (await t.pool.query('SELECT name, status FROM events WHERE id = $1', [id])).rows[0];
  assert.deepEqual(row, { name: 'Só do A', status: 'draft' });
});

test('id impossível responde 404', async () => {
  const a = await signIn(t.app, 'a');
  assert.equal((await a.get('/organizador/eventos/%00')).statusCode, 404);
  assert.equal((await a.get('/eventos/%00')).statusCode, 404);
});
