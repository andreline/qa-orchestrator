# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: exemplo.spec.ts >> [SCN-002] Conta bloqueada é barrada no login
- Location: tests\exemplo.spec.ts:12:5

# Error details

```
Error: expect(page).toHaveURL(expected) failed

Expected pattern: /\/login$/
Received string:  "https://qarenaqa.vercel.app/app"
Timeout: 5000ms

Call log:
  - Expect "toHaveURL" with timeout 5000ms
    14 × locator resolved to <html lang="pt-BR">…</html>
       - unexpected value "https://qarenaqa.vercel.app/app"

```

```yaml
- complementary:
  - link "Q QARENA":
    - /url: /app
  - paragraph: Usuário Bloqueado
  - paragraph: QA-0002
  - paragraph: Créditos QA
  - paragraph: "500"
  - link "Estagiário de Testes 0 de 20 missões":
    - /url: /progresso
    - img
    - paragraph: Estagiário de Testes
    - paragraph: 0 de 20 missões
  - navigation "Atalhos da área logada":
    - link "Loja":
      - /url: /app/loja
    - link "Carrinho":
      - /url: /app/carrinho
    - link "Perfil":
      - /url: /app/perfil
    - link "Meus Pedidos":
      - /url: /app/pedidos
    - link "Caixa de Entrada":
      - /url: /caixa-de-entrada
  - button "Ativar modo claro": Modo claro
  - button "Sair"
- main:
  - heading "Olá, Usuário" [level=1]
  - paragraph: Bem-vindo de volta ao seu ambiente de treino.
  - paragraph: Número da conta
  - paragraph: QA-0002
  - paragraph: Créditos QA
  - paragraph: "500"
  - paragraph:
    - text: Antes de começar a testar, dê uma olhada na página de
    - link "Requisitos":
      - /url: /requisitos
    - text: . É lá que você encontra o comportamento esperado de cada tela.
  - link "Disponível Loja":
    - /url: /app/loja
  - link "Disponível Carrinho":
    - /url: /app/carrinho
  - link "Disponível Perfil":
    - /url: /app/perfil
  - link "Disponível Meus Pedidos":
    - /url: /app/pedidos
- contentinfo:
  - button "QARENA": Q QARENA
  - paragraph:
    - text: Projeto educacional criado por
    - link "Andreline Lira":
      - /url: /sobre
    - text: para ajudar novos QAs a praticarem testes na prática.
  - paragraph: O QARENA faz parte do ecossistema QA do Zero, criado para formar novos profissionais de qualidade de software.
  - paragraph: Ambiente fictício. Todos os dados, produtos e pedidos são simulados para fins de estudo. Nunca use dados reais aqui.
```

# Test source

```ts
  1  | // Exemplo pequeno do relatório de evidências (automatizado + documentado).
  2  | import { test, expect } from '@playwright/test';
  3  | import { contas } from '../test-data/contas-publicas';
  4  | import { entrar } from './support';
  5  | 
  6  | test('[SCN-001] Conta ativa com credenciais válidas acessa a área logada', async ({ page }) => {
  7  |   await entrar(page, contas.sucesso);
  8  |   await expect(page).toHaveURL(/\/app$/);
  9  |   await expect(page.getByTestId('dashboard-numero-conta')).toHaveText(/^QA-\d{4}$/);
  10 | });
  11 | 
  12 | test('[SCN-002] Conta bloqueada é barrada no login', async ({ page }) => {
  13 |   await entrar(page, contas.bloqueado);
  14 |   await page.waitForLoadState('networkidle');
> 15 |   await expect(page).toHaveURL(/\/login$/);
     |                      ^ Error: expect(page).toHaveURL(expected) failed
  16 | });
  17 | 
```