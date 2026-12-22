import { buildApp } from './app.ts';
import { config } from './config.ts';
import { migrate } from './db/migrate.ts';
import { createPool } from './db/pool.ts';
import { seed } from './seed.ts';
import { startSettlementWorker } from './tickets/gateway.ts';

const pool = createPool(config.databaseUrl);
await migrate(pool);
await seed(pool);

const app = await buildApp(pool);
const stopWorker = startSettlementWorker(pool);
await app.listen({ host: '0.0.0.0', port: config.port });
console.log(`Catraca ouvindo na porta ${config.port}`);

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, async () => {
    await app.close();
    await stopWorker();
    await pool.end();
    process.exit(0);
  });
}
