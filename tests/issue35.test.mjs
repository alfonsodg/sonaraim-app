/**
 * @fileoverview Issue #35 TDD suite — WhatsApp-style Dual Inbox:
 * - `displayNameForDid` / `groupConversations` turn relay envelopes into per-peer conversations
 * - `/inbox` renders a chat list + message bubbles (incoming/outgoing), Chats/Empresas tabs,
 *   DIDs as secondary captions, and a compose bar
 * - sending a P2P message stores a copy in the sender's own mailbox and redirects to the
 *   sender's conversation with the recipient open
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { startAppTestServer } from '../src/index.mjs';
import {
  displayNameForDid,
  groupConversations,
  classifyEnvelopes,
} from '../src/inboxModel.mjs';
import { issueSessionCookieHttp } from './webauthnFixtures.mjs';

/**
 * Extracts the personal chats list markup (`#personal-message-list`) from a rendered page.
 *
 * @param {string} body - Rendered HTML.
 * @returns {string} Markup of the personal message list.
 */
function personalListHtml(body) {
  const start = body.indexOf('id="personal-message-list"');
  if (start === -1) return '';
  const end = body.indexOf('</ul>', start);
  return body.slice(start, end === -1 ? undefined : end);
}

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
    if (options.body) req.write(options.body);
    req.end();
  });
}

test('Issue #35: display names and conversation grouping derive from DIDs', () => {
  assert.equal(displayNameForDid('did:sonaraim:alice-live'), 'Alice');
  assert.equal(displayNameForDid('did:sonaraim:bob'), 'Bob');
  assert.equal(displayNameForDid('did:sonaraim:+51987654321'), '+51987654321');
  assert.equal(displayNameForDid('did:web:clinic.example.com'), 'Clinic');

  const envelopes = [
    {
      decodedPayload: {
        senderDid: 'did:sonaraim:bob-live',
        recipientDid: 'did:sonaraim:alice-live',
        text: 'Loud and clear Alice!',
        sentAt: '2026-12-04T08:31:00.000Z',
      },
    },
    {
      decodedPayload: {
        senderDid: 'did:sonaraim:alice-live',
        recipientDid: 'did:sonaraim:bob-live',
        text: 'Hey Bob!',
        sentAt: '2026-12-04T08:30:00.000Z',
      },
    },
  ];

  const conversations = groupConversations(envelopes, 'did:sonaraim:alice-live');
  assert.equal(conversations.length, 1);
  const [conversation] = conversations;
  assert.equal(conversation.peerDid, 'did:sonaraim:bob-live');
  assert.equal(conversation.displayName, 'Bob');
  assert.equal(conversation.messages.length, 2);
  assert.equal(conversation.messages[0].text, 'Hey Bob!');
  assert.equal(conversation.messages[0].outgoing, true);
  assert.equal(conversation.messages[1].text, 'Loud and clear Alice!');
  assert.equal(conversation.messages[1].outgoing, false);
  assert.equal(conversation.lastText, 'Loud and clear Alice!');

  const { personalEnvelopes, serviceCards } = classifyEnvelopes(
    [
      ...envelopes,
      {
        decodedPayload: {
          senderDid: 'did:web:clinic.example.com',
          card: {
            title: 'Kiroween Lab Results & Appointment',
            tenant_did: 'did:web:clinic.example.com',
            actions: [{ label: 'Confirm Appointment' }],
          },
        },
      },
    ],
    'did:web:clinic.example.com'
  );
  assert.equal(personalEnvelopes.length, 2);
  assert.equal(serviceCards.length, 1);
  assert.equal(serviceCards[0].title, 'Kiroween Lab Results & Appointment');
  assert.deepEqual(serviceCards[0].actions, ['Confirm Appointment']);
});

test('Issue #35: /inbox renders WhatsApp-style chats, tabs and bubbles, and sending keeps a sent copy', async () => {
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
    sessionSecret: 'session-secret-issue-35',
  });

  try {
    const aliceCookie = await issueSessionCookieHttp(
      baseUrl,
      'did:sonaraim:alice-live',
      httpRequest,
      assert.equal
    );
    const bobCookie = await issueSessionCookieHttp(
      baseUrl,
      'did:sonaraim:bob-live',
      httpRequest,
      assert.equal
    );

    // 1. Empty inbox keeps both empty states and renders the chat shell
    const emptyInbox = await httpRequest(`${baseUrl}/inbox`, { headers: { Cookie: aliceCookie } });
    assert.equal(emptyInbox.status, 200);
    assert.match(emptyInbox.body, /No encrypted messages yet/);
    assert.match(emptyInbox.body, /No verified service cards yet/);
    assert.match(emptyInbox.body, /Personal Stream/);
    assert.match(emptyInbox.body, /Verified Services/);
    assert.match(emptyInbox.body, /Link Companion Device \(6-digit code\)/);
    assert.match(emptyInbox.body, /id="active-user-did"/);
    assert.match(emptyInbox.body, /id="personal-message-list"/);
    assert.match(emptyInbox.body, /class="wa-tab/);
    assert.match(emptyInbox.body, />Chats</);
    assert.match(emptyInbox.body, />Empresas</);

    // 2. Alice sends to Bob -> redirect opens the Bob conversation and stores a sent copy
    const send = await httpRequest(`${baseUrl}/inbox/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: aliceCookie,
      },
      body: new URLSearchParams({
        recipientDid: 'did:sonaraim:bob-live',
        text: 'Hey Bob! WhatsApp-style bubble from Alice.',
      }).toString(),
    });
    assert.equal(send.status, 303);
    const location = String(send.headers.location ?? '');
    assert.match(location, /tab=chats/);
    assert.match(location, /peer=did%3Asonaraim%3Abob-live/);
    assert.match(location, /sentTo=did%3Asonaraim%3Abob-live/);

    const sentCopies = mailboxes.get('did:sonaraim:alice-live') ?? [];
    assert.equal(sentCopies.length, 1, 'sender mailbox must keep a copy of the sent envelope');

    // 3. Alice sees her own outgoing bubble in the Bob conversation
    const aliceInbox = await httpRequest(`${baseUrl}${location}`, {
      headers: { Cookie: aliceCookie },
    });
    assert.equal(aliceInbox.status, 200);
    assert.match(aliceInbox.body, /class="wa-bubble out"/);
    assert.match(aliceInbox.body, /WhatsApp-style bubble from Alice\./);
    assert.match(aliceInbox.body, /class="wa-chat-name">Bob</);
    assert.match(aliceInbox.body, /class="did">did:sonaraim:bob-live</);
    assert.match(aliceInbox.body, /id="send-message-button"/);

    // 4. Bob sees an incoming bubble from Alice with the DID as a secondary caption
    const bobInbox = await httpRequest(`${baseUrl}/inbox`, { headers: { Cookie: bobCookie } });
    assert.equal(bobInbox.status, 200);
    assert.match(bobInbox.body, /class="wa-bubble in"/);
    assert.match(bobInbox.body, /class="did">did:sonaraim:alice-live</);
    assert.match(bobInbox.body, /WhatsApp-style bubble from Alice\./);
    assert.match(bobInbox.body, /class="wa-chat-name">Alice</);

    // 5. Bob replies; Alice now sees both bubbles in the same conversation
    const reply = await httpRequest(`${baseUrl}/inbox/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: bobCookie,
      },
      body: new URLSearchParams({
        recipientDid: 'did:sonaraim:alice-live',
        text: 'Loud and clear Alice!',
      }).toString(),
    });
    assert.equal(reply.status, 303);

    const aliceThread = await httpRequest(`${baseUrl}/inbox?tab=chats&peer=did:sonaraim:bob-live`, {
      headers: { Cookie: aliceCookie },
    });
    assert.equal(aliceThread.status, 200);
    const outCount = (aliceThread.body.match(/class="wa-bubble out"/g) ?? []).length;
    const inCount = (aliceThread.body.match(/class="wa-bubble in"/g) ?? []).length;
    assert.equal(outCount, 1);
    assert.equal(inCount, 1);
    assert.match(aliceThread.body, /Loud and clear Alice!/);

    // 6. A verified service card stays out of the chats stream and keeps the revoke form
    const cardPayload = {
      senderDid: 'did:web:clinic.example.com',
      cardTitle: 'Kiroween Lab Results & Appointment',
      card: {
        title: 'Kiroween Lab Results & Appointment',
        tenant_did: 'did:web:clinic.example.com',
        actions: [{ label: 'Confirm Appointment' }],
      },
    };
    const aliceMailbox = mailboxes.get('did:sonaraim:alice-live') ?? [];
    aliceMailbox.push({
      envelope_id: 'env-card-35',
      recipient_mailbox_id: 'did:sonaraim:alice-live',
      payload_hex: Buffer.from(JSON.stringify(cardPayload), 'utf8').toString('hex'),
    });
    mailboxes.set('did:sonaraim:alice-live', aliceMailbox);

    const chatsAfterCard = await httpRequest(`${baseUrl}/inbox`, {
      headers: { Cookie: aliceCookie },
    });
    assert.equal(chatsAfterCard.status, 200);
    assert.doesNotMatch(
      personalListHtml(chatsAfterCard.body),
      /Kiroween Lab Results/,
      'service cards must never leak into the personal chats stream'
    );

    const empresas = await httpRequest(`${baseUrl}/inbox?tab=empresas`, {
      headers: { Cookie: aliceCookie },
    });
    assert.equal(empresas.status, 200);
    assert.match(empresas.body, /Kiroween Lab Results &amp; Appointment/);
    assert.match(empresas.body, /action="\/inbox\/consent\/revoke"/);
    assert.match(empresas.body, /Revoke Consent/);
    assert.match(empresas.body, /class="wa-card"/);

    // 7. Revoking from the business tab keeps that tab open and renders the receipt
    const revoke = await httpRequest(`${baseUrl}/inbox/consent/revoke`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: aliceCookie,
      },
      body: new URLSearchParams({
        tenantDid: 'did:web:clinic.example.com',
        tab: 'empresas',
        card: 'Kiroween Lab Results & Appointment',
      }).toString(),
    });
    assert.equal(revoke.status, 303);
    const revokeLocation = String(revoke.headers.location ?? '');
    assert.match(revokeLocation, /tab=empresas/);
    assert.match(revokeLocation, /card=Kiroween\+Lab\+Results/);
    assert.match(revokeLocation, /revoked=did%3Aweb%3Aclinic\.example\.com/);

    const afterRevoke = await httpRequest(`${baseUrl}${revokeLocation}`, {
      headers: { Cookie: aliceCookie },
    });
    assert.equal(afterRevoke.status, 200);
    assert.match(afterRevoke.body, /Consent revoked for/);
    assert.match(personalListHtml(afterRevoke.body), /WhatsApp-style bubble from Alice\./);
  } finally {
    await close();
    await new Promise((r) => mockNode.close(() => r()));
  }
});
