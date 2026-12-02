# Demo de back-end: Restful Booker

O [Restful Booker](https://restful-booker.herokuapp.com/apidoc) é uma API pública criada para treino de testes de API
(reservas de hotel). É compartilhada e reiniciada periodicamente. Nesta demo:

- só endpoints que **não exigem credenciais** foram exercitados; PUT, PATCH e DELETE foram chamados apenas **sem**
  autenticação, para confirmar que recusam;
- os dados enviados são fictícios, com um sufixo único por execução (`QA_DEMO_SUFFIX`);
- o ambiente está declarado em `.qa-orchestrator/config.json`, com criação de dados permitida só nele.

## Resultado (execução de 2026-12-02)

- 15 requisitos (9 da documentação + 6 implícitos: convenções HTTP/REST, OWASP Error Handling e uma regra de negócio não documentada)
- 13 cenários, 15 chamadas HTTP: **9 aprovados, 4 reprovados**
- **3 defeitos**:
  - alto/P1: tipos inválidos são aceitos e gravados corrompidos (`totalprice: null`, datas `0NaN-aN-aN`);
  - médio/P2: payload incompleto responde **500** em vez de 4xx;
  - médio/P2: o filtro por check-in exclui reservas na própria data, ao contrário da documentação ("igual ou posterior");
- **1 dúvida**: valor total negativo é aceito; a documentação não diz se é permitido;
- confirmado: PUT, PATCH e DELETE sem autenticação são recusados (403) e a reserva fica inalterada; erros não expõem detalhes internos.

## Reproduzir

```bash
QA_DEMO_SUFFIX=$(date +%s) node ../../scripts/qa.mjs api-run specs/booking.api.json
node ../../scripts/qa.mjs report --bundle ./artefato   # evidencias.html + pasta autocontida
```
O plano (requisitos, riscos e cenários) está em [`plan.json`](plan.json) e o spec em [`specs/booking.api.json`](specs/booking.api.json).
