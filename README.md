# Catraca

Venda de ingressos para eventos pequenos: vitrine, área do organizador e API de parceiros.

## Como rodar

Pré-requisitos: Docker (com Compose v2) e Git. Nada mais precisa estar instalado.

| Ação | Comando |
|---|---|
| Subir, já com a seed | `./scripts/up.sh` |
| Derrubar | `./scripts/down.sh` |
| Rodar os gates (tipos e testes) | `./scripts/gates.sh` |

A subida não pede chave nem configuração: o gateway de pagamento é simulado. Derrubar mantém os dados no volume do banco; para apagá-los, `docker compose down -v`. A seed roda em toda subida e pode ser repetida com `docker compose exec app npm run seed`.

Se a porta 8380 estiver ocupada, use outra: `WEB_PORT=9000 ./scripts/up.sh`.

## Endereços

| Variável | Endereço |
|---|---|
| `$WEB` | http://localhost:8380 |
| `$API` | http://localhost:8380 |

## Credenciais

| Conta | E-mail | Senha |
|---|---|---|
| Organizador A | `organizador.a@catraca.test` | `organizador-a` |
| Organizador B | `organizador.b@catraca.test` | `organizador-b` |
| Participante | `participante@catraca.test` | `participante` |

Chave de parceiro (`$KEY`), no cabeçalho `X-Api-Key`: `catraca-parceiro-dev`

## Mapa dos artefatos

| Artefato | Caminho |
|---|---|
| PRD | [docs/PRD.md](docs/PRD.md) |
| Estado do projeto | [docs/state.json](docs/state.json) |
| Guia dos agentes | [AGENTS.md](AGENTS.md) |
| F01 Contas, acesso e ambiente | [docs/features/F01-contas-acesso-ambiente](docs/features/F01-contas-acesso-ambiente) |
| F02 Eventos | [docs/features/F02-eventos](docs/features/F02-eventos) |
| F03 Compra e pagamento | [docs/features/F03-compra-pagamento](docs/features/F03-compra-pagamento) |
| F04 API de parceiros | [docs/features/F04-api-parceiros](docs/features/F04-api-parceiros) |
| F05 Cancelamento | [docs/features/F05-cancelamento](docs/features/F05-cancelamento) |
| F06 Check-in | [docs/features/F06-check-in](docs/features/F06-check-in) |
| F07 Painel | [docs/features/F07-painel](docs/features/F07-painel) |

Cada pasta de feature tem `spec.md`, `plan.md`, `contract.md` e `reports/`, com um arquivo por avaliação.

### PRs da wave paralela (W4)

F04 e F05 foram implementadas ao mesmo tempo por dois agentes, cada um na sua branch em worktree:

- F05 Cancelamento: https://github.com/fabiotoledo79/mba-ia-catraca-project/pull/1
- F04 API de parceiros: https://github.com/fabiotoledo79/mba-ia-catraca-project/pull/2

## Decisões

**Stack.** Node 24 com TypeScript, Fastify, HTML renderizado no servidor e Postgres 17, tudo em container. O Node executa o TypeScript direto, então não há build. O produto só precisa de formulários e recarga de página, então não há framework de front-end. O Postgres dá as transações e travas de que as regras de vagas dependem.

**R07 sob concorrência.** Cada compra abre uma transação, trava a linha do evento com `SELECT ... FOR UPDATE`, conta os ingressos pendentes e confirmados e só então insere. Compras do mesmo evento formam fila no banco, e cada uma já enxerga a anterior. Editar a lotação, cancelar e fazer check-in usam a mesma trava. As vagas são sempre contadas, sem contador guardado. A prova está nos testes: 10 rodadas de 30 compras simultâneas direto na operação de compra, mais rodadas por HTTP na API, sempre em eventos novos.

**Resposta assíncrona do gateway.** A compra grava, na mesma transação do ingresso, uma cobrança com o resultado definido pelo final do cartão e a hora da resposta, e responde na hora. Um worker no próprio processo busca as respostas vencidas a cada 200 ms e aplica cada uma só se o ingresso ainda estiver pendente. Por isso uma resposta que chega depois do cancelamento não muda nada, e reiniciar o produto não perde resposta. O número do cartão não é guardado. `GATEWAY_DELAY_SCALE` encurta os atrasos apenas nos gates.

**Avaliação isolada.** Cada feature foi avaliada por um subagente novo do Claude Code, de contexto vazio, que não participou da implementação. Ele recebeu só o commit, o contrato e as instruções de relatório, trabalhou em um clone limpo com projeto e porta próprios e exercitou o produto por HTTP. F04 e F05 foram avaliadas na `main`, depois da integração, para que o encontro entre elas também fosse verificado.
