# F06: contrato

## Pré-requisitos
- Produto no ar por `./scripts/up.sh` no commit avaliado. Sessões de organizador A, organizador B e participante. `$API` e `$KEY` do README.
- Mensagem lida ao seguir o redirecionamento do envio (`curl -L`).

## Itens
| Item | Verificação | Resultado esperado |
|---|---|---|
| V1 | Código `ZZZZZZZZ` no check-in do evento | `Ingresso inválido para este evento` |
| V2 | Código confirmado de outro evento | `Ingresso inválido para este evento`; o ingresso do outro evento segue sem check-in |
| V3 | Código pendente (0003) e código recusado (0002) | `Ingresso não confirmado` nos dois |
| V4 | Código confirmado comprado na vitrine | `Entrada liberada`; a URL final é a da página de gestão |
| V5 | O mesmo código de V4 de novo | `Ingresso já utilizado` |
| V6 | Código confirmado comprado pela API; consultar `GET /tickets/{id}` antes e depois | `Entrada liberada`; `checkedIn` passa de `false` a `true`, `status` segue `confirmed` |
| V7 | Cancelar evento com um código já usado, um confirmado não usado e um recusado; enviar os três | `Evento cancelado` nos três |
| V8 | No mesmo evento cancelado, enviar `ZZZZZZZZ` e código de outro evento | `Ingresso inválido para este evento` |
| V9 | 20 envios simultâneos do mesmo código confirmado, com 20 sessões de A | Uma `Entrada liberada` e 19 `Ingresso já utilizado` |
| V10 | B, participante e visitante enviam código confirmado ao evento de A | 404, 403 e ida para `/entrar`; o ingresso segue sem check-in |

## Mapeamento
| Critério | Itens |
|---|---|
| CA-F06-1 | V1, V3, V4, V5, V7, V8 |
| CA-F06-2 | V9 |
| CA-F06-3 | V10 |
| CX11 | V2, V4 |
| CX12 | V3, V4 |
| CX13 | V6 |
| CX14 | V7 |
