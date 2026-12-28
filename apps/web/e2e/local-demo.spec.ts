import { expect, test } from '@playwright/test';
import process from 'node:process';

test('local demo signs in, seeds tasks and saves a new quest', async ({ page }) => {
  test.skip(process.env.VITE_USE_EMULATORS !== 'true', 'Requires the local Firebase emulators');
  const cloudRequests: string[] = [];
  await page.route(
    /https:\/\/(firestore\.googleapis\.com|identitytoolkit\.googleapis\.com|securetoken\.googleapis\.com)/,
    async (route) => {
      cloudRequests.push(route.request().url());
      await route.abort();
    }
  );
  await page.goto('/login');
  await page.getByRole('button', { name: 'Open local demo' }).click();
  await expect(page).toHaveURL(/\/app\/quests/, { timeout: 30000 });
  await expect(page.getByText('Plan the next project milestone')).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: 'New Quest' }).click();
  await page.getByLabel('Quest Title').fill('Verify local demo persistence');
  await page.getByRole('button', { name: 'Create Quest' }).click();
  await expect(page.getByRole('button', { name: 'Create Quest' })).toBeHidden();
  await expect(page.getByText('Verify local demo persistence')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Verify local demo persistence')).toBeVisible({ timeout: 30000 });
  expect(cloudRequests).toEqual([]);
});

test('demo stays local during an auth outage and can retry after reconnecting', async ({
  page,
}) => {
  test.skip(process.env.VITE_USE_EMULATORS !== 'true', 'Requires the local Firebase emulators');
  const cloudRequests: string[] = [];
  await page.route(
    /https:\/\/(firestore\.googleapis\.com|identitytoolkit\.googleapis\.com|securetoken\.googleapis\.com)/,
    async (route) => {
      cloudRequests.push(route.request().url());
      await route.abort();
    }
  );
  const authEndpoint = /http:\/\/localhost:9099\//;
  await page.route(authEndpoint, (route) => route.abort());
  await page.goto('/login');
  await page.getByRole('button', { name: 'Open local demo' }).click();
  await expect(page.getByText(/Could not start the local demo/)).toBeVisible({ timeout: 30000 });
  expect(page.url()).toContain('/login');
  await page.unroute(authEndpoint);
  await page.getByRole('button', { name: 'Open local demo' }).click();
  await expect(page).toHaveURL(/\/app\/quests/, { timeout: 30000 });
  await expect(page.getByText('Plan the next project milestone')).toBeVisible({ timeout: 30000 });
  expect(cloudRequests).toEqual([]);
});
