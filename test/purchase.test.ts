import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { settleDueCharges, simulateGateway } from '../src/tickets/gateway.ts';
import { purchaseTicket } from '../src/tickets/service.ts';
import { Browser, createEvent, createTestApp, eventForm, signIn, signUp, type TestApp } from './helpers.ts';

let t: TestApp;
let a: Browser;
let participant: Browser;
before(async () => {
  t = await createTestApp();
  a = await signIn(t.app, 'a');
  participant = await signIn(t.app, 'participant');
});
after(() => t.close());

const approved = '4000000000000001';
const declined = '4000000000000002';
const buy = (browser: Browser, id: string, cardNumber = approved) => browser.post(`/eventos/${id}/comprar`, { cardNumber });
const ticketsOf = async (id: string) =>
  (await t.pool.query('SELECT * FROM tickets WHERE event_id = $1 ORDER BY created_at', [id])).rows;
const edit = (id: string, change: Partial<typeof eventForm>) =>
  a.post(`/organizador/eventos/${id}/editar`, { ...eventForm, ...change });

test('gateway simulado segue o final do cartão, dentro das faixas (R08)', () => {
  const expected = { '0001': ['approved', 2, 5], '0002': ['declined', 2, 5], '0003': ['approved', 30, 40], '0004': ['declined', 30, 40], '1234': ['declined', 2, 5] } as const;
  for (const [ending, [outcome, min, max]] of Object.entries(expected)) {
    for (let i = 0; i < 200; i++) {
      const response = simulateGateway(`400000000000${ending}`);
      assert.equal(response.outcome, outcome);
      assert.ok(response.delayMs >= min * 1000 && response.delayMs < max * 1000);
    }
  }
});

test('compra nasce pendente e é confirmada pelo gateway, em Meus ingressos (R06, R08, R09)', async () => {
  const id = await createEvent(a, { name: 'Noite de Choro' });
  const response = await buy(participant, id);
  const [ticket] = await ticketsOf(id);
  assert.equal(response.url, '/meus-ingressos');
  for (const text of ['Noite de Choro', 'pendente', ticket.code]) assert.ok(response.body.includes(text), text);
  assert.match((await participant.get(`/eventos/${id}`)).body, /Vagas disponíveis<\/dt><dd>1</);

  await settleDueCharges(t.pool);
  assert.match((await participant.get('/meus-ingressos')).body, new RegExp(`confirmado</td>\\s*<td><code>${ticket.code}`));
});

test('sem vaga exibe Ingressos esgotados, e a recusa libera a vaga (R05, R07, R08)', async () => {
  const id = await createEvent(a, { capacity: '1' });
  const other = await signUp(t.app, 'outro@example.com');
  await buy(participant, id, declined);
  assert.match((await other.get(`/eventos/${id}`)).body, /<strong>Ingressos esgotados/);
  assert.match((await buy(other, id)).body, /flash error" role="status">Ingressos esgotados</);
  assert.equal((await ticketsOf(id)).length, 1);

  await settleDueCharges(t.pool);
  assert.equal((await ticketsOf(id))[0].status, 'declined');
  await buy(other, id);
  assert.equal((await ticketsOf(id)).length, 2);
});

test('cartão sem 16 dígitos é rejeitado antes de criar o ingresso (R06)', async () => {
  const id = await createEvent(a);
  for (const card of ['', '123', '40000000000000001', '400000000000000a']) {
    assert.match((await buy(participant, id, card)).body, /16 dígitos/);
  }
  assert.equal((await ticketsOf(id)).length, 0);
});

test('compras simultâneas nunca passam da lotação, em rodadas repetidas (R07)', async () => {
  for (let round = 0; round < 10; round++) {
    const eventId = await createEvent(a, { capacity: '5' });
    const results = await Promise.all(
      Array.from({ length: 30 }, () =>
        purchaseTicket(t.pool, { eventId, buyerEmail: 'x@example.com', participantId: null, channel: 'api', cardNumber: approved }),
      ),
    );
    assert.equal(results.filter((result) => result.ok).length, 5);
    assert.equal(results.filter((result) => !result.ok && result.error === 'sold_out').length, 25);
    assert.equal((await ticketsOf(eventId)).length, 5);
  }
});

test('cada participante só vê os próprios ingressos; visitante e organizador não compram (CX02)', async () => {
  const id = await createEvent(a);
  const other = await signUp(t.app, 'segundo@example.com');
  await buy(other, id);
  const [ticket] = await ticketsOf(id);
  assert.ok((await other.get('/meus-ingressos')).body.includes(ticket.code));
  assert.ok(!(await participant.get('/meus-ingressos')).body.includes(ticket.code));

  assert.equal((await buy(new Browser(t.app), id)).url, '/entrar');
  assert.equal((await buy(a, id)).statusCode, 403);
  assert.equal((await ticketsOf(id)).length, 1);
});

test('rascunho e evento inexistente recusam compra (CX03, R02)', async () => {
  const id = await createEvent(a, {}, false);
  assert.match((await buy(participant, id)).body, /não aceita compras/);
  assert.equal((await ticketsOf(id)).length, 0);
  assert.match((await buy(participant, 'evt_nada')).body, /não aceita compras/);
});

test('lotação não fica menor que as vagas ocupadas (CX04, R03)', async () => {
  const id = await createEvent(a);
  await buy(participant, id);
  await buy(participant, id);
  assert.match((await edit(id, { capacity: '1' })).body, /vagas ocupadas \(2\)/);
  assert.match((await edit(id, { capacity: '2' })).body, /Alterações salvas/);
  assert.match((await edit(id, { capacity: '3' })).body, /Alterações salvas/);
  assert.match((await participant.get(`/eventos/${id}`)).body, /Vagas disponíveis<\/dt><dd>1</);
});

test('preço novo vale só para as compras seguintes (CX05, R03)', async () => {
  const id = await createEvent(a);
  await buy(participant, id);
  await edit(id, { price: '150,00' });
  await buy(participant, id);
  assert.deepEqual((await ticketsOf(id)).map((ticket) => ticket.price_cents), [10000, 15000]);
});
