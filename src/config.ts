export const config = {
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://catraca:catraca@localhost:5432/catraca',
  port: 3000,
  /** Chave que os parceiros enviam em X-Api-Key. O padrão é só para desenvolvimento. */
  partnerApiKey: process.env.PARTNER_API_KEY || 'catraca-parceiro-dev',
  /** Multiplica os atrasos do gateway simulado. Só os testes mudam. */
  gatewayDelayScale: Number(process.env.GATEWAY_DELAY_SCALE ?? 1),
};
