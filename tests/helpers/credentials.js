// tests/helpers/credentials.js
// ─────────────────────────────────────────────────────────────────
// Central place for all URLs & credentials used across test suites.
// Change values here and every test picks them up automatically.
// ─────────────────────────────────────────────────────────────────

const SUPER_ADMIN = {
  loginUrl: 'https://recurringops.net/login',
  baseUrl:  'https://recurringops.net',
  email:    'tproudfit@recurringops.net',
  password: 'mCXXi$6yfq!YUx1mepWv',
};

const TENANT_A = {
  name:     'AlphaByte',
  slug:     'alphabyte',
  loginUrl: 'https://alphabyte.recurringops.net/login',
  baseUrl:  'https://alphabyte.recurringops.net',
  email:    'alamin.devxhub@gmail.com',
  password: '12345678@Amin',
};

const TENANT_B = {
  name:     'ABC',
  slug:     'abc',
  loginUrl: 'https://abc.recurringops.net/login',
  baseUrl:  'https://abc.recurringops.net',
  email:    'dmaa357@gmail.com',
  password: '12345678@Amin',
};

module.exports = { SUPER_ADMIN, TENANT_A, TENANT_B };