# Relatório de qualidade: Exemplo · API de reservas (3 cenários)

- Execução: `20261202-exemplo-api-de-reservas-3-cenarios`
- Fonte: text Exemplo de relatório de evidências de back-end com cenários automatizados, documentados e manuais
- Ambiente: restful-booker
- Veredito: **Não liberar** (Há defeitos críticos/altos abertos ou cenários bloqueados.)

## Indicador

| Indicador | Valor |
|---|---|
| Cenários | 3 |
| Executados (aprovados + reprovados) | 3 |
| Aprovados / Reprovados / Bloqueados / Ignorados / Não executados | 2 / 1 / 0 / 0 / 0 |
| Taxa de aprovação | 66.7% |
| Requisitos exercitados | 100% |
| Defeitos (crítico/alto/médio/baixo) | 0/1/0/0 |
| Defeitos por prioridade (P1/P2/P3) | 1/0/0 |
| Riscos / Dúvidas / Melhorias / Ambiente | 0 / 0 / 0 / 0 |
| Evidências | 3 |
| Automatizados / documentados | 2/3 · 2/3 |

## Rastreabilidade: requisitos → cenários → achados

| ID | Requisito | Cobertura | Cenários | Achados |
|---|---|---|---|---|
| REQ-001 | POST /booking com uma reserva válida responde 200 com bookingid e a reserva enviada | Verificado | SCN-001 (Aprovado) | — |
| REQ-002 | Dados inválidos são recusados com erro do cliente (4xx), nunca 5xx | Com falha | SCN-002 (Reprovado) | FND-001 |
| REQ-003 | GET /ping responde 201 (verificação de saúde) | Verificado | SCN-003 (Aprovado) | — |

## Cenários e resultados

| ID | Cenário | Tipo | Resultado | Execução | Evidências |
|---|---|---|---|---|---|
| SCN-001 | Criar reserva válida devolve bookingid e os dados enviados | functional/api | Aprovado | EXE-001 | 1 |
| SCN-002 | Reserva com tipos inválidos é recusada com 4xx | negative/api | Reprovado | EXE-002 | 1 |
| SCN-003 | Verificação manual do health check | functional/api | Aprovado | EXE-003 | 1 |

## Defeitos

### FND-001 Tipos inválidos são aceitos e gravados como dados corrompidos (severidade alta · prioridade P1)

- Esperado: 4xx recusando a reserva
- Obtido: 200 e reserva gravada com totalprice null e datas 0NaN-aN-aN
- Por que esta severidade: Corrupção silenciosa de dados de negócio, sem erro para quem chamou.
- Por que esta prioridade: Qualquer integração com bug de serialização grava dados inválidos; corrigir antes de novos clientes.
- Vínculos: REQ-002, SCN-002, EXE-002

## Recomendações

- 1 defeito(s) crítico(s)/alto(s) aberto(s): a liberação não é recomendada até a correção ou aceite formal. _(Calculada a partir dos dados)_

_Todos os indicadores foram calculados a partir de run.json pelo QA Orchestrator._
