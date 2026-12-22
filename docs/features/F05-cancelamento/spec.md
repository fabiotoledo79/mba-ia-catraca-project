# F05 Cancelamento: spec

**Critérios:** CA-F05-1 a CA-F05-3, CX08, CX09, CX10. **Consome:** evento e página de gestão (F02); ingresso e resposta do gateway (F03). **Provê:** evento cancelado, ingressos estornados e cancelados.

## Decisões
- **Uma transação:** travar a linha do evento do dono, exigir `published`, mudar o evento para `cancelled` e mudar os ingressos. O efeito é imediato, bem dentro dos 10 s.
- **Um comando para os ingressos:** `UPDATE ... SET status = CASE status WHEN 'confirmed' THEN 'refunded' WHEN 'pending' THEN 'cancelled' END WHERE status IN ('confirmed', 'pending')`. Se o gateway confirmar um ingresso no meio do caminho, o Postgres reavalia a linha e ele vira estornado; nenhum fica para trás.
- **Compra em corrida:** a compra trava a mesma linha do evento. Ou entra antes e é alcançada pelo cancelamento, ou entra depois e encontra evento cancelado.
- **Resposta tardia:** a aplicação de F03 só muda `pending`, então não toca em estornado nem cancelado.
- **Irreversível:** editar e publicar recusam evento cancelado no serviço, não só na tela. Nenhum caminho sai de `cancelled`.
- **Vagas** de evento cancelado são zero na definição única de F03.
- **`checked_in_at`** é mantido: check-in é informação à parte do status.
- **Tela:** a página de gestão mostra o botão de cancelar só em evento publicado. Cancelado, mostra os dados sem formulário de edição nem botão de publicar.

## Rotas
`POST /organizador/eventos/:id/cancelar`.
