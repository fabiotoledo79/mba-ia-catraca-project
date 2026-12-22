# F01 Contas, acesso e ambiente: spec

**Critérios:** CA-F01-1 a CA-F01-6. **Consome:** nada. **Provê:** sessão com papel, guardas, seed, ambiente.

## Decisões
- **Stack:** Node 24 com TypeScript executado direto pelo Node (sem build), Fastify, HTML renderizado no servidor, Postgres 17. Tudo em container; a máquina só precisa de Docker e Git.
- **Processo único:** o container `app` aplica as migrações, roda a seed e passa a ouvir. O healthcheck só passa depois disso, e `up.sh` espera o healthcheck.
- **Migrações:** arquivos SQL numerados em `src/db/migrations`, registrados em `schema_migrations`. Cada feature acrescenta o seu arquivo; arquivo aplicado não é editado.
- **Contas:** tabela `users` com `role` `organizer` ou `participant`. E-mail em minúsculas e único. Senha com `scrypt` e sal por conta. O cadastro grava sempre `participant`.
- **Sessão:** tabela `sessions`, identificador aleatório em cookie `HttpOnly` e `SameSite=Lax`; o banco guarda só o hash. Mensagem de resultado (flash) fica na sessão e é consumida na próxima página.
- **Guardas:** `requireRole(role)`. Visitante é levado a `/entrar`; papel errado recebe 403, sem dado nenhum.
- **HTML:** template `html` que escapa toda interpolação.
- **Seed:** `INSERT ... ON CONFLICT DO UPDATE` por e-mail; rodar de novo não duplica.
- **Portas:** só a do produto é publicada (8380). `WEB_PORT` e `COMPOSE_PROJECT_NAME` permitem ambientes lado a lado.
- **Gates:** `gates.sh` usa projeto compose separado, sem porta publicada, com banco descartável: checagem de tipos e testes. Cada arquivo de teste cria o próprio banco.

## Interfaces para as próximas features
- `request.user`: `{ id, name, email, role } | null`
- `requireRole('organizer' | 'participant')`: hook `preHandler`
- `setFlash(request, { kind, text })` e `takeFlash`
- `withTransaction(pool, fn)`
- `createTestApp()` em `test/helpers.ts`: aplicação com banco novo e seed

## Rotas
`GET|POST /cadastro` (`name`, `email`, `password`), `GET|POST /entrar` (`email`, `password`), `POST /sair`, `GET /organizador/eventos` (preenchida em F02).
