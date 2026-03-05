import { expect, test } from '@playwright/test';

test('renders login page with Google sign-in CTA', async ({ page }) => {
  await page.goto('/login');

  await expect(page.getByRole('heading', { name: /solo console/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /sign in with google/i })).toBeVisible();
});

test('redirects protected app route to login when unauthenticated', async ({ page }) => {
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login$/);
});
