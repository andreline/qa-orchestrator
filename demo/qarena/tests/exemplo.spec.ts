// Exemplo pequeno do relatório de evidências (automatizado + documentado).
import { test, expect } from '@playwright/test';
import { contas } from '../test-data/contas-publicas';
import { entrar } from './support';

test('[SCN-001] Conta ativa com credenciais válidas acessa a área logada', async ({ page }) => {
  await entrar(page, contas.sucesso);
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByTestId('dashboard-numero-conta')).toHaveText(/^QA-\d{4}$/);
});

test('[SCN-002] Conta bloqueada é barrada no login', async ({ page }) => {
  await entrar(page, contas.bloqueado);
  await page.waitForLoadState('networkidle');
  await expect(page).toHaveURL(/\/login$/);
});
