import { expect, test } from '@playwright/test';

test('an unauthenticated visitor is redirected to the login page', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('a new user can register, see the dashboard and sign out', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Full name').fill('E2E Athlete');
  await page.getByLabel('Email').fill(`e2e-${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('Str0ngPassword');
  await page.getByLabel('Athlete').check();
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('heading', { name: /Welcome, E2E Athlete/ })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
});
