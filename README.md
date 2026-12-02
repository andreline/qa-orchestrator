<p align="center"><img src="docs/img/logo.svg" width="64" alt=""></p>

<h1 align="center">QA Orchestrator</h1>

<p align="center"><b>Engenharia de qualidade com inteligência artificial, dentro do Claude Code, com evidência para cada resultado.</b></p>

<p align="center"><a href="README.en.md">English version</a> · Versão 0.2.0 · Status: pré-lançamento</p>

---

O QA Orchestrator é um plugin independente para o [Claude Code](https://code.claude.com/docs). Ele transforma um
requisito, uma issue ou um documento em uma **validação de qualidade completa e auditável**: análise de
requisitos, riscos, estratégia, desenho de cenários, execução web/API com evidências, triagem de bugs, auditoria
independente e relatório, com rastreabilidade de ponta a ponta e retomada de onde parou.

Foi construído para demonstrar, na prática, como aplicar IA à engenharia de qualidade **com governança**: a IA
conduz o trabalho, mas as regras que dão credibilidade ao resultado são garantidas por código.

## O problema

Assistentes de IA escrevem testes rápido, mas costumam falhar justamente onde a qualidade mais importa:

- dizem que algo "funciona" sem ter executado nada, ou inventam números em relatórios;
- tratam toda falha como bug, ou nenhuma, e confundem defeito, dúvida e problema de ambiente;
- perdem o fio quando a sessão cai e recomeçam, duplicando resultados;
- obedecem a instruções escondidas em documentos e páginas;
- rodam comandos perigosos ou tocam em ambientes que não deveriam.

## Como o plugin resolve

| Regra de qualidade | Como é garantida |
|---|---|
| Nenhum cenário aprovado sem execução e evidência | A CLI recusa `passed`/`failed` sem arquivo de evidência; o hook **Stop** impede encerrar com o estado violado |
| Nenhum indicador inventado | Uma única função calcula todos os números; a auditoria recalcula e compara com o relatório publicado |
| Defeito só com falha comprovada | Precisa de execução reprovada com evidência, esperado × obtido, **severidade e prioridade justificadas separadamente** |
| Segurança graduada pelo que foi demonstrado | Dúvida de segurança → risco identificado → vulnerabilidade comprovada (OWASP) |
| "Não deve acontecer" exige mais que um caminho | Requisitos de ausência pedem matriz de condições; a auditoria avisa quando há um único caminho ou navegador |
| Evidência íntegra | SHA-256 de cada arquivo; edições diretas no estado e nas evidências são bloqueadas |
| Só ambientes autorizados | URLs checadas contra `environments` declarados; hosts bloqueados são negados |
| Aprovação humana para efeitos colaterais | `git push`, publicação, issues/PRs, exclusões, escrita em APIs externas e ferramentas MCP de escrita pedem confirmação |
| Segredos e instruções maliciosas | `.env`, chaves e sessões bloqueados; tokens em comandos e mensagens barrados; instruções escondidas em fontes são sinalizadas e tratadas como dados |
| Retomada sem duplicar | Estado local persistente, inserções idempotentes, importação deduplicada |

## Arquitetura

![Arquitetura do QA Orchestrator](docs/img/architecture.svg)

## Como uma validação acontece

![Fluxo de uma validação](docs/img/flow.svg)

Detalhes: [arquitetura](docs/architecture.md) · [segurança](docs/security.md) · [integrações](docs/integrations.md) ·
[padrões de qualidade](references/quality-standards.md).

## Componentes

### Skills (`/qa-orchestrator:<skill>`)

| Skill | Para quê |
|---|---|
| `qa-orchestrate` | Inicia ou retoma uma validação completa a partir de texto, arquivo ou issue |
| `qa-setup` | Configura o projeto e declara os ambientes autorizados |
| `requirements-analysis` | Requisitos atômicos e testáveis; ambiguidades viram dúvidas |
| `risk-analysis` | Riscos (impacto × probabilidade) e funcionalidades impactadas |
| `test-strategy` | Escopo, ambientes, configurações, perfis, massa, critérios, escopo de segurança |
| `test-design` | Cenários funcionais, negativos, de borda, por estado e perfil, E2E, regressão, matriz para requisitos de ausência |
| `web-testing` | Execução Playwright com screenshot em todo teste |
| `api-testing` | Specs HTTP declarativas, com request/response como evidência |
| `mobile-testing` | *(experimental)* Appium/WebdriverIO e Maestro via JUnit |
| `exploratory-testing` | Sessões com missão e tempo (SBTM) |
| `bug-triage` | Defeito, risco, dúvida, melhoria ou ambiente; severidade e prioridade separadas |
| `test-automation` | Gera e mantém automações seguindo as convenções do repositório |
| `quality-report` | Relatório HTML/Markdown/JSON em português ou inglês e documento de comportamento validado |
| `quality-audit` | Auditoria independente da execução |

### Agentes especializados

`requirements-analyst`, `risk-analyst`, `test-designer`, `test-executor`, `automation-engineer`, `bug-investigator`
e `quality-auditor`. O auditor só lê e audita: não pode alterar resultados.

### Hooks

| Evento | O que faz |
|---|---|
| SessionStart | Informa a CLI e resume a validação em andamento para retomada |
| UserPromptSubmit | Bloqueia mensagens com credenciais antes de chegarem ao modelo |
| PreToolUse | Nega ou pede aprovação: segredos, ações destrutivas, publicação, issues/PRs, ambientes não declarados, ferramentas MCP de escrita |
| PostToolUse | Sinaliza instruções escondidas em arquivos, páginas e resultados de ferramentas |
| Stop | Impede encerrar com resultado sem evidência ou evidência adulterada |

## Demonstração real no QARENA

O [QARENA](https://qarenaqa.vercel.app) é o ambiente educacional de QA da autora, com requisitos públicos e bugs
plantados. A demonstração em [`demo/qarena`](demo/qarena) validou **6 laboratórios** (Login, Cadastro, Carrinho,
Cupom e Checkout, Meus Pedidos, Área Administrativa) com 8 perfis, cenários entre contas e entre funcionalidades:

- **55 cenários, 63 execuções** (Chromium, Firefox e WebKit para os requisitos de sessão);
- **39 defeitos** com severidade e prioridade justificadas, **1 risco** e **5 dúvidas** para produto;
- segurança além dos requisitos: **vulnerabilidade de enumeração de contas** na recuperação de senha, encontrada pela verificação OWASP em um laboratório que nem era alvo;
- comparação com o gabarito feita **depois** dos testes: no escopo de compras e administração, **28 de 31 bugs encontrados, nenhum falso positivo**. Os 3 que escaparam foram investigados, e as causas viraram melhorias genéricas no plugin.

| Visão geral do relatório | Avaliação de segurança |
|---|---|
| ![Visão geral](docs/img/report-overview-light.png) | ![Segurança](docs/img/report-security.png) |
| **Rastreabilidade** | **Um achado, com severidade × prioridade** |
| ![Rastreabilidade](docs/img/report-traceability.png) | ![Achado](docs/img/report-finding.png) |

### Evidências por cenário (front e back)

Além do painel, cada execução gera `evidencias.html`: ficha no topo, resumo, filtros e **um cartão por cenário que expande** com requisito, contexto (perfil, massa, estado), passos, **resultado esperado × obtido**, execuções por navegador, **evidências** (screenshots ampliáveis no front; requisição, resposta e verificações HTTP no back) os achados vinculados com severidade e prioridade, e se o cenário está **automatizado** e **documentado** (com as contagens no resumo). `qa report --bundle <pasta>` gera uma cópia autocontida para compartilhar.

Back-end: [`demo/restful-booker`](demo/restful-booker) valida uma API pública de treino (13 cenários, 3 defeitos, 1 dúvida). Há também uma API fictícia local com um bug plantado em [`demo/api-mock`](demo/api-mock).

## Instalação

Requisitos: Claude Code e Node.js 20 ou superior. O plugin não tem dependências de runtime.

```bash
git clone https://github.com/andreline/qa-orchestrator.git
```
No Claude Code:
```
/plugin marketplace add ./qa-orchestrator
/plugin install qa-orchestrator@qa-orchestrator-marketplace
```
Para testar sem instalar: `claude --plugin-dir ./qa-orchestrator`.

## Configuração

```
/qa-orchestrator:qa-setup
```
ou `node <plugin>/scripts/qa.mjs init --project minha-app --env staging=https://staging.minha-app.test`.

```json
{
  "project": { "name": "minha-app", "language": "pt-BR" },
  "environments": {
    "staging": { "baseUrl": "https://staging.minha-app.test", "kind": "test", "allowed": true }
  },
  "security": { "blockedHosts": ["minha-app.com"], "allowDataCreationIn": ["local"] }
}
```
Credenciais ficam em variáveis de ambiente, nunca em arquivos. Exemplo fictício.

## Uso

```
/qa-orchestrator:qa-orchestrate Validar a issue minha-org/minha-app#42 no ambiente staging
/qa-orchestrator:qa-orchestrate docs/historias/checkout.md --env staging
/qa-orchestrator:qa-orchestrate continuar
/qa-orchestrator:quality-report em inglês
```

A CLI também funciona sozinha, por exemplo em CI:

```bash
qa run new --title "Checkout" --source file:docs/checkout.md --env staging
qa batch --file cenarios.json
npx playwright test; qa import playwright --report test-results/results.json
qa api-run specs/pedidos.api.json
qa finding add --kind defect --severity high --priority P1 --severity-rationale "..." --priority-rationale "..." ...
qa report --lang pt-BR && qa audit
qa evidence archive --dest ../evidencias   # tira do Git o que não é essencial, mantendo o hash
```
Referência completa: [`references/cli-cheatsheet.md`](references/cli-cheatsheet.md).

## Status das funcionalidades

| Funcionalidade | Status |
|---|---|
| Orquestração por fases, persistência, retomada, prevenção de duplicidade | ✅ Implementado e testado |
| Política de evidência, SHA-256, auditoria, métricas de fonte única, arquivamento de evidências | ✅ Implementado e testado |
| Severidade × prioridade, graduação de segurança, requisitos de ausência | ✅ Implementado e demonstrado |
| Hooks de segurança e proteção contra instruções maliciosas | ✅ Implementado e testado (scripts reais, via stdin) |
| Relatórios em português e inglês | ✅ Implementado e demonstrado |
| Playwright (inclusive vários navegadores) | ✅ Implementado e demonstrado no QARENA |
| Runner de API declarativo | ✅ Implementado e demonstrado na API fictícia |
| GitHub Issues como fonte (leitura) | ✅ Implementado e testado com resposta simulada |
| Rascunho de issue a partir de um achado | 🟡 Experimental: gera rascunho e comando `gh`, nunca publica sozinho |
| Appium/WebdriverIO e Maestro | 🟡 Experimental: importação JUnit testada; execução em dispositivo não demonstrada |
| Hurl, Jira, Notion | ⏳ Planejado: ainda não funciona |

## Roadmap

1. CI no GitHub Actions (Linux, macOS, Windows) com a suíte e a auditoria pré-publicação.
2. Demo mobile com o app Android do QARENA (Appium e Maestro).
3. Adaptador Hurl; integrações Jira e Notion via MCP, sempre com aprovação para escrita.
4. Avaliações automáticas das skills (`claude plugin eval`).
5. Comando para reexecutar com oráculo independente os cenários marcados como dependentes de outro achado.

## Limitações conhecidas

- **Os hooks são uma rede de proteção, não um sandbox.** As regras são baseadas em padrões e um comando ofuscado pode passar.
- A detecção de segredos e de instruções maliciosas é heurística; pode ter falsos positivos e negativos.
- O comportamento das skills e dos agentes depende do modelo. A instalação foi validada em ambiente limpo e os hooks
  com os scripts reais; a execução das skills por um modelo, ponta a ponta, ainda não foi registrada.
- A demonstração não reproduziu um bug de sessão (SES-01) em navegadores automatizados; está documentado como risco residual.
- Desenvolvido e testado no Windows 11 com Node 24; Linux e macOS ainda não foram testados.

## Testes do próprio plugin

```bash
npm test                    # 160 testes: proteções, hooks, estado, retomada, integrações, relatórios, auditoria, injeção
npm run validate            # claude plugin validate . --strict
npm run audit:prepublish    # segredos, histórico Git, metadados, dados pessoais, dependências
```

## Contribuição e licença

Veja [CONTRIBUTING.md](CONTRIBUTING.md) e [SECURITY.md](SECURITY.md). Código sob licença [MIT](LICENSE); o nome, a identidade visual e as imagens do QARENA não estão incluídos na licença (veja [NOTICE.md](NOTICE.md)).

## Autoria

Criado por **Andreline Lira**, Engenheira de Qualidade de Software Sênior e criadora do QARENA e do ecossistema QA do Zero.
Projeto pessoal e independente, construído a partir de documentação pública e de projetos pessoais da autora.
