/**
 * @fileoverview Pure helpers that turn `sonaraim-node` relay envelopes into the WhatsApp-style
 * Dual Inbox model: personal conversations (incoming + outgoing bubbles) and verified service
 * cards, with human display names derived from DIDs.
 */

const AVATAR_COLORS = [
  '#00a884',
  '#128c7e',
  '#34b7f1',
  '#7f66ff',
  '#ff8a65',
  '#e91e63',
  '#0088cc',
  '#f6a821',
];

/**
 * Derives a human display name from a DID.
 *
 * @param {string} did - DID identifier (`did:sonaraim:...` or `did:web:...`).
 * @returns {string} Display name.
 */
export function displayNameForDid(did) {
  const clean = String(did ?? '').trim();
  if (!clean) return 'Unknown';
  if (clean.startsWith('did:web:')) {
    const host = clean.slice('did:web:'.length).split(':')[0];
    const label = host.split('.')[0];
    return label ? label.charAt(0).toUpperCase() + label.slice(1) : host;
  }
  if (clean.startsWith('did:sonaraim:')) {
    const local = clean.slice('did:sonaraim:'.length).trim();
    if (!local) return 'Unknown';
    if (local.startsWith('+')) return local;
    const base = local.split(/[-_.]/)[0] || local;
    return base.charAt(0).toUpperCase() + base.slice(1);
  }
  return clean;
}

/**
 * Returns up to two uppercase initials for an avatar.
 *
 * @param {string} name - Display name.
 * @returns {string} Initials.
 */
export function initialsFor(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/**
 * Deterministically picks an avatar colour for a DID.
 *
 * @param {string} did - DID identifier.
 * @returns {string} CSS colour.
 */
export function avatarColorFor(did) {
  const clean = String(did ?? '');
  let hash = 0;
  for (let index = 0; index < clean.length; index += 1) {
    hash = (hash * 31 + clean.charCodeAt(index)) % 100000;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

/**
 * Formats an ISO timestamp as a `HH:MM` UTC clock label.
 *
 * @param {string} iso - ISO 8601 timestamp.
 * @returns {string} Clock label, or an empty string when unparsable.
 */
export function formatClock(iso) {
  const clean = String(iso ?? '').trim();
  if (!clean) return '';
  const date = new Date(clean);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')}`;
}

/**
 * Splits relay envelopes into personal messages and verified service cards.
 *
 * @param {Array<Record<string, any>>} envelopes - Envelopes returned by the node relay.
 * @param {string} defaultMerchantDid - Fallback tenant DID for cards without one.
 * @returns {{ personalEnvelopes: Array<Record<string, any>>, serviceCards: Array<Record<string, any>> }}
 */
export function classifyEnvelopes(envelopes, defaultMerchantDid = 'did:web:clinic.example.com') {
  const personalEnvelopes = [];
  const serviceCards = [];

  for (const env of Array.isArray(envelopes) ? envelopes : []) {
    const payload = env?.decodedPayload && typeof env.decodedPayload === 'object' ? env.decodedPayload : null;
    const cardObj = payload?.card && typeof payload.card === 'object' ? payload.card : null;
    const cardTitle = payload?.title ?? payload?.cardTitle ?? cardObj?.title;
    const cardTenant =
      payload?.tenantDid ?? payload?.tenant_did ?? cardObj?.tenant_did ?? cardObj?.tenantDid;

    if (payload && (cardTenant || cardTitle)) {
      const rawActions = Array.isArray(payload.actions)
        ? payload.actions
        : Array.isArray(cardObj?.actions)
          ? cardObj.actions.map((a) => (typeof a === 'string' ? a : a?.label)).filter(Boolean)
          : payload.actionLabel
            ? [String(payload.actionLabel)]
            : ['View'];
      serviceCards.push({
        tenantDid: String(cardTenant || defaultMerchantDid),
        title: String(cardTitle || 'Verified Service Card'),
        actions: rawActions.length > 0 ? rawActions : ['View'],
        clipToken: payload.clipToken,
      });
      continue;
    }

    personalEnvelopes.push(env);
  }

  return { personalEnvelopes, serviceCards };
}

/**
 * Groups personal envelopes into per-peer conversations with incoming/outgoing direction.
 *
 * @param {Array<Record<string, any>>} envelopes - Personal envelopes.
 * @param {string} selfDid - DID of the mailbox owner.
 * @returns {Array<{ peerDid: string, displayName: string, messages: Array<Record<string, any>>, lastAt: string, lastText: string }>}
 */
export function groupConversations(envelopes, selfDid) {
  const self = String(selfDid ?? '').trim();
  /** @type {Map<string, { peerDid: string, displayName: string, messages: Array<Record<string, any>>, lastAt: string, lastText: string }>} */
  const byPeer = new Map();

  for (const env of Array.isArray(envelopes) ? envelopes : []) {
    const payload = env?.decodedPayload && typeof env.decodedPayload === 'object' ? env.decodedPayload : null;
    const senderDid = String(payload?.senderDid ?? env?.sender_did ?? env?.senderDid ?? '').trim();
    const recipientDid = String(
      payload?.recipientDid ?? env?.recipient_did ?? env?.recipientDid ?? ''
    ).trim();
    const text = String(
      payload?.text ?? env?.preview ?? env?.ciphertext_b64 ?? env?.envelope_id ?? ''
    ).trim();
    if (!text) continue;

    const outgoing = Boolean(self && senderDid && senderDid === self);
    const peerDid = outgoing ? recipientDid : senderDid || 'did:sonaraim:peer';
    if (!peerDid) continue;

    const entry = byPeer.get(peerDid) ?? {
      peerDid,
      displayName: displayNameForDid(peerDid),
      messages: [],
      lastAt: '',
      lastText: '',
    };
    const mediaPointer =
      payload?.mediaPointer && typeof payload.mediaPointer === 'object' ? payload.mediaPointer : null;
    entry.messages.push({
      text,
      sentAt: String(payload?.sentAt ?? env?.queued_at ?? env?.created_at ?? ''),
      outgoing,
      ...(mediaPointer ? { mediaPointer } : {}),
    });
    byPeer.set(peerDid, entry);
  }

  const conversations = [...byPeer.values()];
  for (const conversation of conversations) {
    conversation.messages.sort((a, b) => String(a.sentAt).localeCompare(String(b.sentAt)));
    const last = conversation.messages[conversation.messages.length - 1];
    conversation.lastAt = String(last?.sentAt ?? '');
    conversation.lastText = String(last?.text ?? '');
  }
  conversations.sort((a, b) => String(b.lastAt).localeCompare(String(a.lastAt)));
  return conversations;
}
