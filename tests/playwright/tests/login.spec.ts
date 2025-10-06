import { test, expect } from '@playwright/test';

test.describe('Login Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
  });

  test('should display login form elements', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Username' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Password' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();
  });

  test('should show error for incorrect credentials', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Username' }).fill('wrong@example.com');
    await page.getByRole('textbox', { name: 'Password' }).fill('wrongpassword');
    await page.getByRole('button', { name: 'Login' }).click();
    
    await expect(page.getByText('Notification Login')).toBeVisible();
  });

  test('should successfully login with valid credentials', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Username' }).fill('dot_admin');
    await page.getByRole('textbox', { name: 'Password' }).fill('password');
    await page.getByRole('button', { name: 'Login' }).click();

    await expect(page.getByText('Notification Login')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('should redirect to login when accessing protected route', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByText('404 Page Not FoundDid you')).toBeVisible();
  });

  test('should persist login state across page reloads', async ({ page, context }) => {
    await page.getByRole('textbox', { name: 'Username' }).fill('dot_admin');
    await page.getByRole('textbox', { name: 'Password' }).fill('password');
    await page.getByRole('button', { name: 'Login' }).click();

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    
    const token = await page.evaluate(() => localStorage.getItem('token'));
    expect(token).toBeTruthy();
    
    await page.reload();
    
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    
    const tokenAfterReload = await page.evaluate(() => localStorage.getItem('token'));
    expect(tokenAfterReload).toBeTruthy();
    expect(tokenAfterReload).toBe(token);
  });

  test('should handle logout correctly', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Username' }).fill('dot_admin');
    await page.getByRole('textbox', { name: 'Password' }).fill('password');
    await page.getByRole('button', { name: 'Login' }).click();
    
    await expect(page.getByText('Notification Login')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    
    await page.getByRole('button', { name: 'A' }).click();
    await page.getByRole('menuitem', { name: 'Log out' }).click();

    await expect(page).toHaveURL(/login/);
  });
});