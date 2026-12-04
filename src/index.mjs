/**
 * @fileoverview SonarAIM Client Core SDK entry point.
 * Re-exports the Dual Inbox router, Zero-HTML Declarative Card renderer,
 * Passkey WebAuthn PRF Zero-Knowledge Vault, Passkey Session manager,
 * PSI Contact Discovery / LiveKit token helper, Node relay client, and
 * E.164 phone pairing / mobile PWA modules.
 */

export {
  resolveInboxConfig,
  DualInboxRouter,
} from './dualInbox.mjs';

export {
  resolveCardConfig,
  canonicalizeJson,
  verifyCardSignature,
  renderDeclarativeCard,
  createSignedCardAction,
} from './cardRenderer.mjs';

export {
  resolveVaultConfig,
  deriveVaultKey,
  encryptVaultBlob,
  decryptVaultBlob,
} from './zkVault.mjs';

export { renderInboxView } from './ui/inboxView.mjs';
export { renderPasskeyLoginView } from './ui/passkeyLoginView.mjs';
export { renderInstantClipView } from './ui/instantClipView.mjs';
export { escapeHtml, renderAppShell } from './ui/htmlUtils.mjs';
export { renderChatShell } from './ui/chatShell.mjs';
export {
  displayNameForDid,
  initialsFor,
  avatarColorFor,
  formatClock,
  classifyEnvelopes,
  groupConversations,
} from './inboxModel.mjs';

export {
  blindContactIdentifier,
  intersectDiscoveredContacts,
  discoverContactsViaNode,
  createLiveKitRoomToken,
} from './contactDiscovery.mjs';

export {
  fetchMailboxEnvelopes,
  sendP2pEnvelopeToNode,
} from './nodeClient.mjs';

export {
  normalizeE164Phone,
  registerPhoneIdentityOnNode,
  createDevicePairingSession,
  verifyDevicePairingCode,
  buildPwaManifest,
} from './phonePairing.mjs';

export { createPairingAttemptLimiter } from './pairingRateLimit.mjs';

export {
  resolveRpId,
  resolveOrigin,
  createPasskeyChallenge,
  verifyPasskeyAssertionAndIssueSession,
} from './passkeySession.mjs';

export { mintSessionCookie, verifyAppSessionCookie } from './sessionCookie.mjs';

export { isVerifiedWebService, handleDirectoryRoutes } from './directoryRoutes.mjs';

export { deriveServerVaultKey, handleVaultRoutes } from './vaultRoutes.mjs';

export { registerPasskeyCredential } from './passkeyRegistration.mjs';

export {
  decodeB64urlStrict,
  decodeCborItem,
  parseAttestationObject,
  parseAuthenticatorData,
  extractEd25519KeyFromCose,
} from './webauthnCose.mjs';

export {
  createAppRequestHandler,
  startAppTestServer,
} from './server.mjs';
