// Shared helpers for the QARENA demo specs. Fictitious data only.
import { expect, type Page } from '@playwright/test';
import { SENHA_PUBLICA_DE_TREINO } from '../test-data/contas-publicas';

export async function entrar(page: Page, email: string, senha = SENHA_PUBLICA_DE_TREINO) {
  await page.goto('/login');
  await page.getByTestId('login-input-email').fill(email);
  await page.getByTestId('login-input-senha').fill(senha);
  await page.getByTestId('login-btn-entrar').click();
}

export async function entrarNaAreaLogada(page: Page, email: string) {
  await entrar(page, email);
  await expect(page).toHaveURL(/\/app$/);
}

export async function sair(page: Page) {
  await page.getByTestId('app-sidebar-btn-sair').click();
  await expect(page.getByTestId('app-sidebar-btn-sair')).toHaveCount(0);
}

/** "R$ 1.299,00", "-R$ 2,00", "R$39,90" → number */
export function dinheiro(texto: string): number {
  const negativo = /-\s*R\$|R\$\s*-/.test(texto);
  const n = Number(texto.replace(/[^\d,]/g, '').replace(',', '.'));
  return negativo ? -n : n;
}

/** CPF fictício com dígitos verificadores válidos (algoritmo público do mod 11). */
export function cpfValido(): string {
  const base = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  if (new Set(base).size === 1) base[0] = (base[0] + 1) % 10;
  const dv = (nums: number[]) => {
    const soma = nums.reduce((s, d, i) => s + d * (nums.length + 1 - i), 0);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dv(base);
  const d2 = dv([...base, d1]);
  const c = [...base, d1, d2].join('');
  return `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6, 9)}-${c.slice(9)}`;
}

/** Mesmo CPF com o último dígito verificador trocado: checksum inválido. */
export function cpfComDigitoInvalido(): string {
  const cpf = cpfValido();
  const ultimo = Number(cpf.at(-1));
  return cpf.slice(0, -1) + String((ultimo + 1) % 10);
}

export function emailUnico(prefixo = 'qa.orch'): string {
  return `${prefixo}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.test`;
}

export async function adicionarAoCarrinho(page: Page, slug: string) {
  if (!/\/app\/loja$/.test(page.url())) await page.goto('/app/loja');
  await page.getByTestId(`loja-btn-adicionar-${slug}`).click();
}
