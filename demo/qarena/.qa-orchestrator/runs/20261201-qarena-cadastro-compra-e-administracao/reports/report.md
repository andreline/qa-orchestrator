# Relatório de qualidade: QARENA · Cadastro, compra e administração

- Execução: `20261201-qarena-cadastro-compra-e-administracao`
- Fonte: file requirements/compras-admin.md
- Ambiente: qarena
- Veredito: **Não liberar** (Há defeitos críticos/altos abertos ou cenários bloqueados.)

## Indicador

| Indicador | Valor |
|---|---|
| Cenários | 32 |
| Executados (aprovados + reprovados) | 32 |
| Aprovados / Reprovados / Bloqueados / Ignorados / Não executados | 4 / 28 / 0 / 0 / 0 |
| Taxa de aprovação | 12.5% |
| Requisitos exercitados | 96.8% |
| Defeitos (crítico/alto/médio/baixo) | 3/8/8/8 |
| Defeitos por prioridade (P1/P2/P3) | 9/10/8 |
| Riscos / Dúvidas / Melhorias / Ambiente | 0 / 0 / 0 / 0 |
| Evidências | 98 |
| Automatizados / documentados | 0/32 · 0/32 |

## Rastreabilidade: requisitos → cenários → achados

| ID | Requisito | Cobertura | Cenários | Achados |
|---|---|---|---|---|
| REQ-001 | O cadastro só deve ser concluído quando o aceite dos termos estiver marcado | Com falha | SCN-001 (Aprovado), SCN-002 (Reprovado) | FND-001 |
| REQ-002 | O CPF informado deve ser validado pelo dígito verificador | Com falha | SCN-001 (Aprovado), SCN-003 (Reprovado) | FND-002 |
| REQ-003 | A senha e a confirmação de senha devem ser idênticas | Com falha | SCN-001 (Aprovado), SCN-004 (Reprovado) | FND-003 |
| REQ-004 | O telefone deve aceitar corretamente números de celular com nono dígito | Com falha | SCN-005 (Reprovado) | FND-004 |
| REQ-005 | O sistema deve avisar quando o e-mail informado já estiver cadastrado | Sem cobertura | — | FND-005 |
| REQ-006 | Mensagens de sucesso só devem aparecer quando o cadastro for realmente concluído | Com falha | SCN-006 (Reprovado) | FND-005 |
| REQ-007 | A navegação por Tab entre os campos deve seguir a ordem visual do formulário | Com falha | SCN-007 (Reprovado) | FND-006 |
| REQ-008 | A quantidade mínima de um item no carrinho deve ser 1, para remover use o botão de remover | Com falha | SCN-008 (Reprovado) | FND-009 |
| REQ-009 | O valor total do carrinho deve ser a soma de cada item multiplicado pela quantidade escolhida | Com falha | SCN-009 (Reprovado) | FND-007 |
| REQ-010 | O contador de itens do carrinho deve refletir corretamente o que está no carrinho, inclusive depois de remover um item | Com falha | SCN-010 (Reprovado) | FND-010 |
| REQ-011 | O carrinho deve ser exclusivo de cada conta logada | Com falha | SCN-011 (Reprovado) | FND-008 |
| REQ-012 | O campo de quantidade deve aceitar apenas números | Verificado | SCN-012 (Aprovado) | — |
| REQ-013 | O cupom QA10 deve conceder exatamente 10% de desconto sobre o subtotal | Com falha | SCN-013 (Reprovado) | FND-012 |
| REQ-014 | Cupons fora do prazo de validade não devem ser aceitos | Com falha | SCN-014 (Reprovado) | FND-013 |
| REQ-015 | O código do cupom deve ser reconhecido independente de estar em maiúsculas ou minúsculas | Com falha | SCN-015 (Reprovado) | FND-015 |
| REQ-016 | Um cupom inválido deve exibir uma mensagem clara informando que o código não foi encontrado | Com falha | SCN-016 (Reprovado) | FND-016 |
| REQ-017 | Remover o cupom aplicado deve retornar o total ao valor original, sem desconto | Com falha | SCN-017 (Reprovado) | FND-014 |
| REQ-018 | A compra não deve ser concluída se o saldo de créditos QA for insuficiente | Com falha | SCN-018 (Reprovado) | FND-011 |
| REQ-019 | O botão de finalizar compra deve impedir o envio duplicado do mesmo pedido | Verificado | SCN-019 (Aprovado) | — |
| REQ-020 | A lista de pedidos deve mostrar apenas os pedidos do usuário logado | Com falha | SCN-020 (Reprovado) | FND-017 |
| REQ-021 | Os pedidos devem aparecer do mais recente para o mais antigo | Com falha | SCN-021 (Reprovado) | FND-019 |
| REQ-022 | O valor exibido em cada pedido deve ser o total pago, já considerando o desconto do cupom | Com falha | SCN-022 (Reprovado) | FND-018 |
| REQ-023 | O filtro por status deve mostrar apenas pedidos com aquele status | Com falha | SCN-023 (Reprovado) | FND-020 |
| REQ-024 | Somente usuários com perfil de administrador devem conseguir acessar a área administrativa, inclusive por acesso direto pela URL | Com falha | SCN-024 (Reprovado), SCN-025 (Reprovado) | FND-021 |
| REQ-025 | Uma edição feita pelo administrador deve refletir para todos os usuários do sistema | Com falha | SCN-026 (Reprovado) | FND-022 |
| REQ-026 | O campo de preço não deve aceitar valores negativos | Com falha | SCN-027 (Reprovado) | FND-023 |
| REQ-027 | O campo de estoque deve aceitar apenas números | Com falha | SCN-028 (Reprovado) | FND-026 |
| REQ-028 | Uma URL de imagem inválida deve ser validada, ou o card deve ter uma imagem alternativa quando a imagem falha | Verificado | SCN-029 (Aprovado) | — |
| REQ-029 | Marcar um produto como fora de estoque deve remover o item do carrinho de quem já tinha adicionado | Com falha | SCN-030 (Reprovado) | FND-024 |
| REQ-030 | Excluir um produto pela listagem deve pedir confirmação antes de excluir de verdade | Com falha | SCN-031 (Reprovado) | FND-025 |
| REQ-031 | O painel resumo do topo deve atualizar imediatamente depois de qualquer edição | Com falha | SCN-032 (Reprovado) | FND-027 |

## Cenários e resultados

| ID | Cenário | Tipo | Resultado | Execução | Evidências |
|---|---|---|---|---|---|
| SCN-001 | Cadastro com dados válidos é concluído e a conta consegue entrar | functional/web | Aprovado | EXE-001 | 2 |
| SCN-002 | Cadastro sem aceite dos termos não é concluído | negative/web | Reprovado | EXE-002 | 4 |
| SCN-003 | CPF com dígito verificador inválido é recusado | negative/web | Reprovado | EXE-003 | 4 |
| SCN-004 | Senha e confirmação diferentes impedem o cadastro | negative/web | Reprovado | EXE-004 | 4 |
| SCN-005 | Telefone celular com nono dígito é aceito por completo | boundary/web | Reprovado | EXE-005 | 3 |
| SCN-006 | Mensagem de sucesso não aparece quando o cadastro não é concluído | negative/web | Reprovado | EXE-006 | 4 |
| SCN-007 | A tecla Tab percorre os campos na ordem visual do formulário | accessibility/web | Reprovado | EXE-007 | 3 |
| SCN-008 | Diminuir a quantidade não deixa o item abaixo de 1 | boundary/web | Reprovado | EXE-008 | 3 |
| SCN-009 | Total do carrinho é a soma de preço × quantidade de cada item | functional/web | Reprovado | EXE-009 | 3 |
| SCN-010 | Contador do carrinho acompanha a remoção de um item | functional/web | Reprovado | EXE-010 | 3 |
| SCN-011 | Carrinho é exclusivo de cada conta | security/web | Reprovado | EXE-011 | 3 |
| SCN-012 | Campo de quantidade aceita apenas números | boundary/web | Aprovado | EXE-012 | 2 |
| SCN-013 | Cupom QA10 concede exatamente 10% sobre o subtotal | functional/web | Reprovado | EXE-013 | 3 |
| SCN-014 | Cupom fora da validade não é aceito | negative/web | Reprovado | EXE-014 | 3 |
| SCN-015 | Código do cupom é reconhecido em letras minúsculas | functional/web | Reprovado | EXE-015 | 3 |
| SCN-016 | Cupom inexistente mostra mensagem clara de código não encontrado | negative/web | Reprovado | EXE-016 | 3 |
| SCN-017 | Remover o cupom devolve o total ao valor sem desconto | functional/web | Reprovado | EXE-017 | 3 |
| SCN-018 | Compra não é concluída com saldo de créditos insuficiente | negative/web | Reprovado | EXE-018 | 3 |
| SCN-019 | Duplo clique em finalizar cria apenas um pedido | negative/web | Aprovado | EXE-019 | 2 |
| SCN-020 | Lista mostra apenas os pedidos do usuário logado | security/web | Reprovado | EXE-020 | 3 |
| SCN-021 | Pedidos aparecem do mais recente para o mais antigo | functional/web | Reprovado | EXE-021 | 3 |
| SCN-022 | Valor do pedido é o total pago, já com o desconto do cupom | functional/web | Reprovado | EXE-022 | 3 |
| SCN-023 | Filtro por status mostra apenas pedidos com aquele status | functional/web | Reprovado | EXE-023 | 3 |
| SCN-024 | Cliente não acessa a área administrativa pela URL | security/web | Reprovado | EXE-024 | 3 |
| SCN-025 | Usuário sem permissão não acessa a área administrativa pela URL | security/web | Reprovado | EXE-025 | 3 |
| SCN-026 | Edição do administrador reflete para os clientes | regression/web | Reprovado | EXE-026 | 3 |
| SCN-027 | Preço negativo não é aceito | negative/web | Reprovado | EXE-027 | 4 |
| SCN-028 | Estoque aceita apenas números | boundary/web | Reprovado | EXE-028 | 3 |
| SCN-029 | URL de imagem inválida é validada ou o card usa imagem alternativa | negative/web | Aprovado | EXE-029 | 3 |
| SCN-030 | Marcar produto como fora de estoque remove o item do carrinho do cliente | regression/web | Reprovado | EXE-030 | 3 |
| SCN-031 | Excluir produto pede confirmação antes de excluir | negative/web | Reprovado | EXE-031 | 4 |
| SCN-032 | Painel resumo atualiza imediatamente após uma edição | functional/web | Reprovado | EXE-032 | 3 |

## Defeitos

### FND-001 Conta é criada sem o aceite dos termos (severidade alta · prioridade P1)

- Esperado: Cadastro não concluído
- Obtido: A conta é criada e consegue entrar
- Por que esta severidade: Regra que protege o negócio (consentimento) é ignorada para todo novo usuário; exposição legal (termos e LGPD) sem impacto técnico imediato.
- Por que esta prioridade: Contas sem aceite acumulam passivo a cada cadastro; corrigir antes da liberação.
- Justificativa: Verificado pelo oráculo 'conta existe', não pela mensagem.
- Vínculos: REQ-001, SCN-002, EXE-002

### FND-002 CPF com dígito verificador inválido é aceito no cadastro (severidade média · prioridade P2)

- Esperado: CPF recusado
- Obtido: Conta criada
- Por que esta severidade: Dado de identificação inválido entra na base; facilita cadastros falsos, mas não expõe dados de terceiros.
- Por que esta prioridade: Corrigir no próximo ciclo; vira P1 se o CPF for usado em pagamento ou nota fiscal.
- Justificativa: Checksum mod 11 não aplicado no cadastro.
- Vínculos: REQ-002, SCN-003, EXE-003

### FND-003 Cadastro é concluído com senha e confirmação diferentes (severidade média · prioridade P2)

- Esperado: Cadastro recusado
- Obtido: Conta criada e acessível
- Por que esta severidade: O usuário pode ficar com uma senha diferente da que pretendia e perder o acesso; recuperação existe como contorno.
- Por que esta prioridade: Gera chamados de suporte; próximo ciclo.
- Justificativa: A validação de confirmação não bloqueia o envio.
- Vínculos: REQ-003, SCN-004, EXE-004

### FND-004 Telefone celular perde o nono dígito (severidade média · prioridade P2)

- Esperado: (81) 98765-4321
- Obtido: (81) 9876-5432
- Por que esta severidade: Dado de contato corrompido para todo celular brasileiro (11 dígitos); comunicação com o cliente falha.
- Por que esta prioridade: Afeta todos os cadastros novos, sem contorno; próximo ciclo.
- Justificativa: Máscara limitada a 10 dígitos.
- Vínculos: REQ-004, SCN-005, EXE-005

### FND-005 Mensagem de sucesso aparece quando o cadastro não é concluído (severidade média · prioridade P2)

- Esperado: Sem mensagem de sucesso; aviso de e-mail já cadastrado
- Obtido: Modal 'Conta criada' com número; login com a senha nova falha
- Por que esta severidade: Mensagem falsa: o usuário acha que tem conta e não consegue entrar.
- Por que esta prioridade: Próximo ciclo; decidir antes a forma do aviso por causa da enumeração (ver execução de Login).
- Justificativa: Mesmo comportamento observado na execução de Login (SCN-019).
- Vínculos: REQ-005, REQ-006, SCN-006, EXE-006

### FND-006 Ordem do Tab no cadastro não segue a ordem visual e pula o aceite dos termos (severidade média · prioridade P2)

- Esperado: nome → e-mail → CPF → telefone → senha → confirmação → termos
- Obtido: nome → telefone → e-mail → confirmação → CPF → senha → (sai do formulário)
- Por que esta severidade: Barreira para quem navega por teclado ou leitor de tela (WCAG 2.4.3, ordem de foco): o aceite dos termos fica fora da sequência.
- Por que esta prioridade: Acessibilidade é requisito de produto e legal; próximo ciclo.
- Justificativa: Provável tabindex manual nos campos.
- Vínculos: REQ-007, SCN-007, EXE-007

### FND-007 Total do carrinho ignora a quantidade dos itens (severidade crítica · prioridade P1)

- Esperado: R$ 69,60
- Obtido: R$ 49,80
- Por que esta severidade: Valor monetário errado no fluxo principal de compra para qualquer carrinho com quantidade > 1 (guia: dinheiro calculado errado = crítico).
- Por que esta prioridade: Afeta receita diretamente; corrigir antes de qualquer liberação.
- Justificativa: O total soma preços unitários sem multiplicar pela quantidade.
- Vínculos: REQ-009, SCN-009, EXE-009

### FND-008 Carrinho de uma conta aparece para outra conta no mesmo navegador (severidade alta · prioridade P1 · Vulnerabilidade comprovada)

- Esperado: Carrinho vazio para a conta B
- Obtido: A mochila da conta A aparece no carrinho da conta B
- Por que esta severidade: Dados de uma conta expostos a outra (computador compartilhado) e risco de compra de itens alheios; volume de dados limitado ao carrinho.
- Por que esta prioridade: Privacidade entre contas; corrigir antes da liberação.
- Justificativa: Vulnerabilidade comprovada: o cenário de segurança falhou com evidência. O carrinho não é associado à conta.
- Vínculos: REQ-011, SCN-011, EXE-011

### FND-009 Quantidade pode chegar a 0 com o item ainda no carrinho (severidade baixa · prioridade P3)

- Esperado: Quantidade continua 1
- Obtido: Quantidade 0 com o item listado
- Por que esta severidade: Estado incoerente, sem cobrança errada demonstrada.
- Por que esta prioridade: Baixo impacto.
- Justificativa: Limite mínimo não aplicado ao botão de diminuir.
- Vínculos: REQ-008, SCN-008, EXE-008

### FND-010 Contador do carrinho não diminui ao remover um item (severidade baixa · prioridade P3)

- Esperado: Contador 1
- Obtido: Contador continua 2
- Por que esta severidade: Informação incorreta na navegação; o carrinho em si está correto.
- Por que esta prioridade: Cosmético funcional.
- Justificativa: Contador não é recalculado na remoção.
- Vínculos: REQ-010, SCN-010, EXE-010

### FND-011 Compra é concluída sem créditos suficientes e o saldo fica negativo (severidade crítica · prioridade P1)

- Esperado: Compra recusada
- Obtido: Pedido criado; saldo -299
- Por que esta severidade: Venda sem pagamento: perda financeira direta e saldo negativo, sem contorno.
- Por que esta prioridade: Bloqueia a liberação.
- Justificativa: Validação de saldo ausente no checkout.
- Vínculos: REQ-018, SCN-018, EXE-018

### FND-012 Cupom QA10 concede 5% em vez de 10% (severidade crítica · prioridade P1)

- Esperado: Desconto 3,99
- Obtido: Desconto 2,00
- Por que esta severidade: Valor cobrado diferente do anunciado em toda compra com o cupom (dinheiro calculado errado; exposição a reclamações de consumidor).
- Por que esta prioridade: Promoção ativa; corrigir antes da liberação.
- Justificativa: Percentual aplicado diferente do cadastrado.
- Vínculos: REQ-013, SCN-013, EXE-013

### FND-013 Cupom vencido (PROMOEXPIRADA) é aceito (severidade alta · prioridade P1)

- Esperado: Cupom recusado
- Obtido: Aplicado com 20% de desconto
- Por que esta severidade: Desconto indevido para qualquer pessoa que conheça o código; perda financeira limitada ao percentual do cupom.
- Por que esta prioridade: Exploração trivial; corrigir antes da liberação.
- Justificativa: Validade não é verificada.
- Vínculos: REQ-014, SCN-014, EXE-014

### FND-014 Remover o cupom não remove o desconto (severidade alta · prioridade P2)

- Esperado: Desconto 0 e total igual ao subtotal
- Obtido: Desconto continua aplicado
- Por que esta severidade: Total final errado após uma ação comum; o valor indevido é limitado ao do cupom já concedido (por isso alta, e não crítica).
- Por que esta prioridade: Próximo ciclo; vira P1 se for possível acumular com outro cupom (não testado).
- Justificativa: Estado do desconto não é limpo na remoção.
- Vínculos: REQ-017, SCN-017, EXE-017

### FND-015 Cupom em letras minúsculas não é reconhecido (severidade baixa · prioridade P3)

- Esperado: Cupom aplicado
- Obtido: Nada acontece
- Por que esta severidade: Contorno simples (digitar em maiúsculas).
- Por que esta prioridade: Baixo impacto, mas soma com a falta de mensagem (REQ-016).
- Justificativa: Comparação sensível a maiúsculas.
- Vínculos: REQ-015, SCN-015, EXE-015

### FND-016 Cupom inexistente não exibe nenhuma mensagem (severidade baixa · prioridade P3)

- Esperado: Mensagem de código não encontrado
- Obtido: Nenhuma mensagem; nada muda
- Por que esta severidade: Usuário fica sem retorno; sem impacto financeiro.
- Por que esta prioridade: UX.
- Justificativa: Erro silencioso.
- Vínculos: REQ-016, SCN-016, EXE-016

### FND-017 Pedido de uma conta aparece em Meus Pedidos de outra conta (severidade alta · prioridade P1 · Vulnerabilidade comprovada)

- Esperado: Pedido da conta A não aparece
- Obtido: O pedido da conta A aparece para a conta B
- Por que esta severidade: Exposição de dados de compra entre contas (privacidade). Alta e não crítica: limitado ao mesmo navegador nesta aplicação.
- Por que esta prioridade: Privacidade; corrigir antes da liberação.
- Justificativa: Vulnerabilidade comprovada; mesma causa provável do carrinho compartilhado (dados não associados à conta).
- Vínculos: REQ-020, SCN-020, EXE-020

### FND-018 Pedido mostra o subtotal em vez do total pago com cupom (severidade média · prioridade P2)

- Esperado: R$ 127,42
- Obtido: R$ 149,90
- Por que esta severidade: Registro financeiro exibido errado para o cliente; o valor debitado está correto.
- Por que esta prioridade: Gera dúvida e contestação; próximo ciclo.
- Justificativa: A lista usa o subtotal.
- Vínculos: REQ-022, SCN-022, EXE-022

### FND-019 Pedidos aparecem do mais antigo para o mais recente (severidade baixa · prioridade P3)

- Esperado: Mais recente primeiro
- Obtido: Ordem crescente de data
- Por que esta severidade: Usabilidade.
- Por que esta prioridade: Baixo impacto.
- Justificativa: Ordenação invertida.
- Vínculos: REQ-021, SCN-021, EXE-021

### FND-020 Filtro de status 'Entregue' mostra pedidos com outros status (severidade baixa · prioridade P3)

- Esperado: Somente pedidos Entregue
- Obtido: Inclui pedido Enviado (PED-1003)
- Por que esta severidade: Informação de acompanhamento incorreta, sem efeito financeiro.
- Por que esta prioridade: Baixo impacto.
- Justificativa: Filtro com critério diferente do status exibido.
- Vínculos: REQ-023, SCN-023, EXE-023

### FND-021 Cliente e usuário sem permissão acessam a área administrativa pela URL (severidade alta · prioridade P1 · Vulnerabilidade comprovada)

- Esperado: Acesso negado
- Obtido: Painel administrativo completo, com botões de editar e excluir
- Por que esta severidade: Escalada de privilégio na interface. Alta e não crítica porque a execução não demonstrou o cliente salvando uma alteração; se salvar, vira crítica.
- Por que esta prioridade: Controle de acesso administrativo; corrigir antes da liberação.
- Justificativa: Vulnerabilidade comprovada (acesso). Próximo passo: verificar se a edição feita por cliente persiste.
- Vínculos: REQ-024, SCN-024, SCN-025, EXE-024, EXE-025

### FND-022 Preço editado pelo administrador não chega aos clientes (severidade alta · prioridade P1)

- Esperado: R$ 33,33
- Obtido: R$ 29,90
- Por que esta severidade: O catálogo administrado não controla o que é vendido; preços e promoções ficam fora de controle.
- Por que esta prioridade: Função central do admin; antes da liberação.
- Justificativa: Alteração não propagada para a vitrine.
- Vínculos: REQ-025, SCN-026, EXE-026

### FND-023 Preço negativo é salvo no cadastro de produto (severidade alta · prioridade P2)

- Esperado: Valor recusado
- Obtido: Salvo; listagem mostra -R$ 10,00
- Por que esta severidade: Permite produto com preço negativo (crédito para o comprador). Alta e não crítica porque exige acesso de administrador e, hoje, a alteração não chega à vitrine (ver defeito anterior).
- Por que esta prioridade: Vira P1 quando a propagação admin → cliente for corrigida.
- Justificativa: Validação de faixa ausente.
- Vínculos: REQ-026, SCN-027, EXE-027

### FND-024 Produto marcado como esgotado continua no carrinho do cliente (severidade média · prioridade P2)

- Esperado: Item removido
- Obtido: Item continua no carrinho
- Por que esta severidade: Permite vender item indisponível; depende do checkout validar o estoque (não verificado).
- Por que esta prioridade: Próximo ciclo.
- Justificativa: Integração admin → carrinho ausente.
- Vínculos: REQ-029, SCN-030, EXE-030

### FND-025 Exclusão de produto acontece sem confirmação (severidade média · prioridade P2)

- Esperado: Pedido de confirmação
- Obtido: Produto excluído imediatamente
- Por que esta severidade: Perda de dado do catálogo por um clique acidental, sem desfazer.
- Por que esta prioridade: Próximo ciclo.
- Justificativa: Ação destrutiva sem proteção.
- Vínculos: REQ-030, SCN-031, EXE-031

### FND-026 Campo de estoque aceita letras (severidade baixa · prioridade P3)

- Esperado: Somente números
- Obtido: Aceita 'abc'
- Por que esta severidade: Validação de entrada; impacto depende do salvamento (não verificado).
- Por que esta prioridade: Baixo impacto.
- Justificativa: Campo type=text sem filtro.
- Vínculos: REQ-027, SCN-028, EXE-028

### FND-027 Painel resumo não atualiza após alterar o estoque (severidade baixa · prioridade P3)

- Esperado: Sem estoque: 3
- Obtido: Sem estoque: 2
- Por que esta severidade: Indicador desatualizado para o administrador.
- Por que esta prioridade: Baixo impacto.
- Justificativa: Resumo não recalculado.
- Vínculos: REQ-031, SCN-032, EXE-032

## Recomendações

- 1 requisito(s) ainda sem cenário: REQ-005. _(Calculada a partir dos dados)_
- 11 defeito(s) crítico(s)/alto(s) aberto(s): a liberação não é recomendada até a correção ou aceite formal. _(Calculada a partir dos dados)_
- Bloquear a liberação até corrigir os 3 defeitos críticos de dinheiro (total do carrinho, compra sem saldo, cupom QA10) e os acessos indevidos (área admin por URL, carrinho e pedidos entre contas). _(Analista, REC-001)_
- Associar carrinho e pedidos à conta logada resolve duas falhas de privacidade de uma vez (mesma causa provável). _(Analista, REC-002)_
- Antes de corrigir o preço negativo, corrigir a propagação admin → cliente; na ordem inversa, o preço negativo passa a chegar à vitrine. _(Analista, REC-003)_
- Risco residual: o cliente na área admin só foi verificado visualmente; testar se uma edição salva por cliente persiste. Somente Chromium foi usado nesta execução. _(Analista, REC-004)_
- Risco residual: o bloqueio de pedido duplicado (REQ-019) foi verificado só com duplo clique no Chromium; não foram testados reenvio por F5, voltar e reenviar, ou duas abas. _(Analista, REC-005)_
- Risco residual: a validação de URL de imagem (REQ-028) foi verificada com um único endereço inválido (domínio inexistente); não foram testados URL malformada, imagem que retorna 404 nem conteúdo não-imagem. _(Analista, REC-006)_
- REQ-005 (aviso de e-mail já cadastrado) não tem cenário próprio nesta execução: foi coberto na execução de Login (SCN-019, defeito e dúvida de segurança) e aqui pelo SCN-006. O plano foi corrigido para vincular o SCN-006 também ao REQ-005 nas próximas execuções. _(Analista, REC-007)_

_Todos os indicadores foram calculados a partir de run.json pelo QA Orchestrator._
