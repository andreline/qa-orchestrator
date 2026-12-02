# Demonstração real: QA Orchestrator validando o QARENA

O [QARENA](https://qarenaqa.vercel.app) é um ambiente público e gratuito de treino de QA, criado pela autora do
plugin. Ele publica seus [requisitos](https://qarenaqa.vercel.app/requisitos), contas de teste
[fictícias](https://qarenaqa.vercel.app/massa-de-dados) e tem **bugs plantados de propósito**. É 100% front-end
(os dados ficam no `localStorage` de cada navegador), então os testes não alteram dados de outras pessoas.

Esta pasta contém execuções reais, feitas em 2026-12-01 e 2026-12-02 contra o site publicado.

## O que foi validado

| Execução | Escopo | Requisitos | Cenários | Execuções | Resultado |
|---|---|---|---|---|---|
| Rodada 1 (Login) | Laboratório de Login | 14 | 16 (14 executados) | 14, Chromium | 4 aprovados, 10 reprovados · 8 defeitos, 4 dúvidas |
| **Rodada 2 (Login, sessão e identidade)** | Login + sessão + verificações OWASP de identidade | 18 | 23 | 31 em Chromium, Firefox e WebKit | 8 aprovados, 15 reprovados · 12 defeitos, 1 risco, 5 dúvidas |
| **Cadastro, compra e administração** | Cadastro, Carrinho, Cupom e Checkout, Meus Pedidos, Área Administrativa | 31 | 32 | 32, Chromium | 4 aprovados, 28 reprovados · 27 defeitos (3 críticos) |

Perfis usados: sucesso, bloqueado, sem permissão, suspenso, primeiro acesso, pendente, administrador e
contas novas criadas pelos próprios testes. Há cenários **entre contas** (carrinho e pedidos de uma conta
aparecendo para outra) e **entre funcionalidades** (alteração do admin chegando ou não à vitrine e ao
carrinho do cliente; cupom refletido em Meus Pedidos).

Todos os números acima saem dos `metrics.json` das execuções. Relatórios completos, em português:

- `.qa-orchestrator/runs/20261201-qarena-login-sessao-e-identidade-rodada-/reports/report.html`
- `.qa-orchestrator/runs/20261201-qarena-cadastro-compra-e-administracao/reports/report.html`

![Visão geral do relatório](../../docs/img/report-overview-light.png)

## Severidade × prioridade (reavaliadas uma a uma)

Cada defeito tem severidade (impacto técnico) e prioridade (urgência) com justificativas separadas. Alguns exemplos
da reavaliação pedida, que mostram que nada foi classificado automaticamente como alto ou crítico:

| Defeito | Rodada 1 | Rodada 2 | Por quê |
|---|---|---|---|
| Conta bloqueada entra no sistema | high | **high / P1** | Controle de acesso contornado para todo o grupo; não é crítico porque exige a senha da própria conta e não expõe dados de terceiros. Bloqueio é controle de negócio: P1 |
| Primeiro acesso sem troca de senha | high | **medium / P2** | Nenhuma exposição imediata: entra o próprio titular. O risco depende de como a senha inicial é distribuída (vira P1 se for padrão) |
| Cadastro pendente: link "Continuar mesmo assim" | high | **medium / P2** | O dano concreto, que é comprar, foi separado em outro defeito |
| Cadastro pendente compra pela URL | não executado | **high / P1** | Transação concluída por conta irregular, só digitando a rota |
| "Usuário não encontrado" para senha errada | medium | **low / P3** | O comportamento atual é o recomendado pela OWASP; o conflito está no requisito (virou dúvida de segurança) |
| Total do carrinho ignora a quantidade | — | **critical / P1** | Dinheiro calculado errado no fluxo principal, sem contorno |

## Segurança além dos requisitos funcionais

O plugin aplica as verificações da OWASP (WSTG-IDNT-04) a toda funcionalidade que identifica pessoas e gradua
o que encontrou pelo que foi **demonstrado**. Detalhes e referências em [SEGURANCA-ENUMERACAO.md](SEGURANCA-ENUMERACAO.md).

![Avaliação de segurança](../../docs/img/report-security.png)

- **Dúvida:** os requisitos de Login (REQ-002) e Cadastro (#5) pedem mensagens que criariam enumeração de contas.
- **Risco identificado:** o e-mail diferencia maiúsculas no login. A condição foi observada; a colisão de contas não foi demonstrada.
- **Vulnerabilidade comprovada:** a recuperação de senha revela quais e-mails têm conta. Esse bug está em um
  laboratório que **não era alvo** da validação e foi encontrado pela verificação OWASP.
- **Não enumera (comprovado):** o login responde igual para conta existente e inexistente (mensagem, tamanho e tempo).

## Precisão: comparação com o gabarito (feita depois dos testes)

O QARENA tem um gabarito público (Central de Bugs). Ele só foi aberto **depois** de concluída a triagem de cada
execução, para medir o plugin e não para guiá-lo. A comparação é manual e não entra nas métricas do plugin.

**Cadastro, compra e administração** (31 bugs do gabarito no escopo): **28 encontrados**; os 27 defeitos registrados
correspondem a bugs reais (**nenhum falso positivo**); 3 não detectados:

| Não detectado | Causa genérica | Já sinalizado antes do gabarito? |
|---|---|---|
| FMT-03 colar texto no campo de quantidade | O teste **digitou**; o bug só aparece ao **colar** (canal de entrada) | Não |
| CHK-07 clique duplo cria dois pedidos | Um único tempo de clique duplo foi testado | **Sim**: a auditoria (`absence-claims`) marcou REQ-019 como evidência fraca e o risco residual foi registrado |
| ADM-04 imagem inválida sem imagem alternativa | A verificação foi feita na vitrine do **cliente**, onde as edições do admin não chegam (outro defeito, ADM-01): um bug **mascarou** o outro | **Sim**: REQ-028 também foi marcado pela auditoria |

**Login** (12 bugs do gabarito): rodada 1 → rodada 2

| | Rodada 1 | Rodada 2 |
|---|---|---|
| Encontrados como defeito | 8 | **10** (REG-02 e REG-03 passaram a ser executados) |
| Registrado como dúvida (SES-03, "Lembrar-me") | 1 | 1 |
| Não reproduzido (SES-01, voltar após logout) | 1, marcado como "Verificado" | 1, com **risco residual documentado** após matriz em 3 motores |
| Fora do escopo executado | 2 | 0 |
| Bug encontrado fora do laboratório | — | REC-01 (recuperação de senha) |

## O que mudou no plugin por causa dos erros (melhorias genéricas)

Nenhuma instrução específica para "achar aquele bug" foi criada. As causas viraram regras gerais em
`references/quality-standards.md`, nas skills e no código:

1. **Requisitos de ausência** ("não deve", "nunca", sessão, permissão): matriz de variações (entrada, profundidade,
   motores, tempo); um único caminho aprovado não vira "Verificado" sem risco residual. A auditoria verifica (`absence-claims`).
2. **Status por configuração:** o pior resultado entre navegadores, para que uma falha no Firefox não seja escondida por um sucesso no Chromium.
3. **Verificações OWASP de identidade** para login, cadastro, recuperação e perfil.
4. **Oráculo independente:** "cadastro concluído" é provado pela conta existir, não pela mensagem. Esse erro do
   meu próprio teste foi pego na triagem, antes da execução registrada.
5. **Canais de entrada, tempo de envio repetido, oráculo visual e observação dependente** (após a comparação com o gabarito).

### Verificação pós-gabarito (não cega)

Para checar se as técnicas do item 5 funcionam, `tests/pos-gabarito.spec.ts` as aplicou aos três cenários que
deixaram passar bugs. As três confirmaram o problema: digitar `abc` é filtrado, mas colar é aceito; dois cliques no
mesmo instante criam 2 pedidos; a imagem quebrada aparece na vitrine de quem fez a edição. Como o gabarito já era
conhecido, isso **não** é contado como acerto do plugin.

## Evidências

- Ficam no repositório: o log de cada execução e a screenshot de cada falha (prova de cada defeito).
- Foram arquivadas fora do repositório (`qa evidence archive`): screenshots de cenários aprovados e anexos extras.
  O `run.json` mantém o SHA-256 de cada uma e a auditoria continua passando.
- Sem traces e vídeos versionados. Sem caminhos locais nas mensagens de erro. Contas usadas: públicas e fictícias.

## Reproduzir

```bash
npm install
rm -rf .qa-orchestrator/runs .qa-orchestrator/active-run
bash run-demo.sh                 # análise e desenho (plan/) → execução Playwright → importação
bash plan/login2-04-triage.sh    # decisões de triagem registradas (tomadas após ler as evidências)
bash plan/compras-04-triage.sh
node ../../scripts/qa.mjs report --run <id> && node ../../scripts/qa.mjs audit --run <id>
```
O site é publicado continuamente: os resultados podem mudar.
A rodada 1 está preservada como resumo em [`rodada-1/`](rodada-1).
