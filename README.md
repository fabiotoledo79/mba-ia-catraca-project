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
