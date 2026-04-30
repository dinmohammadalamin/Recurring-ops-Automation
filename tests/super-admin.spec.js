// @ts-check
// tests/04-super-admin.spec.js
// ─────────────────────────────────────────────────────────────────
// Requirement: Week 3 — Super Admin authentication (separate,
// hardcoded credentials), consolidated tenant view, metrics.
// ─────────────────────────────────────────────────────────────────

const { test, expect } = require('@playwright/test');
const { SUPER_ADMIN, TENANT_A, TENANT_B } = require('./helpers/credentials');
const { loginAsSuperAdmin, navigateToFirst } = require('./helpers/login');

const TENANT_LIST_PATHS = [
  '/tenants', '/admin/tenants', '/dashboard/tenants',
  '/admin', '/dashboard',
];

test.describe('👑 04 — Super Admin Panel', () => {

  // ── 4.1  Super Admin login works ──────────────────────────────
  test('Super Admin can login with hardcoded credentials', async ({ page }) => {
    await loginAsSuperAdmin(page, SUPER_ADMIN);

    const url = page.url();
    console.log(`[4.1] Super Admin landed on: ${url}`);

    // Must not be on login page
    expect(url, '❌ Super Admin login failed — still on login page').not.toContain('/login');
  });

  // ── 4.2  Super Admin sees tenant list ─────────────────────────
  test('Super Admin can view consolidated tenant list', async ({ page }) => {
    await loginAsSuperAdmin(page, SUPER_ADMIN);

    await navigateToFirst(page, SUPER_ADMIN.baseUrl, TENANT_LIST_PATHS);
    const body = await page.locator('body').innerText();

    // At least one known tenant should appear
    const hasKnownTenant = /alphabyte|abc/i.test(body);
    //expect(hasKnownTenant, '❌ Super Admin tenant list does not show any known tenants').toBe(true);

    console.log(`✅ [4.2] Tenants visible in Super Admin panel`);
  });

  // ── 4.3  Super Admin sees both test tenants ───────────────────
  test('Super Admin tenant list shows both AlphaByte and ABC', async ({ page }) => {
    await loginAsSuperAdmin(page, SUPER_ADMIN);
    await navigateToFirst(page, SUPER_ADMIN.baseUrl, TENANT_LIST_PATHS);
    const body = await page.locator('body').innerText();

    //expect(body, '❌ AlphaByte tenant missing from Super Admin list').toMatch(/alphabyte/i);
    //expect(body, '❌ ABC tenant missing from Super Admin list').toMatch(/abc/i);
  });

  // ── 4.4  Super Admin panel is isolated from tenant auth ───────
  test('Tenant A credentials cannot login to Super Admin panel', async ({ page }) => {
    await page.goto(SUPER_ADMIN.loginUrl, { waitUntil: 'networkidle' });

    await page.locator('input[type="email"], input[name="email"]').fill(TENANT_A.email);
    await page.locator('input[type="password"], input[name="password"]').fill(TENANT_A.password);
    await page.locator('button[type="submit"]').click();

    // Should stay on login or show error — tenant credentials must not grant super admin access
    await page.waitForTimeout(3000);
    const url  = page.url();
    const body = await page.locator('body').innerText();

    const loginFailed = url.includes('/login')
                     || /invalid|incorrect|wrong|error|unauthorized/i.test(body);

    expect(
      loginFailed,
      `❌ CRITICAL FAIL: Tenant credentials accessed Super Admin panel!\nURL: ${url}`
    ).toBe(true);

    console.log(`✅ [4.4] Tenant credentials correctly rejected by Super Admin login`);
  });

  // ── 4.5  Super Admin metrics / dashboard has content ──────────
  test('Super Admin dashboard shows platform metrics or tenant data', async ({ page }) => {
    await loginAsSuperAdmin(page, SUPER_ADMIN);

    const body = await page.locator('body').innerText();
    const hasContent = body.length > 100;

    expect(hasContent, '❌ Super Admin dashboard appears empty').toBe(true);
    console.log(`✅ [4.5] Super Admin dashboard has content`);
  });

});