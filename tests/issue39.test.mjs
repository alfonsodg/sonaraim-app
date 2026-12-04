/**
 * @fileoverview Issue #39: unauthenticated browsers are redirected to the Passkey sign-in page,
 * while API clients keep the `401` JSON contract.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { startAppTestServer } from '../src/index.mjs';

function httpRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname + u.search,
        method: options.method || 'GET',
        headers: options.headers || {},
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          resolve({ status: res.statusCode, headers: res.headers, body: data });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

test('Issue #39: browsers without a session are redirected to /login, API clients still get 401 JSON', async () => {
  const { baseUrl, close } = await startAppTestServer({
    nodeApiBaseUrl: 'http://127.0.0.1:1',
    appHttpPort: 0,
    requireAuth: true,
    sessionSecret: 'session-secret-issue-39',
  });

  try {
    for (const path of ['/', '/inbox']) {
      const browser = await httpRequest(`${baseUrl}${path}`, {
        headers: { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' },
      });
      assert.equal(browser.status, 302, `${path} must redirect a browser`);
      assert.equal(browser.headers.location, '/login');
    }

    const api = await httpRequest(`${baseUrl}/inbox`);
    assert.equal(api.status, 401, 'API clients keep the JSON contract');
    const payload = JSON.parse(api.body);
    assert.equal(payload.error, 'unauthorized');
    assert.equal(payload.reason, 'MISSING_COOKIE');
  } finally {
    await close();
  }
});
