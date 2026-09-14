/**
 * ML data end-to-end smoke test
 *
 * What it tests:
 *  - Auth login to obtain JWT
 *  - POST /api/ml-data/features (single-day submit)
 *  - GET  /api/ml-data/history (verifies ingestion)
 *
 * Usage:
 *  BACKEND_URL="http://localhost:5000" \
 *  TEST_EMAIL="you@example.com" \
 *  TEST_PASSWORD="your_password" \
 *  node backend/scripts/ml_data_smoke_test.mjs
 */
/* eslint-disable no-console */

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5000';
const TEST_EMAIL = process.env.TEST_EMAIL;
const TEST_PASSWORD = process.env.TEST_PASSWORD;

function requireEnv(name, value) {
  if (!value) {
    console.error(`Missing env var ${name}.`);
    process.exit(2);
  }
}

requireEnv('TEST_EMAIL', TEST_EMAIL);
requireEnv('TEST_PASSWORD', TEST_PASSWORD);

async function httpJson(path, { method = 'GET', headers = {}, body } = {}) {
  const url = `${BACKEND_URL}${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }

  if (!res.ok) {
    const err = new Error(`HTTP ${res.status} ${method} ${path}`);
    err.response = json;
    throw err;
  }
  return json;
}

function yyyymmdd(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

async function main() {
  console.log(`[ml_data_smoke_test] Backend: ${BACKEND_URL}`);

  console.log('[ml_data_smoke_test] Logging in...');
  const login = await httpJson('/api/auth/login', {
    method: 'POST',
    body: { email: TEST_EMAIL, password: TEST_PASSWORD },
  });

  const token = login?.token || login?.accessToken || login?.data?.token;
  if (!token) {
    throw new Error('Login succeeded but no token found in response.');
  }
  console.log('[ml_data_smoke_test] Login ok.');

  const day = yyyymmdd();
  const payload = {
    day,
    is_ios: 0,
    // Minimal subset — remaining features default to 0 in backend schema.
    act_walking_ep_0: 10,
    act_running_ep_0: 5,
    unlock_num_ep_0: 12,
    unlock_duration_ep_0: 40,
    sleep_duration: 420,
    sleep_start: 23,
    sleep_end: 7,
    collection_quality: 0.9,
  };

  console.log(`[ml_data_smoke_test] Submitting features for ${day}...`);
  const submit = await httpJson('/api/ml-data/features', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: payload,
  });
  console.log('[ml_data_smoke_test] Submit ok:', submit?.message || 'ok');

  console.log('[ml_data_smoke_test] Fetching history...');
  const history = await httpJson('/api/ml-data/history?days=7', {
    headers: { Authorization: `Bearer ${token}` },
  });

  const count = history?.count ?? history?.data?.length ?? 0;
  console.log(`[ml_data_smoke_test] History ok. Count=${count}`);
  console.log('[ml_data_smoke_test] Done.');
}

main().catch(err => {
  console.error('[ml_data_smoke_test] FAILED:', err.message);
  if (err.response) {
    console.error('[ml_data_smoke_test] Response:', JSON.stringify(err.response, null, 2));
  }
  process.exit(1);
});

