// Rodada 2 do Login: cenários criados pelas melhorias genéricas do plugin
// (matriz para requisitos de ausência, verificações OWASP de identidade) e os cenários que a rodada 1
// deixou planejados (SCN-014, SCN-015). Títulos com [SCN-xxx] para rastreabilidade.
import { test, expect } from '@playwright/test';
import { contas } from '../test-data/contas-publicas';
import { entrar, entrarNaAreaLogada, sair, cpfValido, adicionarAoCarrinho } from './support';

const ROTAS_PROTEGIDAS = ['/app', '/app/perfil', '/app/loja', '/app/carrinho', '/app/checkout', '/app/pedidos', '/app/caixa-de-entrada', '/admin'];
const mensagem = (page) => page.getByTestId('login-msg-erro-geral');

test.describe('Identidade · enumeração de contas e normalização (OWASP WSTG-IDNT-04)', () => {
  test('[SCN-017] Falha de login responde igual para conta existente e inexistente', async ({ page }) => {
    await entrar(page, contas.sucesso, 'SenhaErrada#1');
    const existente = await mensagem(page).innerText();
    await page.screenshot({ path: test.info().outputPath('conta-existente.png') });
    await test.info().attach('conta-existente', { path: test.info().outputPath('conta-existente.png'), contentType: 'image/png' });
    await entrar(page, 'conta.que.nao.existe@qazero.com', 'SenhaErrada#1');
    const inexistente = await mensagem(page).innerText();
    expect(existente).toBe(inexistente);
  });

  test('[SCN-018] Recuperação de senha responde igual para e-mail existente e inexistente', async ({ page }) => {
    const resposta = async (email: string, nome: string) => {
      await page.goto('/esqueci-senha');
      await page.getByTestId('esqueci-senha-input-email').fill(email);
      await page.getByTestId('esqueci-senha-btn-enviar').click();
      await page.waitForTimeout(1500);
      const texto = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
      await page.screenshot({ path: test.info().outputPath(`${nome}.png`) });
      await test.info().attach(nome, { path: test.info().outputPath(`${nome}.png`), contentType: 'image/png' });
      return texto;
    };
    const existente = await resposta(contas.sucesso, 'recuperacao-conta-existente');
    const inexistente = await resposta('conta.que.nao.existe@qazero.com', 'recuperacao-conta-inexistente');
    expect(inexistente).toBe(existente);
  });

  test('[SCN-019] Cadastro com e-mail já existente avisa o usuário', async ({ page }) => {
    await page.goto('/cadastro');
    await page.getByTestId('cadastro-input-nome').fill('Pessoa Fictícia');
    await page.getByTestId('cadastro-input-email').fill(contas.sucesso);
    await page.getByTestId('cadastro-input-cpf').fill(cpfValido());
    await page.getByTestId('cadastro-input-telefone').fill('81987654321');
    await page.getByTestId('cadastro-input-senha').fill('QA@123456');
    await page.getByTestId('cadastro-input-confirmar-senha').fill('QA@123456');
    await page.getByTestId('cadastro-checkbox-termos').check();
    await page.getByTestId('cadastro-btn-cadastrar').click();
    await expect(page.getByTestId('modal-cadastro-sucesso')).toHaveCount(0);
    await expect(page.locator('main')).toContainText(/j[áa] (est[áa] )?cadastrad|em uso|j[áa] existe/i);
  });

  test('[SCN-020] Login aceita o e-mail com letras maiúsculas', async ({ page }) => {
    await entrar(page, contas.sucesso.toUpperCase());
    await expect(page).toHaveURL(/\/app$/);
  });
});

test.describe('Sessão · matriz de logout (requisito de ausência)', () => {
  test('[SCN-010] Depois de sair, voltar no navegador não mostra tela autenticada', { tag: '@matrix' }, async ({ page }) => {
    await entrarNaAreaLogada(page, contas.sucesso);
    await sair(page);
    await page.goBack();
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('app-sidebar-btn-sair')).toHaveCount(0);
    await expect(page).not.toHaveURL(/\/app$/);
  });

  test('[SCN-021] Após navegar por várias páginas e sair, voltar três vezes não mostra área autenticada', { tag: '@matrix' }, async ({ page }) => {
    await entrarNaAreaLogada(page, contas.sucesso);
    for (const link of ['perfil', 'loja', 'meus-pedidos']) {
      await page.getByTestId(`app-sidebar-link-${link}`).click();
      await page.waitForTimeout(300);
    }
    await sair(page);
    for (let i = 0; i < 3; i++) {
      await page.goBack().catch(() => {});
      await page.waitForTimeout(200);
      await expect(page.getByTestId('app-sidebar-btn-sair'), `voltar #${i + 1}`).toHaveCount(0);
    }
  });

  test('[SCN-022] Após sair, acesso direto às rotas protegidas não mostra área autenticada', { tag: '@matrix' }, async ({ page }) => {
    await entrarNaAreaLogada(page, contas.sucesso);
    await sair(page);
    const expostas: string[] = [];
    for (const rota of ROTAS_PROTEGIDAS) {
      await page.goto(rota);
      await page.waitForTimeout(600);
      if (await page.getByTestId('app-sidebar-btn-sair').count()) expostas.push(rota);
    }
    expect(expostas, 'rotas que mostraram área autenticada após o logout').toEqual([]);
  });

  test('[SCN-023] Captura imediata ao voltar após o logout não exibe conteúdo protegido', { tag: '@matrix' }, async ({ page }) => {
    await entrarNaAreaLogada(page, contas.sucesso);
    await page.getByTestId('app-sidebar-link-perfil').click();
    await sair(page);
    await page.goBack({ waitUntil: 'commit' });
    // sem esperar a página estabilizar: um render transitório também seria uma exposição
    await page.screenshot({ path: test.info().outputPath('imediato.png') });
    await test.info().attach('imediatamente-apos-voltar', { path: test.info().outputPath('imediato.png'), contentType: 'image/png' });
    expect(await page.getByTestId('app-sidebar-nome').count()).toBe(0);
  });
});

test.describe('Cadastro pendente (cenários que ficaram planejados na rodada 1)', () => {
  test('[SCN-014] Após regularizar o cadastro, o status pendente não volta no próximo login', async ({ page }) => {
    await entrar(page, contas.pendente);
    await expect(page).toHaveURL(/\/regularizacao$/);
    await page.getByTestId('regularizacao-input-cpf').fill(cpfValido());
    await page.getByTestId('regularizacao-input-telefone').fill('81987654321');
    await page.getByTestId('regularizacao-input-endereco').fill('Rua Fictícia, 100, Recife - PE');
    await page.getByTestId('regularizacao-btn-regularizar').click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: test.info().outputPath('apos-regularizar.png') });
    await test.info().attach('apos-regularizar', { path: test.info().outputPath('apos-regularizar.png'), contentType: 'image/png' });
    if (await page.getByTestId('app-sidebar-btn-sair').count()) await sair(page);
    else await page.goto('/');
    await entrar(page, contas.pendente);
    await page.waitForLoadState('networkidle');
    await expect(page).not.toHaveURL(/\/regularizacao$/);
  });

  test('[SCN-015] Cadastro pendente não finaliza compra acessando o checkout pela URL', async ({ page }) => {
    await entrar(page, contas.pendente);
    await expect(page).toHaveURL(/\/regularizacao$/);
    // sem clicar em "Continuar mesmo assim": só rotas digitadas
    await page.goto('/app/loja');
    const botao = page.getByTestId('loja-btn-adicionar-adesivo-nao-reproduz');
    if (await botao.count()) await adicionarAoCarrinho(page, 'adesivo-nao-reproduz');
    await page.goto('/app/checkout');
    const finalizar = page.getByTestId('checkout-btn-finalizar');
    if (await finalizar.count()) await finalizar.click();
    await page.waitForTimeout(1000);
    await expect(page.getByTestId('checkout-sucesso')).toHaveCount(0);
  });
});
