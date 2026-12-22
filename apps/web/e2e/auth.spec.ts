import { expect, test } from '@playwright/test';

test('an unauthenticated visitor is redirected to the login page', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('a new athlete registers, onboards, lands on the calendar and signs out', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Full name').fill('E2E Athlete');
  await page.getByLabel('Email').fill(`e2e-${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('Str0ngPassword');
  await page.getByLabel('Athlete').check();
  await page.getByRole('button', { name: 'Create account' }).click();

  // First sign-in routes an athlete through onboarding.
  await expect(page.getByRole('heading', { name: /set up your training/i })).toBeVisible();
  await page.getByRole('radio', { name: 'Intermediate' }).check();
  await page.getByRole('radio', { name: 'Running' }).check();
  await page.getByRole('button', { name: 'Continue' }).click();

  // The calendar is the home screen.
  await expect(page.getByRole('heading', { name: 'Training week' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
});
