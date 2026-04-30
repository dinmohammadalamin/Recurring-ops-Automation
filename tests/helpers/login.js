// tests/helpers/login.js
// ─────────────────────────────────────────────────────────────────
// Reusable login helpers so every spec doesn't repeat the same code.
// ─────────────────────────────────────────────────────────────────

const { expect } = require('@playwright/test');

const MFA_INPUT_SELECTORS = [
  'input[name*="otp"]',
  'input[name*="code"]',
  'input[id*="otp"]',
  'input[id*="code"]',
  'input[placeholder*="otp"]',
  'input[placeholder*="code"]',
  'input[aria-label*="otp"]',
  'input[aria-label*="code"]',
];

async function fillEmailMfa(page, getOtp) {
  const otpInput = page.locator(MFA_INPUT_SELECTORS.join(', ')).first();

  try {
    await otpInput.waitFor({ state: 'visible', timeout: 8000 });
  } catch {
    return false;
  }

  if (!await otpInput.isVisible()) return false;

  const code = typeof getOtp === 'function' ? await getOtp() : getOtp;
  if (!code || typeof code !== 'string') {
    throw new Error('Email MFA detected but no OTP code was supplied. Provide tenant.getOtp or superAdmin.getOtp.');
  }

  await otpInput.fill(code.trim());
  await page.locator('button[type="submit"], button:has-text("Verify"), button:has-text("Continue"), button:has-text("Submit")').first().click();
  return true;
}

/**
 * Login as a tenant admin.
 * @param {import('@playwright/test').Page} page
 * @param {{ loginUrl: string, email: string, password: string, getOtp?: () => Promise<string> | string }} tenant
 */
async function loginAsTenant(page, tenant) {
  await page.goto(tenant.loginUrl, { waitUntil: 'networkidle' });

  await page.locator('input[type="email"], input[name="email"]').fill(tenant.email);
  await page.locator('input[type="password"], input[name="password"]').fill(tenant.password);
  await page.locator('button[type="submit"]').click();

  await fillEmailMfa(page, tenant.getOtp);

  await page.waitForURL(
    (url) => !url.toString().includes('/login'),
    { timeout: 20000 }
  );
}

/**
 * Login as Super Admin.
 * @param {import('@playwright/test').Page} page
 * @param {{ loginUrl: string, email: string, password: string, getOtp?: () => Promise<string> | string }} superAdmin
 */
async function loginAsSuperAdmin(page, superAdmin) {
  await page.goto(superAdmin.loginUrl, { waitUntil: 'networkidle' });

  await page.locator('input[type="email"], input[name="email"]').fill(superAdmin.email);
  await page.locator('input[type="password"], input[name="password"]').fill(superAdmin.password);
  await page.locator('button[type="submit"]').click();

  await fillEmailMfa(page, superAdmin.getOtp);

  await page.waitForURL(
    (url) => !url.toString().includes('/login'),
    { timeout: 20000 }
  );
}

/**
 * Try a list of paths and return the first one that does NOT redirect to /login.
 * @param {import('@playwright/test').Page} page
 * @param {string} baseUrl
 * @param {string[]} paths
 * @returns {Promise<string>} the resolved URL
 */
async function navigateToFirst(page, baseUrl, paths) {
  for (const path of paths) {
    try {
      await page.goto(`${baseUrl}${path}`, { waitUntil: 'networkidle', timeout: 12000 });
      if (!page.url().includes('/login')) return page.url();
    } catch {
      // path doesn't exist — try next
    }
  }
  return page.url();
}

module.exports = { loginAsTenant, loginAsSuperAdmin, navigateToFirst };