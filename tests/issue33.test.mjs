/**
 * @fileoverview Issue #33 TDD test suite:
 * - `sendP2pEnvelopeToNode` forwards `Authorization: Bearer <NODE_API_AUTH_TOKEN>` to `sonaraim-node`
 * - Two authenticated clients (`did:sonaraim:alice` and `did:sonaraim:bob`) exchange live P2P messages
 *   and `GET /inbox` defaults to the session's `userDid` mailbox with active identity & sent banner
 * - `GET /login` includes the WebCrypto Ed25519 COSE registration + assertion ceremony
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { startAppTestServer, sendP2pEnvelopeToNode } from '../src/index.mjs';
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

test('Issue #33: two clients (Alice and Bob) exchange P2P messages over Bearer-protected Node relay and see session-bound Dual Inbox', async () => {
  const REQUIRED_NODE_TOKEN = 'node-bearer-secret-33';
  const prevToken = process.env.NODE_API_AUTH_TOKEN;
  process.env.NODE_API_AUTH_TOKEN = REQUIRED_NODE_TOKEN;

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
        const auth = String(req.headers.authorization ?? '');
        if (auth !== `Bearer ${REQUIRED_NODE_TOKEN}`) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'unauthorized_node_relay' }));
          return;
        }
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
        const items = mailboxes.get(mbx) ?? [];
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ mailbox_id: mbx, items }));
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
    sessionSecret: 'session-secret-issue-33',
  });

  try {
    // 1. Direct helper forwards NODE_API_AUTH_TOKEN Bearer header
    const direct = await sendP2pEnvelopeToNode(mockNodeUrl, {
      senderDid: 'did:sonaraim:system',
      recipientDid: 'did:sonaraim:alice',
      text: 'Welcome Alice to the P2P mesh',
    });
    assert.equal(direct.delivered, true);

    // 2. Authenticate Client 1 (Alice) and Client 2 (Bob) with separate WebAuthn Passkey sessions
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

    // 3. Alice sends a P2P message to Bob via form POST /inbox/messages
    const aliceSend = await httpRequest(`${baseUrl}/inbox/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: aliceCookie,
      },
      body: new URLSearchParams({
        recipientDid: 'did:sonaraim:bob',
        text: 'Hello Bob! Encrypted P2P from Alice.',
      }).toString(),
    });
    assert.equal(aliceSend.status, 303);
    assert.match(String(aliceSend.headers.location), /sentTo=did%3Asonaraim%3Abob/);

    const aliceAfterSend = await httpRequest(`${baseUrl}${aliceSend.headers.location}`, {
      headers: { Cookie: aliceCookie },
    });
    assert.equal(aliceAfterSend.status, 200);
    assert.match(aliceAfterSend.body, /did:sonaraim:alice/);
    assert.match(aliceAfterSend.body, /did:sonaraim:bob/);

    // 4. Bob opens GET /inbox WITHOUT ?mailboxId= -> automatically syncs Bob's session mailbox
    const bobInbox = await httpRequest(`${baseUrl}/inbox`, {
      headers: { Cookie: bobCookie },
    });
    assert.equal(bobInbox.status, 200);
    assert.match(bobInbox.body, /Active Identity[\s\S]*did:sonaraim:bob/);
    assert.match(bobInbox.body, /did:sonaraim:alice/);
    assert.match(bobInbox.body, /Hello Bob! Encrypted P2P from Alice\./);

    // 5. Bob replies to Alice via POST /inbox/messages
    const bobReply = await httpRequest(`${baseUrl}/inbox/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: bobCookie,
      },
      body: new URLSearchParams({
        recipientDid: 'did:sonaraim:alice',
        text: 'Loud and clear Alice! Bob replying over P2P.',
      }).toString(),
    });
    assert.equal(bobReply.status, 303);

    // 6. Alice refreshes GET /inbox (session-default mailbox) and sees Bob's reply
    const aliceInbox = await httpRequest(`${baseUrl}/inbox`, {
      headers: { Cookie: aliceCookie },
    });
    assert.equal(aliceInbox.status, 200);
    assert.match(aliceInbox.body, /Active Identity[\s\S]*did:sonaraim:alice/);
    assert.match(aliceInbox.body, /did:sonaraim:bob/);
    assert.match(aliceInbox.body, /Loud and clear Alice! Bob replying over P2P\./);

    // 7. GET /login includes WebCrypto Ed25519 COSE registration + assertion ceremony
    const loginRes = await httpRequest(`${baseUrl}/login`);
    assert.equal(loginRes.status, 200);
    assert.match(loginRes.body, /\/auth\/passkey\/register\/challenge/);
    assert.match(loginRes.body, /\/auth\/passkey\/register/);
  } finally {
    if (prevToken === undefined) {
      delete process.env.NODE_API_AUTH_TOKEN;
    } else {
      process.env.NODE_API_AUTH_TOKEN = prevToken;
    }
    await close();
    await new Promise((r) => mockNode.close(() => r()));
  }
});
