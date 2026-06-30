import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
  test('should login with demo credentials', async ({ page }) => {
    await page.goto('http://localhost:3000/login');

    // Wait for login page
    await expect(page.locator('h2')).toContainText('Login');

    // Fill credentials
    await page.fill('input[type="email"]', 'marina@rhub.local');
    await page.fill('input[type="password"]', 'demo123');

    // Submit
    await page.click('button[type="button"]:has-text("Sign In")');

    // Should redirect to home
    await page.waitForURL('http://localhost:3000/');
    await expect(page.locator('h1')).toContainText('RHub');
  });

  it('should show error on invalid credentials', async ({ page }) => {
    await page.goto('http://localhost:3000/login');

    await page.fill('input[type="email"]', 'invalid@example.com');
    await page.fill('input[type="password"]', 'wrong');
    await page.click('button[type="button"]:has-text("Sign In")');

    await expect(page.locator('.bg-red-50')).toBeVisible();
  });

  it('should logout', async ({ page }) => {
    // Login first
    await page.goto('http://localhost:3000/login');
    await page.fill('input[type="email"]', 'marina@rhub.local');
    await page.fill('input[type="password"]', 'demo123');
    await page.click('button[type="button"]:has-text("Sign In")');
    await page.waitForURL('http://localhost:3000/');

    // Click logout
    await page.click('button:has-text("Logout")');

    // Should redirect to login
    await page.waitForURL('http://localhost:3000/login');
  });

  it('should access team dashboard when authenticated', async ({ page }) => {
    await page.goto('http://localhost:3000/login');
    await page.fill('input[type="email"]', 'marina@rhub.local');
    await page.fill('input[type="password"]', 'demo123');
    await page.click('button[type="button"]:has-text("Sign In")');
    await page.waitForURL('http://localhost:3000/');

    // Click Team Dashboard
    await page.click('button:has-text("View Dashboard")');
    await expect(page.locator('h2')).toContainText('Team Dashboard');
  });

  it('should prevent access to protected pages when not authenticated', async ({ page }) => {
    // Clear storage to simulate logout
    await page.context().clearCookies();
    await page.evaluate(() => localStorage.clear());

    await page.goto('http://localhost:3000/');
    await page.waitForURL('http://localhost:3000/login');
  });
});
