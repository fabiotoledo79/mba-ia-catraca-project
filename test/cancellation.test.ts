import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { cancelEvent } from '../src/events/cancellation.ts';
import { publishEvent, updateEvent } from '../src/events/service.ts';
import { type Browser, createEvent, createTestApp, signIn, type TestApp } from './helpers.ts';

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
