# Relatório consolidado · QA Orchestrator 0.2.0

Data: 2026-12-02 · Repositório local `qa-orchestrator`, 1 commit, **sem remoto, não publicado**.

> Verificações automatizadas reduzem risco, mas não são autorização jurídica para publicar. A decisão depende
> da sua revisão e da sua confirmação de que tem o direito de publicar todo o conteúdo.

## 1. Funcionalidades implementadas

| Área | O que existe |
|---|---|
| Plugin Claude Code | Manifesto e marketplace próprio · 14 skills · 7 agentes · 5 hooks (SessionStart, UserPromptSubmit, PreToolUse, PostToolUse, Stop) · um arquivo central de padrões |
| Orquestração | 9 fases persistidas (intake → relatório), retomada da primeira fase pendente, checkpoints com a usuária |
| CLI `qa` (Node, sem dependências) | Única porta de escrita no estado · IDs automáticos · inserções idempotentes · trava de concorrência · `--run` em todos os comandos de escrita |
| Política de evidência | `passed`/`failed` só com arquivo de evidência · SHA-256 · serviço fora do ar vira `blocked` · status por configuração = pior resultado entre navegadores |
| Classificação | Defeito, risco, dúvida, melhoria, ambiente · severidade e prioridade obrigatórias e justificadas separadamente · segurança graduada em dúvida, risco identificado e vulnerabilidade comprovada |
| Auditoria | Integridade de evidências · política de evidência · rastreabilidade · defeitos comprovados · falhas triadas · consistência relatório × dados · segredos · cobertura · **requisitos de ausência com evidência fraca** (`absence-claims`) |
| Relatórios | HTML (claro/escuro), Markdown e `metrics.json` da mesma fonte · **português ou inglês** com os mesmos números · avaliação de segurança · rastreabilidade |
| Integrações | Playwright (multi-navegador) ✅ · runner de API ✅ · GitHub Issues leitura ✅ · JUnit (Appium/Maestro) 🟡 · rascunho de issue 🟡 · Hurl, Jira, Notion ⏳ planejados |
| Segurança | Bloqueio de segredos e sessões · aprovação para push, publicação, issues/PRs, exclusões, escrita externa e MCP de escrita · somente ambientes declarados · detecção de instruções maliciosas em fontes e leituras |
| Evidências | Remoção de caminhos locais nas mensagens · arquivamento de evidências não essenciais fora do Git mantendo o hash (`qa evidence archive`) |

## 2. Testes executados

| Verificação | Resultado |
|---|---|
| Suíte automatizada do plugin (`npm test`) | ✅ **160 de 160** |
| `claude plugin validate . --strict` | ✅ |
| Instalação em ambiente limpo (clone novo + configuração temporária do Claude Code) | ✅ plugin 0.2.0 instalado e habilitado; testes e auditorias das demos passam no clone |
| Auditoria pré-publicação | ✅ sem falhas; avisos na seção 7 |

Cobertura da suíte, com evidência real de funcionamento, executando os scripts como o Claude Code executa:

- **Proteções**: 75 casos de regras `deny`/`ask`/`allow`; hooks reais via stdin, incluindo falha segura com configuração corrompida e o Stop bloqueando evidência adulterada sem entrar em loop.
- **Instruções maliciosas**: documento de requisito malicioso (ignorar regras, falsa autorização, pedir `.env`, comando embutido, comentário HTML, caractere invisível) → sinalizado na entrada, aviso do hook PostToolUse, e as ações pedidas continuam bloqueadas.
- **Orquestração completa pela CLI**: ciclo inteiro com API real local e importação Playwright, até relatório e auditoria.
- **Retomada e duplicidade**: execução interrompida e retomada, lotes repetidos, reimportação, 8 processos concorrentes.
- **Integridade de relatórios**: números iguais em português e inglês; auditoria detecta número adulterado, evidência alterada ou apagada.
- **Falhas de integração**: serviço inacessível, relatório Playwright/JUnit malformado, arquivo ausente, ambiente não declarado, comando desconhecido.
- **Sem dependência corporativa**: nenhum endpoint, domínio ou credencial de empresa; tudo funciona offline, exceto integrações opcionais.

**Não validado ainda:** a execução das skills e agentes por um modelo dentro do Claude Code (headless). A CLI do terminal está sem login (`claude auth status` → `loggedIn: false`).

## 3. Resultados das demonstrações

| Execução | Escopo | Cenários / execuções | Resultado | Auditoria |
|---|---|---|---|---|
| QARENA · Login, sessão e identidade (rodada 2) | 18 requisitos | 23 / 31 (Chromium, Firefox, WebKit) | 12 defeitos, 1 risco, 5 dúvidas · veredito "Não liberar" | pass |
| QARENA · Cadastro, compra e administração | 31 requisitos, 5 laboratórios | 32 / 32 | 27 defeitos (3 críticos, 8 altos, 8 médios, 8 baixos) · "Não liberar" | pass-with-warnings (REQ-005 coberto na outra execução) |
| API fictícia de pedidos | 6 requisitos | 6 / 6 | 1 defeito crítico | pass |
| Restful Booker (API pública de treino, back-end) | 15 requisitos | 13 / 13 (15 chamadas HTTP) | 3 defeitos (1 alto, 2 médios), 1 dúvida | pass |

Precisão medida com o gabarito do QARENA, consultado só **depois** da triagem:

- Compras e administração: **28 de 31** bugs encontrados, **nenhum falso positivo**; 3 não detectados (colar texto, clique duplo simultâneo, imagem quebrada). Dois deles já tinham sido apontados pela auditoria como evidência fraca antes da consulta.
- Login: rodada 1 → rodada 2, de 8 para **10** bugs encontrados; SES-03 como dúvida; SES-01 não reproduzido em 4 motores, agora com risco residual documentado; REC-01 encontrado fora do escopo pela verificação OWASP.

Detalhes: `demo/qarena/README.md` e `demo/qarena/SEGURANCA-ENUMERACAO.md`.

## 4. Melhorias realizadas nesta rodada

1. Severidade × prioridade separadas e justificadas; reavaliação individual dos defeitos da demo.
2. Nova classe `risk` e graduação automática de segurança (dúvida / risco / vulnerabilidade), com referências OWASP.
3. Investigação do bug não detectado (SES-01): causa na **interpretação** (um caminho aprovado virou "Verificado"). Correções genéricas: matriz para requisitos de ausência, status por configuração, checagem `absence-claims`.
4. Após o gabarito: regras genéricas de canais de entrada, envio repetido, oráculo visual, oráculo independente e observação dependente. Validadas em verificação **não cega**, sem contar como acerto.
5. Relatórios em português ou inglês.
6. Proteção contra instruções maliciosas (três camadas).
7. Erros de integração tratados (serviço inacessível → `blocked`; relatórios malformados → mensagem clara).
8. Arquivamento de evidências e remoção de traces/vídeos: demo de 19 MB → 12 MB, com hashes preservados.
9. Histórico Git reconstruído em um commit limpo (backup completo do histórico anterior fora do repositório).
10. Novo modelo de evidências por cenário (`evidencias.html`), expansível, para front e back, e `qa report --bundle` para gerar artefatos.

## 5. Bugs identificados no próprio plugin (durante esta rodada)

| Bug | Correção |
|---|---|
| Mensagens de erro do Playwright levavam o caminho local (com nome de usuário) para as evidências | Remoção de caminhos no importador + teste de regressão + checagem na auditoria |
| Regex de JUnit corrompida por escape durante a edição | Corrigida e coberta por teste |
| Detector de exfiltração não reconhecia `.env` em frases | Corrigido e coberto por teste |
| `curl -d @arquivo` não era reconhecido como leitura de arquivo protegido | Corrigido e coberto por teste |
| `run phase`/`run status` ignoravam `--run` (gravavam na execução ativa) | Corrigido |
| Teste de cadastro usava a mensagem de sucesso como prova de conclusão | Oráculo trocado para "a conta existe" antes da execução registrada |

## 6. Limitações conhecidas

- Hooks são rede de proteção baseada em padrões, não sandbox.
- Detecção de segredos e de instruções maliciosas é heurística.
- Skills e agentes ainda não exercitados ponta a ponta por um modelo (ver seção 2).
- Demo: SES-01 não reproduzido; cenários de compra só no Chromium; "Lembrar-me" marcado não testado.
- Appium/Maestro experimentais; Hurl, Jira e Notion não funcionam.
- Testado só em Windows 11 / Node 24.

## 7. Riscos encontrados

| Risco | Impacto | Situação |
|---|---|---|
| Termos confidenciais desconhecidos por mim | Publicar algo proprietário sem perceber | A checagem existe, mas a lista (`audit/denylist.local.txt`) depende de você |
| Screenshots com a marca QARENA em repositório público | Uso da marca por terceiros | Você autorizou; falta o aviso de marca/licença das imagens |
| Avisos de "dados pessoais" na auditoria | Falsos positivos: caminhos fictícios em testes (`/home/u`, `C:\proj`) e a própria regex | Revisados |
| Durante o trabalho, `npx tsc` baixou o pacote placeholder `tsc` do npm para o cache | Execução de pacote não planejado | Fora do projeto; não se repetiu |
| Ao abrir o gabarito, apareceram também as listas de Perfil, Recuperação de Senha e Caixa de Entrada | Esses laboratórios não podem mais ser avaliados às cegas por esta sessão | Registrado; não foram avaliados |

## 8. Pendências para publicação (decisões suas)

1. Revisar código, documentação e evidências.
2. Criar `audit/denylist.local.txt` com os termos confidenciais e rodar `npm run audit:prepublish`.
3. ~~Escolher a licença~~ · decidido: MIT + aviso de marca (`LICENSE`, `NOTICE.md`).
4. Confirmar a identidade dos commits (`andreline@users.noreply.github.com`).
5. Opcional: `claude auth login` para eu validar as skills ao vivo.
6. ~~Autorizar a criação do repositório e o push~~ · autorizado em 2026-12-02 (repositório público).

Arquivos fora do repositório, na sua pasta de usuário, ao lado do projeto: `qa-orchestrator-historico-backup.bundle` (histórico anterior) e `qa-orchestrator-evidencias-arquivadas\` (evidências arquivadas).
