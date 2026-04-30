// @ts-check
// tests/01-tenant-signup.spec.js
// ─────────────────────────────────────────────────────────────────
// Requirement: Week 2 — Platform signup, dynamic subdomain
// assignment, tenant onboarding wizard, RBAC default roles.
// ─────────────────────────────────────────────────────────────────

const { test, expect } = require('@playwright/test');
const { SUPER_ADMIN, TENANT_A, TENANT_B } = require('./helpers/credentials');
const { loginAsTenant } = require('./helpers/login');

test.describe('📋 01 — Tenant Signup & Subdomain Assignment', () => {

  // ── 1.1  Signup page loads ────────────────────────────────────
  test('Signup page is accessible at /register or /signup', async ({ page }) => {
    let found = false;
    for (const path of ['/register', '/signup']) {
      await page.goto(`${SUPER_ADMIN.baseUrl}${path}`, { waitUntil: 'networkidle' });
      if (!page.url().includes('/login') && !page.url().includes('404')) {
        found = true;
        break;
      }
    }
    expect(found, '❌ No signup/register page found').toBe(true);

    // Basic form fields must exist
    await expect(page.locator('input[type="email"], input[name="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"], input[name="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();

    console.log(`✅ Signup page found at: ${page.url()}`);
  });

  // ── 1.2  Existing Tenant A can login & lands on its subdomain ─
  test('Tenant A login redirects to alphabyte subdomain', async ({ page }) => {
    await loginAsTenant(page, TENANT_A);

    const url = page.url();
    console.log(`[1.2] Tenant A landed on: ${url}`);

    expect(url, '❌ Tenant A not on its own subdomain after login')
      .toContain('alphabyte.recurringops.net');
  });

  // ── 1.3  Existing Tenant B can login & lands on its subdomain ─
  test('Tenant B login redirects to abc subdomain', async ({ page }) => {
    await loginAsTenant(page, TENANT_B);

    const url = page.url();
    console.log(`[1.3] Tenant B landed on: ${url}`);

    expect(url, '❌ Tenant B not on its own subdomain after login')
      .toContain('abc.recurringops.net');
  });

  // ── 1.4  Dashboard accessible after login ─────────────────────
  test('Tenant A dashboard loads after login', async ({ page }) => {
    await loginAsTenant(page, TENANT_A);

    // Dashboard should show some content — not an error or blank page
    const body = await page.locator('body').innerText();
    expect(body.length, '❌ Dashboard body is empty').toBeGreaterThan(50);

    // Should NOT show 404 / 500 errors
    expect(body, '❌ Dashboard shows error page').not.toMatch(/404|page not found|500|server error/i);
    console.log(`✅ Tenant A dashboard loaded successfully`);
  });

  // ── 1.5  Unauthenticated access redirects to login ────────────
  test('Unauthenticated access to tenant dashboard redirects to login', async ({ page }) => {
    await page.goto(`${TENANT_A.baseUrl}/dashboard`, { waitUntil: 'networkidle' });
    const url = page.url();
    console.log(`[1.5] Unauthenticated redirected to: ${url}`);
    expect(url, '❌ Dashboard accessible without login').toContain('/login');
  });

});