// @ts-check
// tests/03-rbac.spec.js
// ─────────────────────────────────────────────────────────────────
// Requirement: Week 2 — RBAC and Tenant Admin default roles.
//              Week 3 — Role permission validation on all routes.
// ─────────────────────────────────────────────────────────────────

const { test, expect } = require('@playwright/test');
const { TENANT_A, TENANT_B } = require('./helpers/credentials');
const { loginAsTenant, navigateToFirst } = require('./helpers/login');

// Pages that only admins should access
const ADMIN_ONLY_PATHS = [
  '/users', '/members', '/team',
  '/settings', '/settings/roles',
  '/invite', '/users/invite',
];

test.describe('🛡️ 03 — Role-Based Access Control (RBAC)', () => {

  // ── 3.1  Tenant Admin can access user management ──────────────
  test('Tenant A admin can access user management page', async ({ page }) => {
    await loginAsTenant(page, TENANT_A);

    const url = await navigateToFirst(page, TENANT_A.baseUrl, ADMIN_ONLY_PATHS);
    const body = await page.locator('body').innerText();

    // Should show user-related content, not a permission error
    expect(
      body,
      '❌ Admin cannot access user management page'
    ).not.toMatch(/forbidden|403|not authorized|permission denied/i);

    console.log(`✅ [3.1] Admin accessed user management at: ${url}`);
  });

  // ── 3.2  Settings page accessible to tenant admin ─────────────
  test('Tenant A admin can access settings', async ({ page }) => {
    await loginAsTenant(page, TENANT_A);
    await navigateToFirst(page, TENANT_A.baseUrl, ['/settings', '/profile', '/account']);

    const url  = page.url();
    const body = await page.locator('body').innerText();

    expect(body, '❌ Settings page shows error').not.toMatch(/404|500|not found/i);
    console.log(`✅ [3.2] Settings accessible at: ${url}`);
  });

  // ── 3.3  Tenant A admin cannot access Tenant B settings ───────
  test('Tenant A admin cannot access Tenant B settings', async ({ browser }) => {
    const ctxA = await browser.newContext();
    const pageA = await ctxA.newPage();
    await loginAsTenant(pageA, TENANT_A);

    await pageA.goto(`${TENANT_B.baseUrl}/settings`, { waitUntil: 'networkidle' });

    const url     = pageA.url();
    const body    = await pageA.locator('body').innerText();
    const blocked = url.includes('/login')
                 || /forbidden|403|401|unauthorized/i.test(body);

    expect(
      blocked,
      `❌ FAIL: Tenant A admin accessed Tenant B settings!\nURL: ${url}`
    ).toBe(true);

    await ctxA.close();
  });

  // ── 3.4  Role names visible on admin dashboard ────────────────
  test('Role labels (Admin / Member etc.) visible in user interface', async ({ page }) => {
    await loginAsTenant(page, TENANT_A);
    await navigateToFirst(page, TENANT_A.baseUrl, ADMIN_ONLY_PATHS);

    const body = await page.locator('body').innerText();
    const hasRoleLabels = /admin|owner|member|role|permission/i.test(body);

    expect(hasRoleLabels, '❌ No role/permission labels found on user management page').toBe(true);
    console.log(`✅ [3.4] Role labels detected`);
  });

});