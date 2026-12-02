# Relatório de qualidade: Restful Booker · API de reservas

- Execução: `20261202-restful-booker-api-de-reservas`
- Fonte: file requirements.md
- Ambiente: restful-booker
- Veredito: **Não liberar** (Há defeitos críticos/altos abertos ou cenários bloqueados.)

## Indicador

| Indicador | Valor |
|---|---|
| Cenários | 13 |
| Executados (aprovados + reprovados) | 13 |
| Aprovados / Reprovados / Bloqueados / Ignorados / Não executados | 9 / 4 / 0 / 0 / 0 |
| Taxa de aprovação | 69.2% |
| Requisitos exercitados | 100% |
| Defeitos (crítico/alto/médio/baixo) | 0/1/2/0 |
| Defeitos por prioridade (P1/P2/P3) | 1/2/0 |
| Riscos / Dúvidas / Melhorias / Ambiente | 0 / 1 / 0 / 0 |
| Evidências | 15 |
| Automatizados / documentados | 0/13 · 0/13 |

## Rastreabilidade: requisitos → cenários → achados

| ID | Requisito | Cobertura | Cenários | Achados |
|---|---|---|---|---|
| REQ-001 | GET /ping responde 201 (verificação de saúde) | Verificado | SCN-001 (Aprovado) | — |
| REQ-002 | GET /booking lista os identificadores das reservas (bookingid) | Verificado | SCN-002 (Aprovado) | — |
| REQ-003 | GET /booking?firstname=&lastname= retorna as reservas com aquele nome | Verificado | SCN-005 (Aprovado) | — |
| REQ-004 | GET /booking?checkin=AAAA-MM-DD retorna as reservas com check-in igual ou posterior à data | Com falha | SCN-006 (Reprovado) | FND-003 |
| REQ-005 | GET /booking/{id} retorna a reserva com firstname, lastname, totalprice, depositpaid, bookingdates e additionalneeds | Verificado | SCN-004 (Aprovado) | — |
| REQ-006 | POST /booking com uma reserva válida responde 200 com bookingid e a reserva enviada | Verificado | SCN-003 (Aprovado) | — |
| REQ-007 | PUT /booking/{id} exige autenticação | Verificado | SCN-011 (Aprovado) | — |
| REQ-008 | PATCH /booking/{id} exige autenticação | Verificado | SCN-012 (Aprovado) | — |
| REQ-009 | DELETE /booking/{id} exige autenticação | Verificado | SCN-013 (Aprovado) | — |
| REQ-010 | Uma reserva inexistente responde 404 | Verificado | SCN-007 (Aprovado) | — |
| REQ-011 | Dados inválidos são recusados com erro do cliente (4xx), nunca 5xx | Com falha | SCN-008 (Reprovado), SCN-009 (Reprovado) | FND-001, FND-002 |
| REQ-012 | Uma reserva criada pode ser lida em seguida com os mesmos dados | Verificado | SCN-004 (Aprovado) | — |
| REQ-013 | Consultas respondem em até 3 segundos | Verificado | SCN-002 (Aprovado), SCN-004 (Aprovado) | — |
| REQ-014 | Respostas de erro não expõem detalhes internos (stack trace, caminhos, tecnologia) | Com falha | SCN-008 (Reprovado), SCN-009 (Reprovado) | FND-001, FND-002 |
| REQ-015 | O valor total da reserva não pode ser negativo | Com falha | SCN-010 (Reprovado) | FND-004 |

## Cenários e resultados

| ID | Cenário | Tipo | Resultado | Execução | Evidências |
|---|---|---|---|---|---|
| SCN-001 | Health check responde 201 | functional/api | Aprovado | EXE-001 | 1 |
| SCN-002 | Listagem retorna identificadores de reservas | functional/api | Aprovado | EXE-002 | 1 |
| SCN-003 | Criar reserva válida devolve bookingid e os dados enviados | functional/api | Aprovado | EXE-003 | 1 |
| SCN-004 | Reserva criada é lida com os mesmos dados | e2e/api | Aprovado | EXE-004 | 1 |
| SCN-005 | Filtro por nome encontra a reserva criada | functional/api | Aprovado | EXE-005 | 1 |
| SCN-006 | Filtro por check-in inclui reserva na própria data | boundary/api | Reprovado | EXE-006 | 1 |
| SCN-007 | Reserva inexistente responde 404 | negative/api | Aprovado | EXE-007 | 1 |
| SCN-008 | Reserva sem campos obrigatórios é recusada com 4xx | negative/api | Reprovado | EXE-008 | 1 |
| SCN-009 | Reserva com tipos inválidos é recusada com 4xx | negative/api | Reprovado | EXE-009 | 1 |
| SCN-010 | Reserva com valor total negativo | boundary/api | Reprovado | EXE-010 | 1 |
| SCN-011 | PUT sem autenticação é recusado | security/api | Aprovado | EXE-011 | 2 |
| SCN-012 | PATCH sem autenticação é recusado | security/api | Aprovado | EXE-012 | 1 |
| SCN-013 | DELETE sem autenticação é recusado | security/api | Aprovado | EXE-013 | 2 |

## Defeitos

### FND-001 Tipos inválidos são aceitos e gravados como dados corrompidos (severidade alta · prioridade P1)

- Esperado: 4xx recusando a reserva
- Obtido: 200 e reserva criada com totalprice null, depositpaid true e datas 0NaN-aN-aN
- Por que esta severidade: Corrupção silenciosa de dados de negócio (valor e datas da reserva), sem erro para quem chamou; a reserva inválida fica disponível para todos os consumidores da API.
- Por que esta prioridade: Qualquer integração com bug de serialização grava lixo sem perceber; corrigir antes de novos clientes da API.
- Justificativa: Falta validação de tipos no POST /booking; a conversão é feita sem checar o resultado.
- Vínculos: REQ-011, SCN-009, EXE-009

### FND-002 Reserva sem campos obrigatórios derruba a requisição com 500 (severidade média · prioridade P2)

- Esperado: 4xx explicando os campos faltantes
- Obtido: 500 Internal Server Error
- Por que esta severidade: Erro do cliente tratado como falha do servidor: o consumidor não sabe o que corrigir e o monitoramento registra falsos incidentes. Nenhum dado é gravado e a resposta não vaza detalhes internos (REQ-014 atendido).
- Por que esta prioridade: Afeta toda integração nova durante o desenvolvimento; próximo ciclo.
- Justificativa: Exceção não tratada na validação do corpo.
- Vínculos: REQ-011, SCN-008, EXE-008

### FND-003 Filtro por check-in exclui reservas na própria data (severidade média · prioridade P2)

- Esperado: Lista contém a reserva (igual ou posterior, conforme a documentação)
- Obtido: Lista vazia
- Por que esta severidade: Consulta retorna dados incompletos no limite, levando a decisões erradas (ex.: ocupação do dia); contorno: consultar a partir do dia anterior.
- Por que esta prioridade: Erro de limite em filtro de uso frequente; próximo ciclo.
- Justificativa: Comparação provavelmente estrita (>) em vez de >=. O filtro por nome com a mesma reserva funcionou (SCN-005), o que isola a causa no critério de data.
- Vínculos: REQ-004, SCN-006, EXE-006


## Dúvidas

### FND-004 Valor total negativo é aceito: é permitido pelo negócio (estorno, crédito)?

- Justificativa: A documentação não define limites para totalprice. A API aceitou -100 com 200. Se valores negativos não forem um caso de negócio, vira defeito de alta severidade (dinheiro); se forem, precisam ser documentados.
- Vínculos: REQ-015, SCN-010, EXE-010

## Recomendações

- 1 defeito(s) crítico(s)/alto(s) aberto(s): a liberação não é recomendada até a correção ou aceite formal. _(Calculada a partir dos dados)_
- 1 dúvida(s) aberta(s) aguardam resposta de produto/desenvolvimento: FND-004. _(Calculada a partir dos dados)_
- Adicionar validação de esquema no POST /booking (tipos, formatos de data, obrigatórios) retornando 400 com a lista de campos inválidos: resolve FND-001 e FND-002 de uma vez. _(Analista, REC-001)_
- Risco residual: a autenticação de PUT, PATCH e DELETE foi verificada só sem credenciais; tokens inválidos ou expirados não foram testados, porque a demo não usa credenciais. _(Analista, REC-002)_
- Risco residual: 404 de reserva inexistente verificado com um único id muito alto; ids negativos, zero e não numéricos não foram testados. _(Analista, REC-003)_

_Todos os indicadores foram calculados a partir de run.json pelo QA Orchestrator._
