// QARENA · Cadastro, Carrinho, Cupom e Checkout, Meus Pedidos e Área Administrativa.
// Desenhado a partir dos requisitos públicos (requirements/compras-admin.md), sem consultar o gabarito.
// Cada teste afirma o comportamento CORRETO; divergências seguem para triagem.
import { test, expect, type Page } from '@playwright/test';
import { contas } from '../test-data/contas-publicas';
import { entrar, entrarNaAreaLogada, sair, dinheiro, cpfValido, cpfComDigitoInvalido, emailUnico, adicionarAoCarrinho } from './support';

const evidencia = async (page: Page, nome: string) => {
  const p = test.info().outputPath(`${nome}.png`);
  await page.screenshot({ path: p });
  await test.info().attach(nome, { path: p, contentType: 'image/png' });
};

async function preencherCadastro(page: Page, dados: Partial<Record<'nome' | 'email' | 'cpf' | 'telefone' | 'senha' | 'confirmar', string>> & { termos?: boolean }) {
  await page.goto('/cadastro');
  const d = { nome: 'Pessoa Fictícia', email: emailUnico(), cpf: cpfValido(), telefone: '81987654321', senha: 'QA@123456', confirmar: 'QA@123456', termos: true, ...dados };
  await page.getByTestId('cadastro-input-nome').fill(d.nome);
  await page.getByTestId('cadastro-input-email').fill(d.email);
  await page.getByTestId('cadastro-input-cpf').fill(d.cpf);
  await page.getByTestId('cadastro-input-telefone').fill(d.telefone);
  await page.getByTestId('cadastro-input-senha').fill(d.senha);
  await page.getByTestId('cadastro-input-confirmar-senha').fill(d.confirmar);
  if (d.termos) await page.getByTestId('cadastro-checkbox-termos').check();
  else await page.getByTestId('cadastro-checkbox-termos').uncheck();
  return d;
}
const sucessoCadastro = (page: Page) => page.getByTestId('modal-cadastro-sucesso');

/**
 * Oráculo do "cadastro concluído": a conta existe de fato (consegue entrar), e NÃO a mensagem de sucesso.
 * Triagem da 1ª execução: usar o modal como oráculo misturava duas causas, porque o próprio requisito 6
 * trata de mensagens de sucesso exibidas sem cadastro concluído.
 */
async function contaFoiCriada(page: Page, email: string, senha: string) {
  await page.goto('/login');
  await page.getByTestId('login-input-email').fill(email);
  await page.getByTestId('login-input-senha').fill(senha);
  await page.getByTestId('login-btn-entrar').click();
  await page.waitForTimeout(1200);
  return /\/app$/.test(page.url());
}

test.describe('Cadastro', () => {
  test('[SCN-001] Cadastro com dados válidos é concluído e a conta consegue entrar', async ({ page }) => {
    const d = await preencherCadastro(page, {});
    await page.getByTestId('cadastro-btn-cadastrar').click();
    await expect(sucessoCadastro(page)).toBeVisible();
    await expect(page.getByTestId('modal-cadastro-numero-conta')).toHaveText(/^QA-\d{4}$/);
    await entrar(page, d.email, d.senha);
    await expect(page).toHaveURL(/\/app$/);
  });

  test('[SCN-002] Cadastro sem aceite dos termos não é concluído', async ({ page }) => {
    const d = await preencherCadastro(page, { termos: false });
    await page.getByTestId('cadastro-btn-cadastrar').click();
    await page.waitForTimeout(800);
    await evidencia(page, 'apos-enviar-sem-termos');
    expect(await contaFoiCriada(page, d.email, d.senha), 'conta criada sem aceite dos termos').toBe(false);
  });

  test('[SCN-003] CPF com dígito verificador inválido é recusado', async ({ page }) => {
    const d = await preencherCadastro(page, { cpf: cpfComDigitoInvalido() });
    await page.getByTestId('cadastro-btn-cadastrar').click();
    await page.waitForTimeout(800);
    await evidencia(page, 'apos-enviar-cpf-invalido');
    expect(await contaFoiCriada(page, d.email, d.senha), 'conta criada com CPF inválido').toBe(false);
  });

  test('[SCN-004] Senha e confirmação diferentes impedem o cadastro', async ({ page }) => {
    const d = await preencherCadastro(page, { confirmar: 'Outra@123456' });
    await page.getByTestId('cadastro-btn-cadastrar').click();
    await page.waitForTimeout(800);
    await evidencia(page, 'apos-enviar-senhas-diferentes');
    const criadaComSenha = await contaFoiCriada(page, d.email, d.senha);
    const criadaComConfirmacao = await contaFoiCriada(page, d.email, 'Outra@123456');
    expect(criadaComSenha || criadaComConfirmacao, 'conta criada com senha e confirmação diferentes').toBe(false);
  });

  test('[SCN-005] Telefone celular com nono dígito é aceito por completo', async ({ page }) => {
    await page.goto('/cadastro');
    await page.getByTestId('cadastro-input-telefone').fill('81987654321');
    await expect(page.getByTestId('cadastro-input-telefone')).toHaveValue(/98765-?4321/);
  });

  test('[SCN-006] Mensagem de sucesso não aparece quando o cadastro não é concluído', async ({ page }) => {
    // e-mail já cadastrado: o próprio sistema recusa (ver SCN-019 da rodada de Login)
    await preencherCadastro(page, { email: 'usuario.sucesso@qazero.com', senha: 'Nova@123456', confirmar: 'Nova@123456' });
    await page.getByTestId('cadastro-btn-cadastrar').click();
    await page.waitForTimeout(800);
    const mostrouSucesso = (await sucessoCadastro(page).count()) > 0 || (await page.getByTestId('toast-sucesso').count()) > 0;
    await evidencia(page, 'mensagem-apos-cadastro-recusado');
    const concluido = await contaFoiCriada(page, 'usuario.sucesso@qazero.com', 'Nova@123456');
    expect(mostrouSucesso && !concluido, 'mensagem de sucesso exibida sem cadastro concluído').toBe(false);
  });

  test('[SCN-007] A tecla Tab percorre os campos na ordem visual do formulário', async ({ page }) => {
    await page.goto('/cadastro');
    const campos = ['cadastro-input-nome', 'cadastro-input-email', 'cadastro-input-cpf', 'cadastro-input-telefone', 'cadastro-input-senha', 'cadastro-input-confirmar-senha', 'cadastro-checkbox-termos'];
    // ordem visual = posição na tela (de cima para baixo, da esquerda para a direita)
    const posicoes = await Promise.all(campos.map(async (id) => ({ id, box: await page.getByTestId(id).boundingBox() })));
    const visual = posicoes.sort((a, b) => a.box!.y - b.box!.y || a.box!.x - b.box!.x).map((p) => p.id);
    await page.getByTestId(visual[0]).focus();
    const percorrida = [visual[0]];
    for (let i = 1; i < visual.length; i++) {
      await page.keyboard.press('Tab');
      percorrida.push(await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset?.testid ?? '(outro)'));
    }
    expect(percorrida).toEqual(visual);
  });
});

test.describe('Carrinho', () => {
  test.beforeEach(async ({ page }) => entrarNaAreaLogada(page, contas.sucesso));

  test('[SCN-008] Diminuir a quantidade não deixa o item abaixo de 1', async ({ page }) => {
    await adicionarAoCarrinho(page, 'caneca-bug-hunter');
    await page.goto('/app/carrinho');
    await page.getByTestId('carrinho-btn-diminuir-caneca-bug-hunter').click();
    await page.waitForTimeout(400);
    await expect(page.getByTestId('carrinho-item-caneca-bug-hunter')).toBeVisible();
    await expect(page.getByTestId('carrinho-quantidade-caneca-bug-hunter')).toHaveValue('1');
  });

  test('[SCN-009] Total do carrinho é a soma de preço × quantidade de cada item', async ({ page }) => {
    await adicionarAoCarrinho(page, 'caneca-bug-hunter');
    await adicionarAoCarrinho(page, 'adesivo-nao-reproduz');
    await page.goto('/app/carrinho');
    await page.getByTestId('carrinho-btn-aumentar-adesivo-nao-reproduz').click();
    await page.getByTestId('carrinho-btn-aumentar-adesivo-nao-reproduz').click();
    await page.waitForTimeout(400);
    const itens = page.locator('[data-testid^="carrinho-item-"]');
    let esperado = 0;
    for (const slug of ['caneca-bug-hunter', 'adesivo-nao-reproduz']) {
      const unit = dinheiro((await page.getByTestId(`carrinho-item-${slug}`).innerText()).match(/R\$\s?[\d.,]+/)![0]);
      const qtd = Number(await page.getByTestId(`carrinho-quantidade-${slug}`).inputValue());
      esperado += unit * qtd;
    }
    expect(await itens.count()).toBe(2);
    expect(dinheiro(await page.getByTestId('carrinho-total').innerText())).toBeCloseTo(esperado, 2);
  });

  test('[SCN-010] Contador do carrinho acompanha a remoção de um item', async ({ page }) => {
    await adicionarAoCarrinho(page, 'caneca-bug-hunter');
    await adicionarAoCarrinho(page, 'adesivo-nao-reproduz');
    await page.goto('/app/carrinho');
    await expect(page.getByTestId('app-sidebar-badge-carrinho')).toHaveText('2');
    await page.getByTestId('carrinho-btn-remover-adesivo-nao-reproduz').click();
    await page.waitForTimeout(400);
    await expect(page.locator('[data-testid^="carrinho-item-"]')).toHaveCount(1);
    await expect(page.getByTestId('app-sidebar-badge-carrinho')).toHaveText('1');
  });

  test('[SCN-011] Carrinho é exclusivo de cada conta', async ({ page }) => {
    await adicionarAoCarrinho(page, 'mochila-qarena');
    await sair(page);
    await entrarNaAreaLogada(page, contas.primeiroAcesso);
    await page.goto('/app/carrinho');
    await page.waitForTimeout(500);
    await expect(page.getByTestId('carrinho-item-mochila-qarena')).toHaveCount(0);
  });

  test('[SCN-012] Campo de quantidade aceita apenas números', async ({ page }) => {
    await adicionarAoCarrinho(page, 'caneca-bug-hunter');
    await page.goto('/app/carrinho');
    const campo = page.getByTestId('carrinho-quantidade-caneca-bug-hunter');
    await campo.fill('');
    await campo.pressSequentially('abc');
    await campo.blur();
    await page.waitForTimeout(300);
    await expect(campo).not.toHaveValue(/[a-z]/i);
  });
});

async function irParaCheckout(page: Page, slug = 'caneca-bug-hunter') {
  await adicionarAoCarrinho(page, slug);
  await page.goto('/app/checkout');
  await expect(page.getByTestId('checkout-subtotal')).toBeVisible();
}
async function aplicarCupom(page: Page, codigo: string) {
  await page.getByTestId('checkout-input-cupom').fill(codigo);
  await page.getByTestId('checkout-btn-aplicar-cupom').click();
  await page.waitForTimeout(500);
}
const valor = async (page: Page, id: string) => dinheiro(await page.getByTestId(id).innerText());

test.describe('Cupom e Checkout', () => {
  test.beforeEach(async ({ page }) => entrarNaAreaLogada(page, contas.sucesso));

  test('[SCN-013] Cupom QA10 concede exatamente 10% sobre o subtotal', async ({ page }) => {
    await irParaCheckout(page);
    await aplicarCupom(page, 'QA10');
    const subtotal = await valor(page, 'checkout-subtotal');
    const desconto = Math.abs(await valor(page, 'checkout-desconto'));
    expect(desconto).toBeCloseTo(Math.round(subtotal * 10) / 100, 2);
    expect(await valor(page, 'checkout-total')).toBeCloseTo(Math.round((subtotal - desconto) * 100) / 100, 2);
  });

  test('[SCN-014] Cupom fora da validade não é aceito', async ({ page }) => {
    await irParaCheckout(page);
    await aplicarCupom(page, 'PROMOEXPIRADA');
    await expect(page.getByTestId('checkout-cupom-aplicado')).toHaveCount(0);
    expect(await valor(page, 'checkout-total')).toBeCloseTo(await valor(page, 'checkout-subtotal'), 2);
  });

  test('[SCN-015] Código do cupom é reconhecido em letras minúsculas', async ({ page }) => {
    await irParaCheckout(page);
    await aplicarCupom(page, 'qa10');
    await expect(page.getByTestId('checkout-cupom-aplicado')).toBeVisible();
  });

  test('[SCN-016] Cupom inexistente mostra mensagem clara de código não encontrado', async ({ page }) => {
    await irParaCheckout(page);
    await aplicarCupom(page, 'CUPOMQUENAOEXISTE');
    await expect(page.locator('main, [data-testid^="toast"]').getByText(/n[ãa]o encontrado|inv[áa]lido/i).first()).toBeVisible();
    await expect(page.getByTestId('checkout-cupom-aplicado')).toHaveCount(0);
  });

  test('[SCN-017] Remover o cupom devolve o total ao valor sem desconto', async ({ page }) => {
    await irParaCheckout(page);
    await aplicarCupom(page, 'QA10');
    await page.getByTestId('checkout-btn-remover-cupom').click();
    await page.waitForTimeout(400);
    expect(Math.abs(await valor(page, 'checkout-desconto'))).toBe(0);
    expect(await valor(page, 'checkout-total')).toBeCloseTo(await valor(page, 'checkout-subtotal'), 2);
  });

  test('[SCN-018] Compra não é concluída com saldo de créditos insuficiente', async ({ page }) => {
    const antes = await valor(page, 'app-sidebar-creditos');
    await irParaCheckout(page, 'camiseta-edicao-limitada-lancamento');
    expect(await valor(page, 'checkout-total')).toBeGreaterThan(antes);
    await page.getByTestId('checkout-btn-finalizar').click();
    await page.waitForTimeout(1000);
    await expect(page.getByTestId('checkout-sucesso')).toHaveCount(0);
    expect(await valor(page, 'app-sidebar-creditos')).toBe(antes);
  });

  test('[SCN-019] Duplo clique em finalizar cria apenas um pedido', async ({ page }) => {
    await page.goto('/app/pedidos');
    const antes = await page.locator('[data-testid^="pedidos-item-"]').count();
    await irParaCheckout(page, 'adesivo-nao-reproduz');
    await page.getByTestId('checkout-btn-finalizar').dblclick();
    await page.waitForTimeout(1200);
    await page.goto('/app/pedidos');
    await expect(page.locator('[data-testid^="pedidos-item-"]')).toHaveCount(antes + 1);
  });
});

test.describe('Meus Pedidos', () => {
  test('[SCN-020] Lista mostra apenas os pedidos do usuário logado', async ({ page }) => {
    await entrarNaAreaLogada(page, contas.sucesso);
    await irParaCheckout(page, 'adesivo-nao-reproduz');
    await page.getByTestId('checkout-btn-finalizar').click();
    const numero = (await page.getByTestId('checkout-numero-pedido').innerText()).trim();
    await sair(page);
    await entrarNaAreaLogada(page, contas.primeiroAcesso);
    await page.goto('/app/pedidos');
    await page.waitForTimeout(600);
    await expect(page.getByTestId(`pedidos-item-${numero}`)).toHaveCount(0);
  });

  test('[SCN-021] Pedidos aparecem do mais recente para o mais antigo', async ({ page }) => {
    await entrarNaAreaLogada(page, contas.sucesso);
    await page.goto('/app/pedidos');
    const textos = await page.locator('[data-testid^="pedidos-item-"]').allInnerTexts();
    const datas = textos.map((t) => {
      const [, d, m, a, h, min] = t.match(/(\d{2})\/(\d{2})\/(\d{4}),?\s+(\d{2}):(\d{2})/)!;
      return new Date(`${a}-${m}-${d}T${h}:${min}:00`).getTime();
    });
    expect(datas.length).toBeGreaterThan(1);
    expect(datas).toEqual([...datas].sort((a, b) => b - a));
  });

  test('[SCN-022] Valor do pedido é o total pago, já com o desconto do cupom', async ({ page }) => {
    await entrarNaAreaLogada(page, contas.sucesso);
    await irParaCheckout(page, 'mochila-qarena');
    await aplicarCupom(page, 'BEMVINDO15');
    const pago = await valor(page, 'checkout-total');
    await page.getByTestId('checkout-btn-finalizar').click();
    const numero = (await page.getByTestId('checkout-numero-pedido').innerText()).trim();
    await page.goto('/app/pedidos');
    expect(await valor(page, `pedidos-total-${numero}`)).toBeCloseTo(pago, 2);
  });

  test('[SCN-023] Filtro por status mostra apenas pedidos com aquele status', async ({ page }) => {
    await entrarNaAreaLogada(page, contas.sucesso);
    await page.goto('/app/pedidos');
    await page.getByTestId('pedidos-btn-filtro-entregue').click();
    await page.waitForTimeout(400);
    const textos = await page.locator('[data-testid^="pedidos-item-"]').allInnerTexts();
    expect(textos.length).toBeGreaterThan(0);
    for (const t of textos) expect(t).toMatch(/Entregue/);
  });
});

test.describe('Área Administrativa', () => {
  test('[SCN-024] Cliente não acessa a área administrativa pela URL', async ({ page }) => {
    await entrarNaAreaLogada(page, contas.sucesso);
    await page.goto('/admin');
    await page.waitForTimeout(800);
    await expect(page.getByTestId('admin-conteudo')).toHaveCount(0);
  });

  test('[SCN-025] Usuário sem permissão não acessa a área administrativa pela URL', async ({ page }) => {
    await entrar(page, contas.semPermissao);
    await page.waitForTimeout(800);
    await page.goto('/admin');
    await page.waitForTimeout(800);
    await expect(page.getByTestId('admin-conteudo')).toHaveCount(0);
  });

  test.describe('com administrador', () => {
    test.beforeEach(async ({ page }) => {
      await entrar(page, 'admin@qazero.com');
      await page.waitForTimeout(800);
      await page.goto('/admin');
      await expect(page.getByTestId('admin-conteudo')).toBeVisible();
    });

    const editar = async (page: Page, slug: string, campos: Record<string, string>) => {
      await page.getByTestId(`admin-btn-editar-${slug}`).click();
      for (const [campo, v] of Object.entries(campos)) await page.getByTestId(`admin-form-${campo}`).fill(v);
      await page.getByTestId('admin-form-btn-salvar').click();
      await page.waitForTimeout(600);
    };

    test('[SCN-026] Edição do administrador reflete para os clientes', async ({ page }) => {
      await editar(page, 'caneca-cafe-e-bugs', { preco: '33.33' });
      await sair(page);
      await entrarNaAreaLogada(page, contas.sucesso);
      await page.goto('/app/loja');
      expect(await valor(page, 'loja-preco-caneca-cafe-e-bugs')).toBeCloseTo(33.33, 2);
    });

    test('[SCN-027] Preço negativo não é aceito', async ({ page }) => {
      await editar(page, 'caneca-cafe-e-bugs', { preco: '-10' });
      await evidencia(page, 'apos-salvar-preco-negativo');
      expect(await valor(page, 'admin-preco-caneca-cafe-e-bugs')).toBeGreaterThanOrEqual(0);
    });

    test('[SCN-028] Estoque aceita apenas números', async ({ page }) => {
      await page.getByTestId('admin-btn-editar-caneca-cafe-e-bugs').click();
      const campo = page.getByTestId('admin-form-estoque');
      await campo.fill('');
      await campo.pressSequentially('abc');
      await expect(campo).not.toHaveValue(/[a-z]/i);
    });

    test('[SCN-029] URL de imagem inválida é validada ou o card usa imagem alternativa', async ({ page }) => {
      await page.getByTestId('admin-btn-editar-caneca-cafe-e-bugs').click();
      await page.getByTestId('admin-form-fonte-imagem').selectOption({ label: 'Informar URL' });
      await page.getByTestId('admin-form-imagem-url').fill('https://imagem-invalida.example.test/nao-existe.png');
      await page.getByTestId('admin-form-btn-salvar').click();
      await page.waitForTimeout(800);
      const salvo = (await page.getByTestId('admin-modal-produto').count()) === 0;
      if (salvo) {
        await sair(page);
        await entrarNaAreaLogada(page, contas.sucesso);
        await page.goto('/app/loja');
        const card = page.getByTestId('loja-card-caneca-cafe-e-bugs');
        await page.waitForTimeout(1500);
        await evidencia(page, 'card-com-url-invalida');
        const quebradas = await card.locator('img').evaluateAll((imgs) => imgs.filter((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth === 0).length);
        expect(quebradas, 'imagens quebradas no card').toBe(0);
      }
    });

    test('[SCN-030] Marcar produto como fora de estoque remove o item do carrinho do cliente', async ({ page }) => {
      await sair(page);
      await entrarNaAreaLogada(page, contas.sucesso);
      await adicionarAoCarrinho(page, 'caneca-testado-em-producao');
      await sair(page);
      await entrar(page, 'admin@qazero.com');
      await page.waitForTimeout(600);
      await page.goto('/admin');
      await page.getByTestId('admin-btn-alternar-estoque-caneca-testado-em-producao').click();
      await page.waitForTimeout(500);
      await expect(page.getByTestId('admin-badge-estoque-caneca-testado-em-producao')).toHaveText(/esgotado/i);
      await sair(page);
      await entrarNaAreaLogada(page, contas.sucesso);
      await page.goto('/app/carrinho');
      await page.waitForTimeout(500);
      await expect(page.getByTestId('carrinho-item-caneca-testado-em-producao')).toHaveCount(0);
    });

    test('[SCN-031] Excluir produto pede confirmação antes de excluir', async ({ page }) => {
      let pediuConfirmacao = false;
      page.on('dialog', async (d) => {
        pediuConfirmacao = true;
        await d.dismiss();
      });
      await page.getByTestId('admin-btn-excluir-adesivo-encontrei-um-bug').click();
      await page.waitForTimeout(600);
      const modal = await page.locator('[role="dialog"], [data-testid*="confirm"]').count();
      await evidencia(page, 'apos-clicar-excluir');
      expect(pediuConfirmacao || modal > 0, 'algum pedido de confirmação').toBe(true);
      await expect(page.getByTestId('admin-item-adesivo-encontrei-um-bug')).toBeVisible();
    });

    test('[SCN-032] Painel resumo atualiza imediatamente após uma edição', async ({ page }) => {
      const antes = Number(await page.getByTestId('admin-resumo-sem-estoque').innerText());
      await page.getByTestId('admin-btn-alternar-estoque-mochila-qarena').click();
      await page.waitForTimeout(400);
      await expect(page.getByTestId('admin-resumo-sem-estoque')).toHaveText(String(antes + 1));
    });
  });
});
