# CT-001 · Criar reserva válida

- **Requisito:** REQ-001 (POST /booking com reserva válida responde 200 com bookingid e a reserva enviada)
- **Massa:** reserva fictícia com sobrenome único por execução

| # | Passo | Resultado esperado |
|---|---|---|
| 1 | POST /booking com firstname, lastname, totalprice 321, depositpaid true, datas 2099-03-10 a 2099-03-12 | HTTP 200 |
| 2 | Conferir o corpo da resposta | `bookingid` presente e `booking` igual ao enviado |

Automação: `specs/exemplo.api.json` · cenário SCN-001
