# F07: contrato

## Pré-requisitos
- Produto no ar por `./scripts/up.sh` no commit avaliado. Sessões de organizador A, organizador B e participante. `$API` e `$KEY` do README.
- Cada conferência recarrega a página de gestão.

## Itens
| Item | Verificação | Resultado esperado |
|---|---|---|
| V1 | Evento novo, lotação 3 | Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 3, Receita R$ 0,00, Estornados 0 |
| V2 | Compra pela vitrine com 0001; ver na hora e após 5 s (preço R$ 100,00) | Pendentes 1 e Vagas 2; depois Confirmados 1, Pendentes 0, Receita R$ 100,00 |
| V3 | Compra com 0002; ver após 5 s | Números iguais aos de antes da compra |
| V4 | Preço para R$ 150,00 sem nova venda; lotação para 4 | Receita segue R$ 100,00; Vagas disponíveis 3 |
| V5 | Compra pela API com 0001 após V4; esperar 5 s | Confirmados 2, Vagas 2, Receita R$ 250,00 |
| V6 | Check-in do ingresso de V2; repetir o mesmo código; enviar `ZZZZZZZZ` | Check-ins 1 nas três leituras; Confirmados 2 e Receita R$ 250,00 |
| V7 | Compra 0003 pela API, depois cancelar o evento antes de 30 s | Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita R$ 0,00, Estornados 2 |
| V8 | O mesmo painel 45 s após a compra 0003 | Números iguais aos de V7 |
| V9 | B, participante e visitante abrem a página de gestão | Nenhum número do painel |

## Mapeamento
| Critério | Itens |
|---|---|
| CA-F07-1 | V1 |
| CA-F07-2 | V9 |
| CX15 | V4 |
| CX16 | V2, V3 |
| CX17 | V5 |
| CX18 | V7, V8 |
| CX19 | V6 |
