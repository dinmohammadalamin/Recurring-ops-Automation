// @ts-check
// tests/02-tenant-isolation.spec.js
// ─────────────────────────────────────────────────────────────────
// Requirement: Week 5 — Automated tests verifying tenant isolation.
// Every database query must be filtered by tenant ID.
// This is the MOST CRITICAL test suite.
// ─────────────────────────────────────────────────────────────────

const { test, expect } = require('@playwright/test');
const { TENANT_A, TENANT_B } = require('./helpers/credentials');
const { loginAsTenant, navigateToFirst } = require('./helpers/login');

// Common user-list paths to try
const USER_PATHS = ['/users', '/members', '/team', '/dashboard/users', '/settings/users'];

test.describe('🔐 02 — Tenant Isolation Verification', () => {

  // ── 2.1  Cross-subdomain page: Tenant A session → Tenant B dashboard
  test('Tenant A session cannot access Tenant B dashboard URL', async ({ browser }) => {
    const ctxA = await browser.newContext();
    const pageA = await ctxA.newPage();
    await loginAsTenant(pageA, TENANT_A);

    // Try to navigate to Tenant B's dashboard using Tenant A's active session
    await pageA.goto(`${TENANT_B.baseUrl}/dashboard`, { waitUntil: 'networkidle' });

    const url     = pageA.url();
    const body    = await pageA.locator('body').innerText();
    const blocked = url.includes('/login')
                 || /unauthorized|forbidden|403|401|not allowed|access denied/i.test(body);

    console.log(`[2.1] After cross-nav, landed on: ${url}`);
    expect(
      blocked,
      `❌ CRITICAL FAIL: Tenant A session accessed Tenant B dashboard!\nURL: ${url}`
    ).toBe(true);

    await ctxA.close();
  });

  // ── 2.2  Cross-subdomain API: GET /api/users ──────────────────
  test('Tenant A session cannot fetch Tenant B /api/users endpoint', async ({ browser }) => {
    const ctxA = await browser.newContext();
    const pageA = await ctxA.newPage();
    await loginAsTenant(pageA, TENANT_A);

    // Capture any bearer token Tenant A uses
    let capturedToken = null;
    pageA.on('request', (req) => {
      const auth = req.headers()['authorization'];
      if (auth) capturedToken = auth;
    });
    await pageA.goto(`${TENANT_A.baseUrl}/dashboard`, { waitUntil: 'networkidle' });

    // Hit Tenant B's API using Tenant A's context (cookies + optional token)
    const res = await pageA.request.get(`${TENANT_B.baseUrl}/api/users`, {
      headers: capturedToken ? { Authorization: capturedToken } : {},
    });

    console.log(`[2.2] Cross-tenant /api/users HTTP status: ${res.status()}`);
    expect(
      [401, 403, 302, 404],
      `❌ CRITICAL FAIL: Cross-tenant API returned ${res.status()} — isolation broken!`
    ).toContain(res.status());

    await ctxA.close();
  });

  // ── 2.3  Cross-subdomain API: GET /api/tenants ────────────────
  test('Tenant A cannot read Tenant B tenant record via API', async ({ browser }) => {
    const ctxA = await browser.newContext();
    const pageA = await ctxA.newPage();
    await loginAsTenant(pageA, TENANT_A);

    const res = await pageA.request.get(`${TENANT_B.baseUrl}/api/tenants`);
    console.log(`[2.3] Cross-tenant /api/tenants status: ${res.status()}`);

    expect(
      [401, 403, 302, 404],
      `❌ FAIL: /api/tenants returned ${res.status()}`
    ).toContain(res.status());

    await ctxA.close();
  });

  // ── 2.4  Tenant A users list must NOT show Tenant B email ─────
  test('Tenant A users page does NOT contain Tenant B email', async ({ browser }) => {
    const ctxA = await browser.newContext();
    const pageA = await ctxA.newPage();
    await loginAsTenant(pageA, TENANT_A);

    await navigateToFirst(pageA, TENANT_A.baseUrl, USER_PATHS);
    const body = await pageA.locator('body').innerText();
    console.log(`[2.4] Checking Tenant A user page for Tenant B email...`);

    expect(
      body,
      `❌ CRITICAL FAIL: Tenant B email visible in Tenant A user list!`
    ).not.toContain(TENANT_B.email);

    await ctxA.close();
  });

  // ── 2.5  Tenant B users list must NOT show Tenant A email ─────
  test('Tenant B users page does NOT contain Tenant A email', async ({ browser }) => {
    const ctxB = await browser.newContext();
    const pageB = await ctxB.newPage();
    await loginAsTenant(pageB, TENANT_B);

    await navigateToFirst(pageB, TENANT_B.baseUrl, USER_PATHS);
    const body = await pageB.locator('body').innerText();
    console.log(`[2.5] Checking Tenant B user page for Tenant A email...`);

    expect(
      body,
      `❌ CRITICAL FAIL: Tenant A email visible in Tenant B user list!`
    ).not.toContain(TENANT_A.email);

    await ctxB.close();
  });

  // ── 2.6  Tenant A data must NOT appear on Tenant B domain ─────
  test('Tenant A company name not visible on Tenant B dashboard', async ({ browser }) => {
    const ctxB = await browser.newContext();
    const pageB = await ctxB.newPage();
    await loginAsTenant(pageB, TENANT_B);

    const body = await pageB.locator('body').innerText();
    expect(
      body,
      `❌ FAIL: Tenant A company name "AlphaByte" visible on Tenant B dashboard!`
    ).not.toMatch(/alphabyte/i);

    await ctxB.close();
  });

  // ── 2.7  Simultaneous sessions stay isolated ──────────────────
  test('Two simultaneous tenant sessions remain fully isolated', async ({ browser }) => {
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    // Login both at the same time
    await Promise.all([
      loginAsTenant(pageA, TENANT_A),
      loginAsTenant(pageB, TENANT_B),
    ]);

    console.log(`[2.7] Tenant A URL: ${pageA.url()}`);
    console.log(`[2.7] Tenant B URL: ${pageB.url()}`);

    // Each must be on their own subdomain
    expect(pageA.url(), '❌ Tenant A not on alphabyte subdomain').toContain('alphabyte.recurringops.net');
    expect(pageB.url(), '❌ Tenant B not on abc subdomain').toContain('abc.recurringops.net');

    // Now Tenant A tries to sneak into Tenant B
    await pageA.goto(`${TENANT_B.baseUrl}/dashboard`, { waitUntil: 'networkidle' });
    const afterCross = pageA.url();

    expect(
      afterCross,
      `❌ CRITICAL FAIL: Tenant A session navigated into Tenant B dashboard while both logged in!`
    ).not.toMatch(/abc\.recurringops\.net\/(dashboard|home|app)/);

    await ctxA.close();
    await ctxB.close();
  });

  // ── 2.8  Direct API cross-tenant with manual cookie swap ──────
  test('Manual cross-tenant API call with swapped cookies is rejected', async ({ browser }) => {
    // Get Tenant A cookies
    const ctxA = await browser.newContext();
    const pageA = await ctxA.newPage();
    await loginAsTenant(pageA, TENANT_A);
    const cookiesA = await ctxA.cookies();

    // Try using Tenant A cookies on Tenant B's API domain
    const ctxCross = await browser.newContext();
    await ctxCross.addCookies(
      cookiesA.map((c) => ({ ...c, domain: 'abc.recurringops.net' }))
    );
    const pageCross = await ctxCross.newPage();

    const res = await pageCross.request.get(`${TENANT_B.baseUrl}/api/users`);
    console.log(`[2.8] Cookie-swap cross-tenant status: ${res.status()}`);

    expect(
      [401, 403, 302, 404],
      `❌ FAIL: Cookie-swapped request returned ${res.status()}`
    ).toContain(res.status());

    await ctxA.close();
    await ctxCross.close();
  });

});