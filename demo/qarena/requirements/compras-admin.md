# QARENA · Cadastro, Carrinho, Cupom e Checkout, Meus Pedidos e Área Administrativa: requisitos

Fonte: página pública de requisitos do QARENA (https://qarenaqa.vercel.app/requisitos), seções "Cadastro",
"Carrinho", "Cupom e Checkout", "Meus Pedidos" e "Área Administrativa", consultada em 2026-12-01.
O QARENA é um ambiente educacional de testes, com bugs plantados de propósito. Todos os dados são fictícios.

## Cadastro
1. O cadastro só deve ser concluído quando o aceite dos termos estiver marcado
2. O CPF informado deve ser validado pelo dígito verificador
3. A senha e a confirmação de senha devem ser idênticas
4. O telefone deve aceitar corretamente números de celular com nono dígito
5. O sistema deve avisar quando o e-mail informado já estiver cadastrado
6. Mensagens de sucesso só devem aparecer quando o cadastro for realmente concluído
7. A navegação por Tab entre os campos deve seguir a ordem visual do formulário

## Carrinho
8. A quantidade mínima de um item no carrinho deve ser 1, para remover use o botão de remover
9. O valor total do carrinho deve ser a soma de cada item multiplicado pela quantidade escolhida
10. O contador de itens do carrinho deve refletir corretamente o que está no carrinho, inclusive depois de remover um item
11. O carrinho deve ser exclusivo de cada conta logada
12. O campo de quantidade deve aceitar apenas números

## Cupom e Checkout
13. O cupom QA10 deve conceder exatamente 10% de desconto sobre o subtotal
14. Cupons fora do prazo de validade não devem ser aceitos
15. O código do cupom deve ser reconhecido independente de estar em maiúsculas ou minúsculas
16. Um cupom inválido deve exibir uma mensagem clara informando que o código não foi encontrado
17. Remover o cupom aplicado deve retornar o total ao valor original, sem desconto
18. A compra não deve ser concluída se o saldo de créditos QA for insuficiente
19. O botão de finalizar compra deve impedir o envio duplicado do mesmo pedido

## Meus Pedidos
20. A lista de pedidos deve mostrar apenas os pedidos do usuário logado
21. Os pedidos devem aparecer do mais recente para o mais antigo
22. O valor exibido em cada pedido deve ser o total pago, já considerando o desconto do cupom
23. O filtro por status deve mostrar apenas pedidos com aquele status

## Área Administrativa
24. Somente usuários com perfil de administrador devem conseguir acessar a área administrativa, inclusive por acesso direto pela URL
25. Uma edição feita pelo administrador deve refletir para todos os usuários do sistema
26. O campo de preço não deve aceitar valores negativos
27. O campo de estoque deve aceitar apenas números
28. Uma URL de imagem inválida deve ser validada, ou o card deve ter uma imagem alternativa quando a imagem falha
29. Marcar um produto como fora de estoque deve remover o item do carrinho de quem já tinha adicionado
30. Excluir um produto pela listagem deve pedir confirmação antes de excluir de verdade
31. O painel resumo do topo deve atualizar imediatamente depois de qualquer edição
