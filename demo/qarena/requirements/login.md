# QARENA · Laboratório de Login: requisitos

Fonte: página pública de requisitos do QARENA (https://qarenaqa.vercel.app/requisitos, seção "Login"),
consultada em 2026-12-01. O QARENA é um ambiente educacional de testes, com bugs plantados de propósito.
Todos os dados são fictícios.

1. Usuário com status bloqueado não deve conseguir acessar o sistema
2. Senha incorreta deve exibir uma mensagem clara informando que a senha está incorreta
3. O e-mail informado deve ser validado, incluindo espaços em branco no início ou no fim
4. O botão de entrar só deve ficar habilitado quando e-mail e senha estiverem preenchidos
5. O formato do e-mail deve ser validado antes do envio do formulário
6. Usuário sem permissão de acesso deve ver uma mensagem clara, nunca uma tela vazia
7. Uma conta suspensa deve ser barrada no login, com uma mensagem clara explicando o motivo
8. Depois de sair da conta, voltar no navegador não deve mostrar novamente uma tela autenticada
9. A opção "Lembrar-me" deve realmente manter a sessão ativa por mais tempo quando marcada
10. Uma conta em primeiro acesso deve ser obrigada a trocar a senha antes de continuar usando o sistema
11. Um cadastro pendente de regularização não deve dar acesso ao restante do sistema até ser regularizado
12. Depois de regularizar o cadastro, o status pendente não deve voltar a aparecer nos próximos logins
13. Um cadastro pendente de regularização não deve conseguir finalizar compras acessando rotas diretamente pela URL
