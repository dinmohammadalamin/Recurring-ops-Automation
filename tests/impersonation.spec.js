// @ts-check
// tests/05-impersonation.spec.js
// ─────────────────────────────────────────────────────────────────
// Requirement: Week 3 — Super Admin impersonation context switching.
//              Week 4 — Visual indicators during active impersonation.
//              Security audit on impersonation capabilities.
// ─────────────────────────────────────────────────────────────────

const { test, expect } = require('@playwright/test');
const { SUPER_ADMIN, TENANT_A } = require('./helpers/credentials');
const { loginAsSuperAdmin, navigateToFirst } = require('./helpers/login');

const TENANT_LIST_PATHS = ['/tenants', '/admin/tenants', '/dashboard/tenants', '/admin', '/dashboard'];

// Visual indicator selectors to try (different UI implementations)
const IMPERSONATION_INDICATORS = [
  '[data-impersonating]',
  '.impersonation-banner',
  '.impersonation-indicator',
  '.impersonate-bar',
  'text=Impersonating',
  'text=Viewing as',
  'text=Exit Impersonation',
  'text=Stop Impersonating',
  'text=Leave Impersonation',
  '[class*="impersonat"]',
];

// Buttons that start impersonation
const IMPERSONATE_BTNS = [
  'text=Impersonate',
  'button:has-text("Impersonate")',
  'a:has-text("Impersonate")',
  '[data-action="impersonate"]',
  'text=Login as',
  'text=View as',
];

// Buttons that exit impersonation
const EXIT_BTNS = [
  'text=Exit Impersonation',
  'text=Stop Impersonating',
  'text=Leave Impersonation',
  'text=Return to Admin',
  'text=End Session',
  '[data-action="exit-impersonation"]',
];

async function findAndClick(page, selectors, timeout = 8000) {
  for (const sel of selectors) {
    try {
      const el = page.locator(sel).first();
      await el.waitFor({ state: 'visible', timeout });
      await el.click();
      return true;
    } catch {
      continue;
    }
  }
  return false;
}

async function findIndicator(page, selectors, timeout = 8000) {
  for (const sel of selectors) {
    try {
      const el = page.locator(sel).first();
      await el.waitFor({ state: 'visible', timeout });
      return true;
    } catch {
      continue;
    }
  }
  return false;
}

test.describe('🎭 05 — Super Admin Impersonation', () => {

  // ── 5.1  Impersonate button visible in tenant list ────────────
  test('Impersonate button is visible for each tenant in Super Admin panel', async ({ page }) => {
    await loginAsSuperAdmin(page, SUPER_ADMIN);
    await navigateToFirst(page, SUPER_ADMIN.baseUrl, TENANT_LIST_PATHS);

    const body = await page.locator('body').innerText();
    const hasImpersonateOption = /impersonat|login as|view as/i.test(body);

    expect(
      hasImpersonateOption,
      '❌ No impersonation option found in Super Admin tenant list'
    ).toBe(true);

    console.log(`✅ [5.1] Impersonation option found in tenant list`);
  });

  // ── 5.2  Super Admin can start impersonation ──────────────────
  test('Super Admin can initiate an impersonation session', async ({ page }) => {
    await loginAsSuperAdmin(page, SUPER_ADMIN);
    await navigateToFirst(page, SUPER_ADMIN.baseUrl, TENANT_LIST_PATHS);

    const clicked = await findAndClick(page, IMPERSONATE_BTNS);
    expect(clicked, '❌ Could not find/click impersonate button').toBe(true);

    // Wait for page to settle after impersonation starts
    await page.waitForTimeout(3000);

    const url  = page.url();
    const body = await page.locator('body').innerText();
    console.log(`[5.2] After impersonation start, URL: ${url}`);

    // Either URL changed to a tenant subdomain, OR a visual indicator appeared
    const onTenantDomain  = url.includes('.recurringops.net') && !url.includes('recurringops.net/');
    const hasIndicator    = /impersonat|viewing as|exit impersonation|return to admin/i.test(body);

    expect(
      onTenantDomain || hasIndicator,
      `❌ Impersonation session did not start properly.\nURL: ${url}`
    ).toBe(true);
  });

  // ── 5.3  Visual indicator shown during impersonation ──────────
  test('Visual indicator is displayed during active impersonation session', async ({ page }) => {
    await loginAsSuperAdmin(page, SUPER_ADMIN);
    await navigateToFirst(page, SUPER_ADMIN.baseUrl, TENANT_LIST_PATHS);

    const clicked = await findAndClick(page, IMPERSONATE_BTNS);
    if (!clicked) {
      test.skip(true, 'No impersonate button found — skipping indicator check');
      return;
    }

    await page.waitForTimeout(3000);

    const indicatorFound = await findIndicator(page, IMPERSONATION_INDICATORS, 10000);

    // Also check body text
    const body     = await page.locator('body').innerText();
    const inText   = /impersonat|viewing as|exit|return to admin/i.test(body);

    expect(
      indicatorFound || inText,
      '❌ No visual indicator shown during active impersonation session'
    ).toBe(true);

    console.log(`✅ [5.3] Visual indicator detected during impersonation`);
  });

  // ── 5.4  Super Admin can EXIT impersonation session ───────────
  test('Super Admin can exit impersonation and return to admin panel', async ({ page }) => {
    await loginAsSuperAdmin(page, SUPER_ADMIN);
    await navigateToFirst(page, SUPER_ADMIN.baseUrl, TENANT_LIST_PATHS);

    const started = await findAndClick(page, IMPERSONATE_BTNS);
    if (!started) {
      test.skip(true, 'No impersonate button — skipping exit test');
      return;
    }

    await page.waitForTimeout(3000);

    const exited = await findAndClick(page, EXIT_BTNS, 10000);
    expect(exited, '❌ Could not find/click exit impersonation button').toBe(true);

    await page.waitForTimeout(3000);
    const url = page.url();

    console.log(`[5.4] After exit, URL: ${url}`);

    // Should be back on the main recurringops.net domain (Super Admin side)
    expect(
      url,
      '❌ After exiting impersonation, not redirected back to admin panel'
    ).toContain('recurringops.net');

    // Visual indicator must be gone
    const body      = await page.locator('body').innerText();
    const noIndicator = !/exit impersonation|viewing as|impersonating/i.test(body);

    expect(
      noIndicator,
      '❌ Impersonation indicator still visible after exiting session'
    ).toBe(true);
  });

  // ── 5.5  Impersonation session does not expose Super Admin creds
  test('During impersonation, Super Admin credentials are not exposed in page', async ({ page }) => {
    await loginAsSuperAdmin(page, SUPER_ADMIN);
    await navigateToFirst(page, SUPER_ADMIN.baseUrl, TENANT_LIST_PATHS);

    const started = await findAndClick(page, IMPERSONATE_BTNS);
    if (!started) {
      test.skip(true, 'No impersonate button — skipping credential leak check');
      return;
    }

    await page.waitForTimeout(3000);
    const body = await page.locator('body').innerText();

    expect(
      body,
      '❌ Super Admin email is exposed on page during impersonation'
    ).not.toContain(SUPER_ADMIN.email);

    expect(
      body,
      '❌ Super Admin password is exposed on page during impersonation'
    ).not.toContain(SUPER_ADMIN.password);

    console.log(`✅ [5.5] Super Admin credentials not leaked during impersonation`);
  });

});