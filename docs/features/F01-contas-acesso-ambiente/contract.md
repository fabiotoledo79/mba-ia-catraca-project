# F01: contrato

## Pré-requisitos
- Docker e Git. Clone limpo no commit avaliado. Portas e projeto podem ser isolados com `WEB_PORT` e `COMPOSE_PROJECT_NAME`.
- `$WEB` é o endereço impresso por `up.sh`. Entrar por linha de comando: `curl -c jar -b jar -d "email=...&password=..." $WEB/entrar`.
- Credenciais no README.

## Itens
| Item | Verificação | Resultado esperado |
|---|---|---|
| V1 | `./scripts/up.sh` em clone limpo; `curl -i $WEB/` | Sai com 0, sem pedir chave nem outro passo; HTTP 200 |
| V2 | Entrar com as três contas da seed | As três entram; a página mostra o nome da conta |
| V3 | `./scripts/down.sh`; `docker ps`; `curl $WEB/` | Nenhum container do projeto; conexão recusada |
| V4 | `./scripts/up.sh` de novo; entrar com a seed | Sai com 0; as credenciais funcionam |
| V5 | `./scripts/gates.sh` com o produto no ar | Sai com 0; a saída mostra testes executados; nenhum container dos gates sobra |
| V6 | `docker compose exec app npm run seed` duas vezes; contar `users` no banco | Sem erro; continuam dois organizadores e um participante da seed |
| V7 | Cadastrar conta nova; sair; entrar de novo | A conta entra; após sair, `/organizador/eventos` e a sessão antiga não valem |
| V8 | Cadastrar e-mail repetido; entrar com senha errada | Ambos rejeitados com mensagem, sem sessão |
| V9 | Cadastrar enviando `role=organizer` a mais | A conta é participante: `/organizador/eventos` responde 403 |
| V10 | `GET /organizador/eventos` como visitante e como participante | Visitante vai para `/entrar`; participante recebe 403 |

## Mapeamento
| Critério | Itens |
|---|---|
| CA-F01-1 | V1, V2 |
| CA-F01-2 | V3, V4 |
| CA-F01-3 | V5 |
| CA-F01-4 | V2, V6 |
| CA-F01-5 | V7, V8, V9 |
| CA-F01-6 | V10 |
