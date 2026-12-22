# F06 Check-in: spec

**Critérios:** CA-F06-1 a CA-F06-3, CX11 a CX14. **Consome:** página de gestão (F02); ingresso e código (F03); vendas da API (F04); evento cancelado (F05). **Provê:** `checked_in_at` preenchido e as mensagens da porta.

## Decisões
- **Uma transação:** travar a linha do evento do dono e depois a do ingresso, avaliar a lista de R10 na ordem e, se liberada, gravar `checked_in_at`. A trava do evento põe check-in e cancelamento em fila; dois envios do mesmo código também.
- **Busca por código e evento** no mesmo filtro: código inexistente e código de outro evento são o mesmo caso.
- **Código normalizado:** sem espaços nas pontas e em maiúsculas.
- **Campo sempre disponível** em evento publicado ou cancelado; no cancelado vale a lista. Rascunho não tem ingressos, então não tem campo.
- **Status não muda** com o check-in.

## Rotas
`POST /organizador/eventos/:id/checkin` (`code`), com redirecionamento para a página de gestão e mensagem no flash.
