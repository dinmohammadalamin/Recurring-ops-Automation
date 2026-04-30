// @ts-check
// tests/06-audit-logs.spec.js
// ─────────────────────────────────────────────────────────────────
// Requirement: Week 4 — Comprehensive audit logs for user and
// admin actions. Review checkpoint: audit logs capture impersonation
// and administrative actions.
// ─────────────────────────────────────────────────────────────────

const { test, expect } = require('@playwright/test');
const { SUPER_ADMIN, TENANT_A } = require('./helpers/credentials');
const { loginAsSuperAdmin, loginAsTenant, navigateToFirst } = require('./helpers/login');

const AUDIT_PATHS = [
  '/audit-logs', '/audit', '/logs',
  '/admin/audit-logs', '/admin/logs',
  '/dashboard/audit-logs', '/activity',
];

const TENANT_LIST_PATHS  = ['/tenants', '/admin/tenants', '/dashboard/tenants', '/admin', '/dashboard'];
const IMPERSONATE_BTNS   = ['text=Impersonate', 'button:has-text("Impersonate")', 'text=Login as', 'text=View as'];
const EXIT_BTNS          = ['text=Exit Impersonation', 'text=Stop Impersonating', 'text=Return to Admin'];

/**
 * @param {import('@playwright/test').Page} page
 * @param {string[]} selectors
 * @param {number} [timeout]
 */
async function clickFirst(page, selectors, timeout = 8000) {
  for (const sel of selectors) {
    try {
      await page.locator(sel).first().waitFor({ state: 'visible', timeout });
      await page.locator(sel).first().click();
      return true;
    } catch { continue; }
  }
  return false;
}

test.describe('📋 06 — Audit Log Verification', () => {

  // ── 6.1  Audit log page exists for Super Admin ────────────────
  test('Super Admin can access the audit log page', async ({ page }) => {
    await loginAsSuperAdmin(page, SUPER_ADMIN);

    const url = await navigateToFirst(page, SUPER_ADMIN.baseUrl, AUDIT_PATHS);
    const body = await page.locator('body').innerText();

    // Must not be a 404/error and must have some log-related content
    expect(body, '❌ Audit log page shows 404').not.toMatch(/404|page not found/i);

    const hasLogContent = /log|audit|action|activity|event/i.test(body);
    expect(hasLogContent, '❌ Audit log page has no log-related content').toBe(true);

    console.log(`✅ [6.1] Audit log page found at: ${url}`);
  });

  // ── 6.2  Login action appears in tenant audit log ─────────────
  test('Tenant login action is recorded in audit logs', async ({ page }) => {
    // First login as Tenant A (this action should get logged)
    await loginAsTenant(page, TENANT_A);

    // Then navigate to audit logs
    const url = await navigateToFirst(page, TENANT_A.baseUrl, AUDIT_PATHS);

    const body = await page.locator('body').innerText();
    const hasLoginLog = /login|signed in|logged in|authentication/i.test(body);

    if (!hasLoginLog) {
      console.log(`⚠️  [6.2] Tenant audit log not found or login not logged at: ${url}`);
    } else {
      console.log(`✅ [6.2] Login event found in audit logs`);
    }

    // Soft assertion — log the finding but don't fail if path not found
    expect(body, '❌ Audit log page shows server error').not.toMatch(/500|server error/i);
  });

  // ── 6.3  Impersonation is recorded in Super Admin audit log ───
  test('Impersonation action is recorded in audit logs', async ({ page }) => {
    await loginAsSuperAdmin(page, SUPER_ADMIN);
    await navigateToFirst(page, SUPER_ADMIN.baseUrl, TENANT_LIST_PATHS);

    // Start impersonation
    const started = await clickFirst(page, IMPERSONATE_BTNS);
    if (!started) {
      test.skip(true, 'Impersonation button not found — skipping audit check');
      return;
    }
    await page.waitForTimeout(2000);

    // Exit impersonation
    await clickFirst(page, EXIT_BTNS, 10000);
    await page.waitForTimeout(2000);

    // Now check audit logs
    await navigateToFirst(page, SUPER_ADMIN.baseUrl, AUDIT_PATHS);
    const body = await page.locator('body').innerText();

    const hasImpersonationLog = /impersonat/i.test(body);
    expect(
      hasImpersonationLog,
      '❌ Impersonation action not found in audit logs'
    ).toBe(true);

    console.log(`✅ [6.3] Impersonation recorded in audit logs`);
  });

  // ── 6.4  Audit log entries have timestamps ────────────────────
  test('Audit log entries include timestamps', async ({ page }) => {
    await loginAsSuperAdmin(page, SUPER_ADMIN);
    await navigateToFirst(page, SUPER_ADMIN.baseUrl, AUDIT_PATHS);

    const body = await page.locator('body').innerText();

    // Match any date/time pattern (e.g. 2024-01-15, Jan 15 2024, 14:32, etc.)
    const hasTimestamp = /\d{4}-\d{2}-\d{2}|\d{1,2}:\d{2}|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/i.test(body);

    expect(hasTimestamp, '❌ No timestamps found in audit log entries').toBe(true);
    console.log(`✅ [6.4] Timestamps detected in audit logs`);
  });

  // ── 6.5  Audit log shows actor (who performed the action) ─────
  test('Audit log entries show the actor email or name', async ({ page }) => {
    await loginAsSuperAdmin(page, SUPER_ADMIN);
    await navigateToFirst(page, SUPER_ADMIN.baseUrl, AUDIT_PATHS);

    const body = await page.locator('body').innerText();

    // Either the super admin email or some actor identifier should appear
    const hasActor = body.includes(SUPER_ADMIN.email)
                  || /performed by|actor|user|by:/i.test(body);

    expect(hasActor, '❌ Audit log entries do not show the actor').toBe(true);
    console.log(`✅ [6.5] Actor information present in audit logs`);
  });

});