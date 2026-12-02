# Restful Booker · requisitos da API (demo de back-end)

Fonte: documentação pública da API (https://restful-booker.herokuapp.com/apidoc), consultada em 2026-12-02.
O Restful Booker é uma API pública feita para treino de testes de API. Nesta demo só são exercitados endpoints que
não exigem credenciais; os de alteração são testados apenas para confirmar que recusam quem não está autenticado.
Todos os dados enviados são fictícios.

## Documentados
1. `GET /ping` responde 201 (verificação de saúde)
2. `GET /booking` lista os identificadores das reservas (`bookingid`)
3. `GET /booking?firstname=&lastname=` retorna as reservas com aquele nome
4. `GET /booking?checkin=AAAA-MM-DD` retorna as reservas com check-in igual ou posterior à data
5. `GET /booking/{id}` retorna a reserva com firstname, lastname, totalprice, depositpaid, bookingdates (checkin, checkout) e additionalneeds
6. `POST /booking` com uma reserva válida responde 200 com `bookingid` e a reserva enviada
7. `PUT /booking/{id}` exige autenticação (token em cookie ou Basic auth)
8. `PATCH /booking/{id}` exige autenticação
9. `DELETE /booking/{id}` exige autenticação

## Implícitos (convenções HTTP/REST e OWASP)
10. Uma reserva inexistente responde 404
11. Dados inválidos (campos obrigatórios ausentes ou de tipo errado) são recusados com erro do cliente (4xx), nunca 5xx
12. Uma reserva criada pode ser lida em seguida com os mesmos dados (persistência)
13. Consultas respondem em até 3 segundos
14. Respostas de erro não expõem detalhes internos (stack trace, caminhos, tecnologia) · OWASP Error Handling
15. O valor total da reserva não pode ser negativo (regra de negócio não documentada: dúvida)
