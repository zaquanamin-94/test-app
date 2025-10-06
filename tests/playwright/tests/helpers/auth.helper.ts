import { Page } from '@playwright/test';

export async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(/dashboard/);
}

export async function logout(page: Page) {
  await page.getByRole('button', { name: /logout/i }).click();
  await page.waitForURL(/login/);
}

export async function setupAuthState(page: Page) {
  await login(page, 'test@example.com', 'testpassword123');
  await page.context().storageState({ path: 'tests/auth-state.json' });
}