import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { checkIn } from '../src/checkin/service.ts';
import { config } from '../src/config.ts';
import { settleDueCharges } from '../src/tickets/gateway.ts';
import { Browser, createEvent, createTestApp, signIn, type TestApp } from './helpers.ts';

let t: TestApp;
let a: Browser;
before(async () => {
  t = await createTestApp();
  a = await signIn(t.app, 'a');
});
after(() => t.close());

const manage = (id: string) => `/organizador/eventos/${id}`;
const headers = { 'x-api-key': config.partnerApiKey };

async function buy(eventId: string, ending: string): Promise<{ ticketId: string; code: string }> {
  const response = await t.app.inject({
    method: 'POST',
    url: `/api/partner/events/${eventId}/purchases`,
    headers,
    payload: { buyerEmail: 'x@example.com', cardNumber: `400000000000${ending}` },
  });
  assert.equal(response.statusCode, 202);
  return response.json();
}
const consult = async (id: string) => (await t.app.inject({ url: `/api/partner/tickets/${id}`, headers })).json();

async function door(eventId: string, code: string, browser = a) {
  const response = await browser.post(`${manage(eventId)}/checkin`, { code });
  assert.equal(response.url, manage(eventId));
  return response.body.match(/class="flash[^>]*>([^<]*)/)?.[1];
}

test('mensagens na ordem de R10, com ingresso da API (CX11, CX12, CX13)', async () => {
  const id = await createEvent(a, { capacity: '9' });
  const other = await createEvent(a);
  const confirmed = await buy(id, '0001');
  const declined = await buy(id, '0002');
  const foreign = await buy(other, '0001');
  await settleDueCharges(t.pool);
  const pending = await buy(id, '0001');

  assert.equal(await door(id, 'ZZZZZZZZ'), 'Ingresso inválido para este evento');
  assert.equal(await door(id, ''), 'Ingresso inválido para este evento');
  assert.equal(await door(id, foreign.code), 'Ingresso inválido para este evento');
  assert.equal(await door(id, pending.code), 'Ingresso não confirmado');
  assert.equal(await door(id, declined.code), 'Ingresso não confirmado');
  assert.equal((await consult(confirmed.ticketId)).checkedIn, false);
  assert.equal(await door(id, ` ${confirmed.code.toLowerCase()} `), 'Entrada liberada');
  assert.equal(await door(id, confirmed.code), 'Ingresso já utilizado');

  const after = await consult(confirmed.ticketId);
  assert.deepEqual([after.status, after.checkedIn], ['confirmed', true]);
  assert.equal((await consult(foreign.ticketId)).checkedIn, false);
});

test('ingresso da vitrine entra (CX12)', async () => {
  const id = await createEvent(a);
  const participant = await signIn(t.app, 'participant');
  const page = await participant.post(`/eventos/${id}/comprar`, { cardNumber: '4000000000000001' });
  await settleDueCharges(t.pool);
  assert.equal(await door(id, page.body.match(/<code>(\w+)/)![1]), 'Entrada liberada');
});

test('evento cancelado barra os ingressos dele; código estranho segue inválido (CX14)', async () => {
  const id = await createEvent(a, { capacity: '9' });
  const used = await buy(id, '0001');
  const unused = await buy(id, '0001');
  const declined = await buy(id, '0002');
  await settleDueCharges(t.pool);
  await door(id, used.code);
  await a.post(`${manage(id)}/cancelar`);
  for (const ticket of [used, unused, declined]) assert.equal(await door(id, ticket.code), 'Evento cancelado');
  assert.equal(await door(id, 'ZZZZZZZZ'), 'Ingresso inválido para este evento');
});

test('envios simultâneos do mesmo código liberam uma única entrada', async () => {
  const id = await createEvent(a);
  const { code } = await buy(id, '0001');
  await settleDueCharges(t.pool);
  const owner = (await t.pool.query('SELECT organizer_id FROM events WHERE id = $1', [id])).rows[0].organizer_id;
  const messages = (await Promise.all(Array.from({ length: 20 }, () => checkIn(t.pool, id, owner, code)))).map(
    (result) => result!.message,
  );
  assert.equal(messages.filter((message) => message === 'Entrada liberada').length, 1);
  assert.equal(messages.filter((message) => message === 'Ingresso já utilizado').length, 19);
});

test('só o dono faz check-in (R13)', async () => {
  const id = await createEvent(a);
  const { code, ticketId } = await buy(id, '0001');
  await settleDueCharges(t.pool);
  const url = `${manage(id)}/checkin`;
  assert.equal((await (await signIn(t.app, 'b')).post(url, { code })).statusCode, 404);
  assert.equal((await (await signIn(t.app, 'participant')).post(url, { code })).statusCode, 403);
  assert.equal((await new Browser(t.app).post(url, { code })).url, '/entrar');
  assert.equal((await consult(ticketId)).checkedIn, false);
});
