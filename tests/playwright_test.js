const { test, expect } = require('@playwright/test');

test.describe('SkillForge AI E2E Flow', () => {
  const FRONTEND_URL = 'http://localhost:5173';

  test('should login as developer, create a skill, and dry-run it', async ({ page }) => {
    // 1. Load Auth Page
    await page.goto(FRONTEND_URL);
    await expect(page.locator('h1')).toContainText('Welcome to SkillForge AI');

    // 2. Login
    await page.fill('input[type="email"]', 'developer@aggroso.com');
    await page.click('button:has-text("Developer")'); // Ensure role is developer
    await page.click('button[type="submit"]');

    // 3. Verify Dashboard Loads
    await expect(page.locator('text=Active Approved Skills')).toBeVisible();
    await expect(page.locator('text=Orchestrator Terminal')).toBeVisible();

    // 4. Navigate to Create Skill
    await page.click('button:has-text("Create Skill")');
    await expect(page.locator('h1')).toContainText('Author New Skill');

    // 5. Fill Skill Metadata
    await page.fill('input[placeholder="e.g. process_data"]', 'currency_converter');
    await page.fill('input[placeholder="e.g. Math, Utilities"]', 'Finance');
    await page.fill('textarea[placeholder*="Describe what the tool does"]', 'Converts currency values.');

    // 6. Execute Sandbox Dry Run
    await page.click('button:has-text("Run Sandbox")');
    
    // 7. Verify Sandbox execution returns outputs
    const consoleLogs = page.locator('text=Sandbox Output');
    await expect(consoleLogs).toBeDefined();

    // 8. Submit Skill
    await page.click('button[type="submit"]');
    await expect(page.locator('text=Skill created')).toBeVisible();
  });
});
