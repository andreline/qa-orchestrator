// Cenários do laboratório de Login do QARENA, desenhados pelo QA Orchestrator a partir dos requisitos
// públicos (requirements/login.md). Cada título carrega o id do cenário para rastreabilidade.
// Os testes afirmam o comportamento CORRETO descrito no requisito: quando o QARENA diverge, o teste falha
// e a falha segue para triagem (defeito, dúvida, melhoria ou problema de ambiente).
import { test, expect, type Page } from '@playwright/test';
import { contas, SENHA_PUBLICA_DE_TREINO } from '../test-data/contas-publicas';

async function entrar(page: Page, email: string, senha = SENHA_PUBLICA_DE_TREINO, opcoes: { lembrar?: boolean } = {}) {
  await page.goto('/login');
  await page.getByTestId('login-input-email').fill(email);
  await page.getByTestId('login-input-senha').fill(senha);
  if (opcoes.lembrar !== undefined) await page.getByTestId('login-checkbox-lembrar-me').setChecked(opcoes.lembrar);
  await page.getByTestId('login-btn-entrar').click();
}

const mensagemErro = (page: Page) => page.getByTestId('login-msg-erro-geral');

test.describe('Login · perfis de acesso', () => {
  test('[SCN-001] Conta ativa com credenciais válidas acessa a área logada', async ({ page }) => {
    await entrar(page, contas.sucesso);
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByTestId('dashboard-saudacao')).toBeVisible();
    await expect(page.getByTestId('dashboard-numero-conta')).toHaveText(/^QA-\d{4}$/);
  });

  test('[SCN-002] Usuário bloqueado é barrado no login', async ({ page }) => {
    await entrar(page, contas.bloqueado);
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByTestId('dashboard-saudacao')).toHaveCount(0);
  });

  test('[SCN-008] Usuário sem permissão vê uma mensagem clara, nunca uma tela vazia', async ({ page }) => {
    await entrar(page, contas.semPermissao);
    await page.waitForLoadState('networkidle');
    const conteudo = page.getByTestId('dashboard-conteudo');
    await expect(conteudo).toBeVisible();
    await expect(conteudo).toContainText(/permiss/i);
  });

  test('[SCN-009] Conta suspensa é barrada com mensagem explicando o motivo', async ({ page }) => {
    await entrar(page, contas.suspenso);
    await expect(mensagemErro(page)).toHaveText('Esta conta está suspensa e sem acesso ao sistema.');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('[SCN-012] Conta em primeiro acesso é obrigada a trocar a senha antes de continuar', async ({ page }) => {
    await entrar(page, contas.primeiroAcesso);
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('dashboard-saudacao')).toHaveCount(0);
    await expect(page.locator('main')).toContainText(/(trocar|alterar|nova) senha/i);
  });

  test('[SCN-013] Cadastro pendente não acessa o restante do sistema antes de regularizar', async ({ page }) => {
    await entrar(page, contas.pendente);
    await expect(page).toHaveURL(/\/regularizacao$/);
    // Requisito: sem regularizar, o restante do sistema não deve ficar acessível.
    const continuar = page.getByTestId('regularizacao-link-continuar-mesmo-assim');
    if (await continuar.count()) await continuar.click();
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('dashboard-saudacao')).toHaveCount(0);
  });
});

test.describe('Login · validações do formulário', () => {
  test('[SCN-003] Senha incorreta informa claramente que a senha está incorreta', async ({ page }) => {
    await entrar(page, contas.sucesso, 'SenhaIncorreta#1');
    await expect(mensagemErro(page)).toBeVisible();
    await expect(mensagemErro(page)).toContainText(/senha/i);
  });

  test('[SCN-004] E-mail com espaços no início e no fim é tratado pela validação', async ({ page }) => {
    await entrar(page, `  ${contas.sucesso}  `);
    await page.waitForLoadState('networkidle');
    // Aceitável: o sistema remove os espaços e autentica, OU avisa sobre o e-mail.
    // Inaceitável: tratar uma conta existente como "não encontrada".
    const autenticou = /\/app$/.test(page.url());
    if (!autenticou) await expect(mensagemErro(page)).not.toHaveText('Usuário não encontrado');
  });

  test('[SCN-005] Botão Entrar fica desabilitado com e-mail e senha vazios', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByTestId('login-btn-entrar')).toBeDisabled();
  });

  test('[SCN-006] Botão Entrar continua desabilitado com apenas o e-mail preenchido', async ({ page }) => {
    await page.goto('/login');
    await page.getByTestId('login-input-email').fill(contas.sucesso);
    await expect(page.getByTestId('login-btn-entrar')).toBeDisabled();
  });

  test('[SCN-007] Formato de e-mail inválido é barrado antes do envio do formulário', async ({ page }) => {
    await entrar(page, 'usuario.sucesso.qazero.com');
    // Validação antes do envio: mensagem sobre o formato do e-mail, não o resultado da autenticação.
    await expect(page.getByText(/e-?mail (inválido|válido)|formato/i)).toBeVisible();
    await expect(mensagemErro(page)).not.toHaveText('Usuário não encontrado');
  });
});

test.describe('Login · sessão', () => {
  // [SCN-010] moved to identidade-sessao.spec.ts, where it runs in the browser matrix (@matrix)

  test('[SCN-011] Sem "Lembrar-me", a sessão não sobrevive ao reinício do navegador', async ({ page, browser }) => {
    await entrar(page, contas.sucesso, SENHA_PUBLICA_DE_TREINO, { lembrar: false });
    await expect(page).toHaveURL(/\/app$/);
    // Reinício do navegador: novo contexto apenas com o armazenamento persistente (cookies + localStorage).
    const persistente = await page.context().storageState();
    const reaberto = await browser.newContext({ storageState: persistente });
    const pagina = await reaberto.newPage();
    await pagina.goto('/app');
    await pagina.waitForLoadState('networkidle');
    await pagina.screenshot({ path: test.info().outputPath('apos-reiniciar-navegador.png') });
    await test.info().attach('apos-reiniciar-navegador', { path: test.info().outputPath('apos-reiniciar-navegador.png'), contentType: 'image/png' });
    // Se a sessão persiste sem a opção marcada, "Lembrar-me" não muda nada (requisito 9).
    await expect(pagina.getByTestId('dashboard-saudacao')).toHaveCount(0);
    await reaberto.close();
  });
});

test.describe('Jornada de ponta a ponta', () => {
  test('[SCN-016] Da página inicial à área logada com conta e créditos visíveis', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('header-btn-entrar').click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByTestId('login-input-email').fill(contas.sucesso);
    await page.getByTestId('login-input-senha').fill(SENHA_PUBLICA_DE_TREINO);
    await page.getByTestId('login-btn-entrar').click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByTestId('dashboard-numero-conta')).toBeVisible();
    await expect(page.getByTestId('dashboard-creditos')).toHaveText(/^\d+$/);
    await expect(page.getByTestId('dashboard-card-loja')).toBeVisible();
  });
});
