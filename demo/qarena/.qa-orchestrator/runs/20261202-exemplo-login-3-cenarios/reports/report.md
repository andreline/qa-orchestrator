# Relatório de qualidade: Exemplo · Login (3 cenários)

- Execução: `20261202-exemplo-login-3-cenarios`
- Fonte: text Exemplo de relatório de evidências com cenários automatizados, documentados e exploratórios
- Ambiente: qarena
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
| Evidências | 7 |
| Automatizados / documentados | 2/3 · 2/3 |

## Rastreabilidade: requisitos → cenários → achados

| ID | Requisito | Cobertura | Cenários | Achados |
|---|---|---|---|---|
| REQ-001 | Uma conta ativa com credenciais válidas acessa a área logada | Verificado | SCN-001 (Aprovado) | — |
| REQ-002 | Usuário com status bloqueado não deve conseguir acessar o sistema | Com falha | SCN-002 (Reprovado) | FND-001 |
| REQ-003 | Uma conta suspensa deve ser barrada no login, com uma mensagem clara explicando o motivo | Verificado | SCN-003 (Aprovado) | — |

## Cenários e resultados

| ID | Cenário | Tipo | Resultado | Execução | Evidências |
|---|---|---|---|---|---|
| SCN-001 | Conta ativa com credenciais válidas acessa a área logada | functional/web | Aprovado | EXE-001 | 2 |
| SCN-002 | Conta bloqueada é barrada no login | negative/web | Reprovado | EXE-002 | 3 |
| SCN-003 | Exploratório: mensagem de conta suspensa é clara para o usuário | exploratory/web | Aprovado | EXE-003 | 2 |

## Defeitos

### FND-001 Conta bloqueada consegue acessar a área logada (severidade alta · prioridade P1 · Vulnerabilidade comprovada)

- Esperado: Acesso negado; permanece em /login
- Obtido: Redireciona para /app com o dashboard
- Por que esta severidade: Controle de acesso contornado para todas as contas bloqueadas; não expõe dados de terceiros.
- Por que esta prioridade: Bloqueio é controle de negócio; corrigir antes da liberação.
- Vínculos: REQ-002, SCN-002, EXE-002

## Recomendações

- 1 defeito(s) crítico(s)/alto(s) aberto(s): a liberação não é recomendada até a correção ou aceite formal. _(Calculada a partir dos dados)_
- Sugestão da sessão exploratória: orientar na própria mensagem como reativar a conta suspensa. _(Analista, REC-001)_

_Todos os indicadores foram calculados a partir de run.json pelo QA Orchestrator._
