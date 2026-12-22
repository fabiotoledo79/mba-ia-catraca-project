# F07 Painel: spec

**Critérios:** CA-F07-1, CA-F07-2, CX15 a CX19. **Consome:** página de gestão e lotação (F02); ingressos, vagas e valor pago (F03); vendas da API (F04); estornados (F05); check-ins (F06). **Provê:** números do evento.

## Decisões
- **Calculado na leitura:** uma única consulta agrega os ingressos do evento, então os números são do mesmo instante. Nada é guardado.
- **Definições:** Confirmados é `status = 'confirmed'`, com ou sem check-in. Check-ins exige `confirmed` e `checked_in_at` não nulo. Receita soma `price_cents` só dos `confirmed`. Estornados é `refunded`.
- **Vagas disponíveis** usam a função de F03, inclusive zero em evento cancelado.
- **Sem filtro de canal:** vitrine e API contam igual.
- **Só para o dono:** a seção entra na página de gestão, que já resolve o dono em F02.
- **Receita** no formato `R$ 1.234,56`, com espaço comum.
