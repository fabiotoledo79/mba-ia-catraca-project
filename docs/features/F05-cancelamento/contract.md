# F05: contrato

## Pré-requisitos
- Produto no ar por `./scripts/up.sh` no commit avaliado, na `main` depois da integração da W4.
- Sessões de organizador A, organizador B e participante. `$API` e `$KEY` do README.

## Itens
| Item | Verificação | Resultado esperado |
|---|---|---|
| V1 | A cancela evento publicado pela página de gestão | A página volta com o estado cancelado |
| V2 | A envia cancelamento a evento em rascunho | Recusado; continua rascunho e pode ser publicado depois |
| V3 | Em evento cancelado, A envia edição, publicação e novo cancelamento direto às rotas | Tudo recusado; dados e estado não mudam |
| V4 | B, participante e visitante enviam cancelamento a evento publicado de A | 404, 403 e ida para `/entrar`; o evento segue publicado |
| V5 | Deslogado, abrir `/` e `/eventos/{id}` do cancelado; participante envia compra | Fora da vitrine; 404; compra recusada |
| V6 | A abre a página de gestão do cancelado | 200 com os dados, sem formulário de edição nem botão de publicar |
| V7 | Vitrine: um ingresso confirmado (0001) e um pendente (0003); cancelar antes de 30 s; ver "Meus ingressos" em até 10 s | `estornado` e `cancelado` |
| V8 | O mesmo de V7 com pendente 0004; ver os dois casos 45 s após as compras | Status inalterados |
| V9 | API: vender com 0001 e 0003, cancelar, listar, comprar e consultar | Fora da lista; compra 404 `event_not_available`; `refunded` e `cancelled` em até 10 s e ainda após 45 s |
| V10 | Disparar 30 compras simultâneas pela API e cancelar no meio, três rodadas; consultar o banco após 6 s | Nenhum ingresso `pending` nem `confirmed` no evento cancelado |

## Mapeamento
| Critério | Itens |
|---|---|
| CA-F05-1 | V1, V2 |
| CA-F05-2 | V3, V6 |
| CA-F05-3 | V4 |
| CX08 | V5, V6 |
| CX09 | V7, V8, V10 |
| CX10 | V9, V10 |
