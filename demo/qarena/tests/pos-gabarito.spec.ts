// Verificação PÓS-gabarito (NÃO cega). Depois de comparar a execução com o gabarito, estes testes aplicam
// as três melhorias genéricas adicionadas aos padrões do plugin aos cenários que deixaram passar bugs:
//  1. canais de entrada: digitar, COLAR e preencher programaticamente;
//  2. envio repetido: vários tempos e formas (cliques sem espera, Enter + clique);
//  3. oráculo visual: confirmar pela imagem renderizada, não só por uma propriedade do DOM.
// Não entram nas métricas da avaliação cega; servem para checar se as técnicas detectam a classe de problema.
import { test, expect } from '@playwright/test';
import { contas } from '../test-data/contas-publicas';
import { entrar, entrarNaAreaLogada, sair, adicionarAoCarrinho } from './support';

test('[POS-1] Quantidade: colar texto no campo (canal de entrada diferente de digitar)', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await entrarNaAreaLogada(page, contas.sucesso);
  await adicionarAoCarrinho(page, 'caneca-bug-hunter');
  await page.goto('/app/carrinho');
  const campo = page.getByTestId('carrinho-quantidade-caneca-bug-hunter');
  const resultados: Record<string, string> = {};
  await campo.fill('');
  await campo.pressSequentially('abc');
  resultados.digitado = await campo.inputValue();
  await campo.fill('');
  await campo.focus();
  // colar = texto inserido de uma vez, sem eventos de tecla (filtros em keydown/keypress não são acionados).
  // A área de transferência real fica vazia em navegador automatizado, por isso insertText.
  await page.keyboard.insertText('abc');
  resultados.colado = await campo.inputValue();
  await test.info().attach('valores', { body: JSON.stringify(resultados), contentType: 'application/json' });
  expect(resultados.colado, JSON.stringify(resultados)).not.toMatch(/[a-z]/i);
});

test('[POS-2] Finalizar: dois cliques sem espera, disparados no mesmo instante', async ({ page }) => {
  await entrarNaAreaLogada(page, contas.sucesso);
  await page.goto('/app/pedidos');
  const antes = await page.locator('[data-testid^="pedidos-item-"]').count();
  await adicionarAoCarrinho(page, 'adesivo-nao-reproduz');
  await page.goto('/app/checkout');
  // dois eventos de clique no mesmo tick, antes de qualquer re-renderização
  await page.getByTestId('checkout-btn-finalizar').evaluate((b) => {
    (b as HTMLButtonElement).click();
    (b as HTMLButtonElement).click();
  });
  await page.waitForTimeout(1200);
  await page.goto('/app/pedidos');
  await expect(page.locator('[data-testid^="pedidos-item-"]')).toHaveCount(antes + 1);
});

test('[POS-3] Imagem inválida: oráculo visual do card na vitrine', async ({ page }) => {
  await entrar(page, 'admin@qazero.com');
  await page.waitForTimeout(800);
  await page.goto('/admin');
  await page.getByTestId('admin-btn-editar-caneca-cafe-e-bugs').click();
  await page.getByTestId('admin-form-fonte-imagem').selectOption({ label: 'Informar URL' });
  await page.getByTestId('admin-form-imagem-url').fill('https://imagem-invalida.example.test/nao-existe.png');
  await page.getByTestId('admin-form-btn-salvar').click();
  await page.waitForTimeout(800);
  const salvo = (await page.getByTestId('admin-modal-produto').count()) === 0;
  // a vitrine do próprio admin (a edição só aparece para a conta que editou, outro defeito já registrado)
  await page.goto('/app/loja');
  const card = page.getByTestId('loja-card-caneca-cafe-e-bugs');
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);
  await card.screenshot({ path: test.info().outputPath('card.png') });
  await test.info().attach('card', { path: test.info().outputPath('card.png'), contentType: 'image/png' });
  const imgs = await card.locator('img').evaluateAll((els) => els.map((i) => ({ src: (i as HTMLImageElement).src, complete: (i as HTMLImageElement).complete, w: (i as HTMLImageElement).naturalWidth })));
  await test.info().attach('imagens', { body: JSON.stringify({ salvo, imgs }), contentType: 'application/json' });
  expect(salvo && imgs.some((i) => i.src.includes('imagem-invalida') && i.w === 0), JSON.stringify({ salvo, imgs })).toBe(false);
});
