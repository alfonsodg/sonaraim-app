/**
 * @fileoverview WhatsApp-style Dual Inbox renderer: `Chats` (personal `did:sonaraim`
 * conversations with incoming/outgoing bubbles) and `Empresas` (verified `did:web` service
 * cards), keeping DIDs as secondary metadata and the 1-tap consent revocation flow.
 */

import { escapeHtml } from './htmlUtils.mjs';
import { renderChatShell } from './chatShell.mjs';
import {
  avatarColorFor,
  displayNameForDid,
  formatClock,
  groupConversations,
  initialsFor,
} from '../inboxModel.mjs';

/**
 * Builds conversations from the legacy flat `personalMessages` array.
 *
 * @param {Array<{from?: string, preview?: string, mediaPointer?: Record<string, any>}>} personalMessages - Flat messages.
 * @returns {Array<Record<string, any>>} Conversations.
 */
function conversationsFromLegacy(personalMessages) {
  const envelopes = (Array.isArray(personalMessages) ? personalMessages : []).map((msg) => ({
    decodedPayload: {
      senderDid: String(msg?.from ?? '').trim() || 'did:sonaraim:peer',
      text: String(msg?.preview ?? ''),
      ...(msg?.mediaPointer ? { mediaPointer: msg.mediaPointer } : {}),
    },
  }));
  return groupConversations(envelopes, '');
}

/**
 * Builds an `/inbox` href preserving the mailbox and the active selection.
 *
 * @param {Record<string, string>} params - Query parameters.
 * @returns {string} Relative URL.
 */
function inboxHref(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const clean = String(value ?? '').trim();
    if (clean) search.set(key, clean);
  }
  return `/inbox?${search.toString()}`;
}

/**
 * Renders one message bubble.
 *
 * @param {Record<string, any>} message - Message model.
 * @param {string} peerDid - Peer DID shown as the secondary caption.
 * @returns {string} Bubble HTML.
 */
function renderBubble(message, peerDid) {
  const direction = message.outgoing ? 'out' : 'in';
  const clock = formatClock(message.sentAt);
  const media = message.mediaPointer
    ? `<div><small>📎 encrypted attachment: ${escapeHtml(message.mediaPointer.mimeType ?? 'media')} · ${escapeHtml(message.mediaPointer.fileName ?? message.mediaPointer.sha256 ?? '')}</small></div>`
    : '';
  const ticks = message.outgoing ? '<span class="wa-ticks">✓✓</span>' : '';
  return `<li class="wa-bubble ${direction}">
    <span class="did">${escapeHtml(peerDid)}</span>
    <span class="text">${escapeHtml(message.text)}</span>
    ${media}
    <span class="meta">${clock ? `<span>${escapeHtml(clock)}</span>` : ''}${ticks}</span>
  </li>`;
}

/**
 * Renders a verified service card.
 *
 * @param {Record<string, any>} card - Service card model.
 * @param {boolean} active - Whether the card is the selected one.
 * @returns {string} Card HTML.
 */
function renderServiceCard(card) {
  const safeTenant = escapeHtml(card.tenantDid);
  const safeClipToken = escapeHtml(card.clipToken ?? 'inbox_card');
  const actionForms = (card.actions ?? [])
    .map((act) => {
      const safeAct = escapeHtml(act);
      return `<form method="POST" action="/c/${safeClipToken}/act">
        <input type="hidden" name="action" value="${safeAct}" />
        <input type="hidden" name="tenantDid" value="${safeTenant}" />
        <button type="submit">${safeAct}</button>
      </form>`;
    })
    .join(' ');
  const revokeForm = `<form method="POST" action="/inbox/consent/revoke">
      <input type="hidden" name="tenantDid" value="${safeTenant}" />
      <input type="hidden" name="tab" value="empresas" />
      <input type="hidden" name="card" value="${escapeHtml(card.title)}" />
      <button type="submit" class="revoke">Revoke Consent</button>
    </form>`;

  return `<article class="wa-card">
    <span class="wa-verified">VERIFIED BUSINESS · did:web</span>
    <h3>${escapeHtml(card.title)}</h3>
    <p class="tenant">${safeTenant}</p>
    <div class="actions">${actionForms} ${revokeForm}</div>
  </article>`;
}

/**
 * Renders the Dual Inbox view.
 *
 * @param {object} [state] - Inbox snapshot.
 * @param {Array<{from: string, preview: string}>} [state.personalMessages] - Legacy flat personal messages.
 * @param {Array<Record<string, any>>} [state.conversations] - Pre-grouped conversations.
 * @param {Array<Record<string, any>>} [state.serviceCards] - Verified service cards.
 * @param {{tenantDid: string, revokedAt: string}} [state.revocationReceipt] - Optional revocation receipt.
 * @param {string} [state.linkedPhone] - Optional linked E.164 phone.
 * @param {{pairingCode: string, pairingUri: string}} [state.pairingSession] - Optional pairing session.
 * @param {string} [state.activeUserDid] - Authenticated identity.
 * @param {string} [state.sentTo] - Recipient of the last dispatched message.
 * @param {'chats'|'empresas'} [state.activeTab] - Active tab.
 * @param {string} [state.activePeer] - Peer DID of the open conversation.
 * @param {string} [state.activeCardTitle] - Title of the open service card.
 * @returns {string} Complete HTML5 document.
 */
export function renderInboxView({
  personalMessages = [],
  serviceCards = [],
  revocationReceipt = null,
  linkedPhone = null,
  pairingSession = null,
  activeUserDid = null,
  sentTo = null,
  conversations = null,
  activeTab = 'chats',
  activePeer = '',
  activeCardTitle = '',
} = {}) {
  const selfDid = String(activeUserDid ?? '').trim();
  const convs = Array.isArray(conversations) ? conversations : conversationsFromLegacy(personalMessages);
  const cards = Array.isArray(serviceCards) ? serviceCards : [];
  const tab = activeTab === 'empresas' ? 'empresas' : 'chats';
  const mailboxId = selfDid;

  const activeConversation =
    convs.find((conv) => conv.peerDid === activePeer) ?? convs[0] ?? null;
  const activeCard = cards.find((card) => card.title === activeCardTitle) ?? cards[0] ?? null;

  const chatsTabHref = inboxHref({
    tab: 'chats',
    mailboxId,
    peer: activeConversation?.peerDid ?? '',
  });
  const empresasTabHref = inboxHref({
    tab: 'empresas',
    mailboxId,
    card: activeCard?.title ?? '',
  });

  const appBarHtml = `<div class="wa-appbar">
    <div class="wa-brand">Sonaraim</div>
    <nav class="wa-tabs" aria-label="Inbox streams">
      <a class="wa-tab${tab === 'chats' ? ' active' : ''}" href="${escapeHtml(chatsTabHref)}">Chats<span class="count">${convs.length}</span></a>
      <a class="wa-tab empresas${tab === 'empresas' ? ' active' : ''}" href="${escapeHtml(empresasTabHref)}">Empresas<span class="count">${cards.length}</span></a>
    </nav>
    <div class="wa-identity">Active Identity: <code id="active-user-did">${escapeHtml(selfDid || 'did:sonaraim:user')}</code></div>
  </div>`;

  const chatListItems = convs.length
    ? convs
        .map((conv) => {
          const isActive = activeConversation && conv.peerDid === activeConversation.peerDid;
          const href = inboxHref({ tab: 'chats', mailboxId, peer: conv.peerDid });
          return `<li>
            <a class="wa-item${isActive ? ' active' : ''}" href="${escapeHtml(href)}">
              <div class="wa-avatar" style="background:${escapeHtml(avatarColorFor(conv.peerDid))}">${escapeHtml(initialsFor(conv.displayName))}</div>
              <div class="wa-item-body">
                <div class="wa-item-top">
                  <span class="wa-item-name">${escapeHtml(conv.displayName)}</span>
                  <span class="wa-item-time">${escapeHtml(formatClock(conv.lastAt))}</span>
                </div>
                <div class="wa-item-preview">${escapeHtml(conv.lastText)}</div>
                <div class="wa-item-did">${escapeHtml(conv.peerDid)}</div>
              </div>
            </a>
          </li>`;
        })
        .join('')
    : '';

  const chatListHtml = `<aside class="wa-list"${tab === 'chats' ? '' : ' hidden'}>
    <h2 class="wa-list-head" id="personal-stream">Personal Stream · Chats</h2>
    <ul class="wa-items">${chatListItems}</ul>
    ${companionHtml(pairingSession, linkedPhone)}
  </aside>`;

  const bubblesHtml = activeConversation
    ? activeConversation.messages.map((msg) => renderBubble(msg, activeConversation.peerDid)).join('')
    : '<li class="wa-empty">No encrypted messages yet — this relay mailbox is empty.</li>';

  const sentStatusHtml = sentTo
    ? `<div class="wa-status" role="status" aria-live="polite">✓ Message dispatched to ${escapeHtml(displayNameForDid(sentTo))} (<code>${escapeHtml(sentTo)}</code>)</div>`
    : '';

  const refreshHref = inboxHref({ tab: 'chats', mailboxId, peer: activeConversation?.peerDid ?? '' });

  const chatPaneHtml = `<section class="wa-chat" aria-labelledby="personal-stream"${tab === 'chats' ? '' : ' hidden'}>
    <header class="wa-chat-head">
      ${
        activeConversation
          ? `<div class="wa-avatar" style="background:${escapeHtml(avatarColorFor(activeConversation.peerDid))}">${escapeHtml(initialsFor(activeConversation.displayName))}</div>
             <div>
               <div class="wa-chat-name">${escapeHtml(activeConversation.displayName)}</div>
               <div class="wa-chat-sub">${escapeHtml(activeConversation.peerDid)} · end-to-end encrypted</div>
             </div>`
          : '<div><div class="wa-chat-name">No conversation selected</div><div class="wa-chat-sub">Send the first message below</div></div>'
      }
      <a id="refresh-mailbox" class="wa-refresh" href="${escapeHtml(refreshHref)}" title="Refresh Mailbox" aria-label="Refresh Mailbox">↻</a>
    </header>
    ${sentStatusHtml}
    <ul id="personal-message-list" class="wa-messages">${bubblesHtml}</ul>
    <form class="wa-compose" method="POST" action="/inbox/messages">
      <input type="text" name="recipientDid" value="${escapeHtml(activeConversation?.peerDid ?? '')}" placeholder="Recipient DID (e.g. did:sonaraim:bob)" required />
      <input type="text" name="text" placeholder="Type a message" required />
      <button id="send-message-button" type="submit">Send</button>
    </form>
  </section>`;

  const serviceListItems = cards.length
    ? cards
        .map((card) => {
          const isActive = activeCard && card.title === activeCard.title;
          const href = inboxHref({ tab: 'empresas', mailboxId, card: card.title });
          const tenantName = displayNameForDid(card.tenantDid);
          return `<li>
            <a class="wa-item${isActive ? ' active' : ''}" href="${escapeHtml(href)}">
              <div class="wa-avatar" style="background:${escapeHtml(avatarColorFor(card.tenantDid))}">${escapeHtml(initialsFor(tenantName))}</div>
              <div class="wa-item-body">
                <div class="wa-item-top"><span class="wa-item-name">${escapeHtml(tenantName)}</span></div>
                <div class="wa-item-preview">${escapeHtml(card.title)}</div>
                <div class="wa-item-did">${escapeHtml(card.tenantDid)}</div>
              </div>
            </a>
          </li>`;
        })
        .join('')
    : '';

  const serviceListHtml = `<aside class="wa-list"${tab === 'empresas' ? '' : ' hidden'}>
    <h2 class="wa-list-head" id="services-stream">Verified Services · Empresas</h2>
    <ul class="wa-items">${serviceListItems}</ul>
    ${companionHtml(pairingSession, linkedPhone)}
  </aside>`;

  const receiptHtml = revocationReceipt
    ? `<div class="wa-status" role="status" aria-live="polite"><strong>Consent revoked for</strong> <code>${escapeHtml(revocationReceipt.tenantDid)}</code> at <code>${escapeHtml(revocationReceipt.revokedAt)}</code></div>`
    : '';

  const cardsHtml = cards.length
    ? cards.map((card) => renderServiceCard(card)).join('')
    : '<p class="wa-empty">No verified service cards yet — no consented did:web service has sent a card.</p>';

  const servicesRefreshHref = inboxHref({ tab: 'empresas', mailboxId, card: activeCard?.title ?? '' });

  const servicesPaneHtml = `<section class="wa-chat services" aria-labelledby="services-stream"${tab === 'empresas' ? '' : ' hidden'}>
    <header class="wa-chat-head">
      ${
        activeCard
          ? `<div class="wa-avatar" style="background:${escapeHtml(avatarColorFor(activeCard.tenantDid))}">${escapeHtml(initialsFor(displayNameForDid(activeCard.tenantDid)))}</div>
             <div>
               <div class="wa-chat-name">${escapeHtml(displayNameForDid(activeCard.tenantDid))}</div>
               <div class="wa-chat-sub">${escapeHtml(activeCard.tenantDid)} · verified business</div>
             </div>`
          : '<div><div class="wa-chat-name">No business selected</div><div class="wa-chat-sub">Verified did:web services appear here</div></div>'
      }
      <a id="refresh-services" class="wa-refresh" href="${escapeHtml(servicesRefreshHref)}" title="Refresh Mailbox" aria-label="Refresh Mailbox">↻</a>
    </header>
    ${receiptHtml}
    <div class="wa-messages">${cardsHtml}</div>
  </section>`;

  const contentHtml = `${appBarHtml}
  <div class="wa-layout">
    ${chatListHtml}
    ${chatPaneHtml}
    ${serviceListHtml}
    ${servicesPaneHtml}
  </div>`;

  return renderChatShell({ title: 'Sonaraim Dual Inbox', contentHtml });
}

/**
 * Renders the compact companion-device pairing footer.
 *
 * @param {{pairingCode: string, pairingUri: string}|null} pairingSession - Active pairing session.
 * @param {string|null} linkedPhone - Linked E.164 phone.
 * @returns {string} Footer HTML.
 */
function companionHtml(pairingSession, linkedPhone) {
  const phoneHtml = linkedPhone
    ? `<p>Linked Phone: <code>${escapeHtml(linkedPhone)}</code></p>`
    : '';
  const pairingHtml = pairingSession
    ? `<p>Active 6-digit code: <strong><code>${escapeHtml(pairingSession.pairingCode)}</code></strong></p>`
    : `<form method="POST" action="/auth/devices/pair">
        <input type="hidden" name="userDid" value="${escapeHtml(linkedPhone ? `did:sonaraim:${linkedPhone}` : 'did:sonaraim:user')}" />
        <button type="submit">Generate 6-Digit Code</button>
      </form>`;
  return `<div class="wa-foot">
    <h3>Link Companion Device (6-digit code)</h3>
    ${pairingHtml}
    ${phoneHtml}
  </div>`;
}
