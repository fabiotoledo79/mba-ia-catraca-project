import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { config } from '../src/config.ts';
import { createTestApp, type TestApp } from './helpers.ts';

let t: TestApp;
before(async () => {
  t = await createTestApp();
});
after(() => t.close());

test('sem chave ou com chave errada, as três rotas respondem 401 antes de ler o corpo (CA-F04-2)', async () => {
  const wrongKeys = [{}, { 'x-api-key': '' }, { 'x-api-key': 'errada' }, { 'x-api-key': `${config.partnerApiKey}x` }];
  for (const headers of wrongKeys) {
    for (const response of [
      await t.app.inject({ url: '/api/partner/events', headers }),
      await t.app.inject({ url: '/api/partner/tickets/tkt_nada', headers }),
      await t.app.inject({
        method: 'POST',
        url: '/api/partner/events/evt_nada/purchases',
        headers: { ...headers, 'content-type': 'application/json' },
        payload: '{"quebrado',
      }),
    ]) {
      assert.equal(response.statusCode, 401);
      assert.deepEqual(response.json(), { error: 'unauthorized' });
    }
  }
});
