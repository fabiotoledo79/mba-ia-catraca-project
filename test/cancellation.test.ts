import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { cancelEvent } from '../src/events/cancellation.ts';
import { publishEvent, updateEvent } from '../src/events/service.ts';
import { settleDueCharges } from '../src/tickets/gateway.ts';
import { availableSeats } from '../src/tickets/seats.ts';
import { purchaseTicket } from '../src/tickets/service.ts';
import { Browser, createEvent, createTestApp, eventForm, signIn, type TestApp } from './helpers.ts';

let t: TestApp;
let a: Browser;
let organizerId: string;
before(async () => {
  t = await createTestApp();
  a = await signIn(t.app, 'a');
  organizerId = (await t.pool.query(`SELECT id FROM users WHERE email = 'organizador.a@catraca.test'`)).rows[0].id;
});
after(() => t.close());

const eventRow = async (id: string) => (await t.pool.query('SELECT * FROM events WHERE id = $1', [id])).rows[0];
const cancel = (id: string) => cancelEvent(t.pool, id, organizerId);
const approved = '4000000000000001';
const declined = '4000000000000002';
const buy = (eventId: string, cardNumber = approved) =>
  purchaseTicket(t.pool, { eventId, buyerEmail: 'x@example.com', participantId: null, channel: 'api', cardNumber });
const statusesOf = async (id: string): Promise<string[]> =>
  (await t.pool.query('SELECT status FROM tickets WHERE event_id = $1 ORDER BY created_at', [id])).rows.map(
    (row) => row.status,
  );

test('só evento publicado é cancelado; rascunho continua publicável (CA-F05-1)', async () => {
  const id = await createEvent(a, {}, false);
  assert.equal((await cancel(id))?.ok, false);
  assert.equal((await eventRow(id)).status, 'draft');
  assert.deepEqual(await publishEvent(t.pool, id, organizerId), { ok: true });
  assert.deepEqual(await cancel(id), { ok: true });
  assert.equal((await eventRow(id)).status, 'cancelled');
});

test('evento cancelado recusa edição, publicação e novo cancelamento (CA-F05-2)', async () => {
  const id = await createEvent(a);
  await cancel(id);
  const row = await eventRow(id);
  const input = { name: 'Outro', startsAt: new Date('2099-01-01T00:00:00Z'), venue: 'Outro', capacity: 9, priceCents: 1 };
  assert.equal((await updateEvent(t.pool, id, organizerId, input))?.ok, false);
  assert.equal((await publishEvent(t.pool, id, organizerId))?.ok, false);
  assert.equal((await cancel(id))?.ok, false);
  assert.deepEqual(await eventRow(id), row);
});

test('evento inexistente ou de outro organizador não é cancelado (CA-F05-3)', async () => {
  const id = await createEvent(a);
  assert.equal(await cancelEvent(t.pool, id, 'usr_outro'), null);
  assert.equal(await cancel('evt_nada'), null);
  assert.equal((await eventRow(id)).status, 'published');
});

test('confirmado vira estornado, pendente vira cancelado e a resposta tardia não muda nada (CX09)', async () => {
  const id = await createEvent(a, { capacity: '5' });
  const otherId = await createEvent(a);
  await buy(id, approved);
  await buy(id, declined);
  await buy(otherId, approved);
  await settleDueCharges(t.pool);
  await t.pool.query(`UPDATE tickets SET checked_in_at = now() WHERE event_id = $1 AND status = 'confirmed'`, [id]);
  await buy(id, approved);
  await buy(id, declined);

  await cancel(id);
  const expected = ['refunded', 'declined', 'cancelled', 'cancelled'];
  assert.deepEqual(await statusesOf(id), expected);
  await settleDueCharges(t.pool);
  assert.deepEqual(await statusesOf(id), expected);

  assert.deepEqual(await statusesOf(otherId), ['confirmed']);
  const checkedIn = await t.pool.query(
    `SELECT status FROM tickets WHERE event_id = $1 AND checked_in_at IS NOT NULL`,
    [id],
  );
  assert.deepEqual(checkedIn.rows, [{ status: 'refunded' }]);
  assert.equal(availableSeats(await eventRow(id), 0), 0);
  assert.deepEqual(await buy(id), { ok: false, error: 'event_not_available' });
});

test('ingresso confirmado pelo gateway durante o cancelamento vira estornado (CX09)', async () => {
  const id = await createEvent(a);
  await buy(id);
  const gateway = await t.pool.connect();
  let cancelling: ReturnType<typeof cancel>;
  try {
    await gateway.query('BEGIN');
    await gateway.query(`UPDATE tickets SET status = 'confirmed' WHERE event_id = $1`, [id]);
    cancelling = cancel(id);
    const waiting = `SELECT 1 FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock' AND query LIKE 'UPDATE tickets%'`;
    const deadline = Date.now() + 5_000;
    while ((await t.pool.query(waiting)).rowCount === 0) {
      assert.ok(Date.now() < deadline, 'o cancelamento não chegou a esperar pelo ingresso');
    }
    await gateway.query('COMMIT');
  } finally {
    gateway.release();
  }
  assert.deepEqual(await cancelling, { ok: true });
  assert.deepEqual(await statusesOf(id), ['refunded']);
});

test('cancelar em meio a compras e respostas simultâneas não deixa ingresso para trás (CX09)', async () => {
  for (let round = 0; round < 10; round++) {
    const id = await createEvent(a, { capacity: '30' });
    const early = await Promise.all(Array.from({ length: 5 }, () => buy(id)));
    const [cancelled, ...purchases] = await Promise.all([
      new Promise((resolve) => setTimeout(resolve, round)).then(() => cancel(id)),
      ...Array.from({ length: 25 }, () => buy(id)),
      settleDueCharges(t.pool),
      settleDueCharges(t.pool),
    ]);
    assert.deepEqual(cancelled, { ok: true });
    await settleDueCharges(t.pool);

    const statuses = await statusesOf(id);
    const sold = [...early, ...purchases].filter((result) => result?.ok).length;
    assert.equal(statuses.length, sold);
    assert.deepEqual(statuses.filter((status) => !['refunded', 'cancelled'].includes(status)), []);
  }
});

test('o dono cancela pela página de gestão, que fica sem edição nem publicação (CA-F05-1, CA-F05-2, CX08)', async () => {
  const id = await createEvent(a, { name: 'Samba da Laje' }, false);
  const path = `/organizador/eventos/${id}`;
  assert.ok(!(await a.get(path)).body.includes(`${path}/cancelar`));
  assert.match((await a.post(`${path}/cancelar`)).body, /flash error[\s\S]*<dd>rascunho</);
  assert.ok((await a.post(`${path}/publicar`)).body.includes(`action="${path}/cancelar"`));

  const cancelled = await a.post(`${path}/cancelar`);
  assert.equal(cancelled.url, path);
  assert.match(cancelled.body, /Evento cancelado\.<[\s\S]*<dd>cancelado</);
  for (const action of ['editar', 'publicar', 'cancelar']) {
    assert.ok(!cancelled.body.includes(`${path}/${action}`), action);
    const denied = await a.post(`${path}/${action}`, { ...eventForm, name: 'Outro nome' });
    assert.match(denied.body, /flash error/);
    assert.match(denied.body, /<h1>Samba da Laje<[\s\S]*<dd>cancelado</);
  }
});

test('evento cancelado sai da vitrine e recusa compra (CX08)', async () => {
  const id = await createEvent(a);
  await a.post(`/organizador/eventos/${id}/cancelar`);
  const visitor = new Browser(t.app);
  assert.ok(!(await visitor.get('/')).body.includes(id));
  assert.equal((await visitor.get(`/eventos/${id}`)).statusCode, 404);
  const participant = await signIn(t.app, 'participant');
  assert.match((await participant.post(`/eventos/${id}/comprar`, { cardNumber: approved })).body, /não aceita compras/);
  assert.deepEqual(await statusesOf(id), []);
});

test('outro organizador, participante e visitante não cancelam pela rota (CA-F05-3)', async () => {
  const id = await createEvent(a);
  const path = `/organizador/eventos/${id}/cancelar`;
  assert.equal((await (await signIn(t.app, 'b')).post(path)).statusCode, 404);
  assert.equal((await (await signIn(t.app, 'participant')).post(path)).statusCode, 403);
  assert.equal((await new Browser(t.app).post(path)).url, '/entrar');
  assert.equal((await a.post('/organizador/eventos/evt_nada/cancelar')).statusCode, 404);
  assert.equal((await eventRow(id)).status, 'published');
});
