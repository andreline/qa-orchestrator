import { test, expect } from '@playwright/test';

// The scenario id in the title is how `qa import playwright` links this test to the run.
test('[SCN-001] home page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/.+/);
});

// Known bug: assert the CORRECT behaviour and wrap it in test.fail() while the bug exists.
// test('[SCN-002] blocked user cannot log in', async ({ page }) => {
//   test.fail();
//   ...
// });
