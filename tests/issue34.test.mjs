/**
 * @fileoverview Issue #34 TDD suite:
 * - `/inbox` renders only envelopes actually returned by `sonaraim-node` (no fabricated
 *   `Encrypted MLS hello` personal message, no fallback `Appointment Confirmation` card)
 * - empty mailboxes render explicit empty states
 * - `POST /inbox/consent/revoke` redirects back to the session mailbox, renders the
 *   revocation receipt together with the real mailbox content, and keeps its JSON contract
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { startAppTestServer } from '../src/index.mjs';
import { issueSessionCookieHttp } from './webauthnFixtures.mjs';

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
    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}

test('Issue #34: /inbox renders only real relay envelopes, empty states, and revocation preserves the real mailbox', async () => {
  /** @type {Map<string, Array<Record<string, any>>>} */
  const mailboxes = new Map();

  const mockNode = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => {
      raw += c;
    });
    req.on('end', () => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (req.method === 'POST' && url.pathname === '/v1/relay/envelopes') {
        const parsed = JSON.parse(raw || '{}');
        const mbx = String(parsed.recipient_mailbox_id || '');
        const list = mailboxes.get(mbx) ?? [];
        list.push(parsed);
        mailboxes.set(mbx, list);
        res.writeHead(202, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'queued', envelope_id: parsed.envelope_id }));
        return;
      }
      const mbxMatch = url.pathname.match(/^\/v1\/relay\/mailboxes\/(.+)$/);
      if (req.method === 'GET' && mbxMatch) {
        const mbx = decodeURIComponent(mbxMatch[1]);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ mailbox_id: mbx, items: mailboxes.get(mbx) ?? [] }));
        return;
      }
      res.writeHead(404);
      res.end();
    });
  });

  await new Promise((r) => mockNode.listen(0, '127.0.0.1', () => r()));
  const nodeAddr = mockNode.address();
  const mockNodeUrl = `http://127.0.0.1:${typeof nodeAddr === 'object' && nodeAddr ? nodeAddr.port : 0}`;

  const { baseUrl, close } = await startAppTestServer({
    nodeApiBaseUrl: mockNodeUrl,
    appHttpPort: 0,
    requireAuth: true,
    sessionSecret: 'session-secret-issue-34',
  });

  try {
    const aliceCookie = await issueSessionCookieHttp(
      baseUrl,
      'did:sonaraim:alice',
      httpRequest,
      assert.equal
    );
    const bobCookie = await issueSessionCookieHttp(
      baseUrl,
      'did:sonaraim:bob',
      httpRequest,
      assert.equal
    );

    // 1. Empty mailbox renders explicit empty states and no fabricated content
    const emptyInbox = await httpRequest(`${baseUrl}/inbox`, { headers: { Cookie: bobCookie } });
    assert.equal(emptyInbox.status, 200);
    assert.match(emptyInbox.body, /No encrypted messages yet/);
    assert.match(emptyInbox.body, /No verified service cards yet/);
    assert.doesNotMatch(emptyInbox.body, /Encrypted MLS hello/);
    assert.doesNotMatch(emptyInbox.body, /Appointment Confirmation/);

    // 2. Real envelope is rendered, placeholders stay gone
    const send = await httpRequest(`${baseUrl}/inbox/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: aliceCookie,
      },
      body: new URLSearchParams({
        recipientDid: 'did:sonaraim:bob',
        text: 'Real envelope from Alice for issue 34',
      }).toString(),
    });
    assert.equal(send.status, 303);

    const bobInbox = await httpRequest(`${baseUrl}/inbox`, { headers: { Cookie: bobCookie } });
    assert.equal(bobInbox.status, 200);
    assert.match(bobInbox.body, /Real envelope from Alice for issue 34/);
    assert.match(bobInbox.body, /did:sonaraim:alice/);
    assert.doesNotMatch(bobInbox.body, /Encrypted MLS hello/);
    assert.doesNotMatch(bobInbox.body, /Appointment Confirmation/);

    // 3. HTML revocation redirects back to the session mailbox and keeps real content
    const revoke = await httpRequest(`${baseUrl}/inbox/consent/revoke`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: bobCookie,
      },
      body: new URLSearchParams({ tenantDid: 'did:web:clinic.example.com' }).toString(),
    });
    assert.equal(revoke.status, 303);
    const location = String(revoke.headers.location ?? '');
    assert.match(location, /^\/inbox\?/);
    assert.match(location, /revoked=did%3Aweb%3Aclinic\.example\.com/);
    assert.match(location, /revokedAt=/);

    const afterRevoke = await httpRequest(`${baseUrl}${location}`, {
      headers: { Cookie: bobCookie },
    });
    assert.equal(afterRevoke.status, 200);
    assert.match(afterRevoke.body, /Consent revoked for/);
    assert.match(afterRevoke.body, /did:web:clinic\.example\.com/);
    assert.match(afterRevoke.body, /Real envelope from Alice for issue 34/);
    assert.doesNotMatch(afterRevoke.body, /Encrypted MLS hello/);

    // 4. JSON revocation contract is preserved
    const jsonRevoke = await httpRequest(`${baseUrl}/inbox/consent/revoke`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Cookie: bobCookie,
      },
      body: JSON.stringify({ tenantDid: 'did:web:clinic.example.com' }),
    });
    assert.equal(jsonRevoke.status, 200);
    const jsonBody = JSON.parse(jsonRevoke.body);
    assert.equal(jsonBody.status, 'revoked');
    assert.equal(jsonBody.tenantDid, 'did:web:clinic.example.com');
    assert.match(String(jsonBody.revokedAt), /^\d{4}-\d{2}-\d{2}T/);
  } finally {
    await close();
    await new Promise((r) => mockNode.close(() => r()));
  }
});
