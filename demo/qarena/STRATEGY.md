# Estratégia de teste · QARENA, laboratório de Login

Run: `20261201-qarena-login-e-perfis-de-acesso` · gerada na fase *strategy* do QA Orchestrator.

## Objetivo e escopo
Validar os 13 requisitos públicos do laboratório de Login (REQ-001 a REQ-013) e o requisito implícito
REQ-014 (login válido), cobrindo seis perfis de conta da Massa de Dados.

**Fora desta execução** (cenários desenhados, não executados, aparecem como *Planned, not run*):
- SCN-014 / REQ-012 (status pendente após regularização): exige regularizar o cadastro com dados
  pessoais fictícios e repetir logins; ficou para uma segunda rodada.
- SCN-015 / REQ-013 (checkout por URL com cadastro pendente): exige montar carrinho e saldo; segunda rodada.

## Ambiente
`qarena` → https://qarenaqa.vercel.app, declarado como autorizado em `.qa-orchestrator/config.json`.
Aplicação 100% front-end: os dados ficam no `localStorage` de cada contexto de navegador, então os testes
não alteram dados de outras pessoas. Navegador: Chromium (desktop).

## Perfis e massa
Contas públicas e fictícias publicadas pelo próprio QARENA (Massa de dados): sucesso, bloqueado,
sem permissão, suspenso, primeiro acesso, pendente. Nenhum dado pessoal real.

## Abordagem
- Web, automatizado com Playwright (`tests/login.spec.ts`), um teste por cenário, título com `[SCN-xxx]`.
- Os testes afirmam o comportamento **correto** do requisito; divergências viram falhas e seguem para triagem.
- Nenhum `test.fail()` nesta primeira rodada: não havia bug confirmado antes da execução.
- `retries: 0` para não mascarar comportamento intermitente.

## Critérios
- Entrada: ambiente responde; contas da Massa de dados disponíveis.
- Saída: todos os P1 executados; toda falha classificada; auditoria sem checagens reprovadas.

## Evidências
Screenshot ao fim de **todo** teste (aprovado ou não), log do runner por teste, trace em caso de falha,
screenshot adicional no cenário de reinício do navegador (SCN-011). Tudo com SHA-256 no `run.json`.

## Riscos do próprio teste
Ambiente público compartilhado e com deploy contínuo: o comportamento pode mudar entre execuções.
Os resultados valem para a data e hora registradas em cada execução.
