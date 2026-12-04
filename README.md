# SonarAIM Client Application (`sonaraim-app`)

> Sovereign Cross-Platform Messaging Client with Dual Inbox Isolation, Zero-HTML Declarative Cards, React Native Mobile App, and Passkey Zero-Knowledge Vault.

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Stack: React Native + Expo](https://img.shields.io/badge/Stack-React%20Native%20%2B%20Expo%2051-61DAFB.svg?logo=react&logoColor=black)](mobile/package.json)
[![Calling: LiveKit Meet fallback (external app)](https://img.shields.io/badge/Calling-LiveKit%20Meet%20fallback-yellow.svg)](mobile/README.md)
[![Isolation: Dual Inbox Architecture](https://img.shields.io/badge/Isolation-Dual%20Inbox%20Architecture-purple.svg)](src/dualInbox.mjs)
[![Identity: Passkey WebAuthn PRF](https://img.shields.io/badge/Identity-Passkey%20WebAuthn%20PRF-orange.svg)](src/zkVault.mjs)

`sonaraim-app` (`@sonaraim/app`) is the core client runtime for the **SonarAIM** ecosystem. It powers Desktop (Tauri), Mobile (React Native / Expo for iOS and Android), and Progressive Web App (PWA) / App Clip experiences. It enforces cryptographic separation between human peer-to-peer conversations and verified business services while ensuring portable, end-to-end encrypted state backups across operating systems.

---

## 🧭 What this service does

- **Does**: run the client — Passkey (WebAuthn) login, the WhatsApp-style Dual Inbox with `Chats` for personal `did:sonaraim:` conversations and `Empresas` for verified `did:web` services, message dispatch to the node relay, signed Zero-HTML cards, one-tap consent revocation with a signed receipt, Instant Clip for un-onboarded recipients, and the React Native mobile app.
- **Does not**: store plaintext on the server, execute HTML or scripts from businesses, or mix business cards into personal chats.
- **Talks to**: `sonaraim-node` (relay mailboxes, PSI, media presigning), `sonaraim-b2b` (card actions), and LiveKit for calls.

**Ecosystem**: [Coordinator `alfonsodg/sonaraim`](https://github.com/alfonsodg/sonaraim) · [`sonaraim-protocol`](https://github.com/alfonsodg/sonaraim-protocol) · [`sonaraim-node`](https://github.com/alfonsodg/sonaraim-node) · [`sonaraim-b2b`](https://github.com/alfonsodg/sonaraim-b2b) · [`sonaraim-admin`](https://github.com/alfonsodg/sonaraim-admin) · [`sonaraim-app`](https://github.com/alfonsodg/sonaraim-app)
**Live endpoint**: [`https://sonaraim.apulab.info`](https://sonaraim.apulab.info/login) and the federated second client [`https://sonaraim.apulab.info:8443`](https://sonaraim.apulab.info:8443/login).
**Docs**: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/CONFIGURATION.md](docs/CONFIGURATION.md) · [docs/DIAGRAMS.md](docs/DIAGRAMS.md)

---

## ⚡ Core Capabilities

- **Dual Inbox Architecture (`src/dualInbox.mjs`)**: Cryptographically segregates incoming IETF MLS (RFC 9420) envelopes into two strictly isolated streams:
  - `PERSONAL`: Sovereign human-to-human conversations authenticated via `did:sonaraim:` decentralized identifiers.
  - `SERVICES`: Verified institutional and merchant interactions authenticated via `did:web:` DNS/TLS identity and gated by explicit, revocable `ConsentToken` grants.
- **Zero-HTML Declarative Card Engine (`src/cardRenderer.mjs`, `mobile/src/cardValidator.js`)**: Eliminates WebView, HTML, CSS, and script injection surfaces by parsing cryptographically signed (`Ed25519`) declarative JSON schemas into native view trees and emitting signed user action intents.
- **Passkey WebAuthn PRF Zero-Knowledge Vault (`src/zkVault.mjs`)**: Derives 256-bit symmetric keys from hardware-backed Passkey WebAuthn `prf` extension outputs via domain-separated HKDF, encrypting MLS ratchet state and history snapshots with authenticated `AES-256-GCM`.
- **E.164 Phone Identity & Companion Device Pairing (`src/phonePairing.mjs`)**: Supports WhatsApp-like onboarding via international phone numbers (`+...`), HMAC-blinded identity pseudonymization, and 6-digit / QR pairing sessions (`sonaraim://pair?...`) linking desktop or web companion clients.
- **LiveKit Encrypted Calling (`src/contactDiscovery.mjs`, `mobile/src/screens/CallsScreen.js`, `mobile/src/callControlsLogic.js`)**: Encrypted room token issuance via `/api/calls/token`, opened in the external LiveKit Meet app (honest fallback; no in-app WebRTC engine embedded — see `mobile/README.md` and issue #29).
- **E2EE Multimedia Crypto & Catalogs (`mobile/src/mediaCrypto.js`)**: Client-side AES-256-GCM encryption and decryption for media attachments, canonical media pointer generation, presigned S3/MinIO upload requests, emoji and sticker catalogs, and filtered GIF search.
- **MLS Group Chats & Ratchet Management (`mobile/src/groupManager.js`)**: Ratcheted group messaging with epoch progression, forward secrecy, and key re-generation when adding or removing group members.
- **WhatsApp-Parity Chat Interactions (`mobile/src/chatFeatures.js`)**: Emoji reactions toggling with aggregated counts, quote replies referencing original messages, delivery/read receipts (`sent` -> `delivered` -> `read`), and ephemeral typing indicator signals.
- **24-Hour Ephemeral Status & Stories (`mobile/src/statusStore.js`)**: Ephemeral 24h status timeline with automatic TTL expiration (`DEFAULT_STATUS_TTL_SECONDS = 86400`), blind push wake token derivation, and silent push registration on the node relay.
- **Native Hardware Bridges & Expo Modules (`mobile/src/nativeDeviceBridge.js`)**: Modular wrappers connecting native device capabilities:
  - `expo-image-picker`: Camera and photo library asset picker.
  - `expo-av`: Voice note audio recording lifecycle.
  - `expo-notifications`: OS push notification token acquisition.
  - `expo-secure-store`: Hardware-backed secure storage for private identity credentials.
- **EAS Native Build Automation (`mobile/eas.json`)**: Pre-configured build profiles (`development`, `preview`, `production`) for Expo Application Services (EAS) to compile native Android (AAB/APK) and iOS (IPA) release packages.
- **Installable Mobile PWA (`src/phonePairing.mjs`)**: Standalone Progressive Web App manifest served at `/manifest.webmanifest`.
- **React Native (Expo) Mobile App (`mobile/`)**: Full-featured sovereign mobile application for iOS and Android featuring Dual Inbox stream switching, WhatsApp-parity chat, native card actions, and encrypted call rooms.
- **WhatsApp-Style Web Client (`src/ui/chatShell.mjs`, `src/ui/inboxView.mjs`, `src/inboxModel.mjs`)**: Server-rendered Dual Inbox with a conversation list, incoming/outgoing bubbles, delivery ticks, and a compose bar. The `Chats` tab carries the personal `did:sonaraim:` stream and the `Empresas` tab carries verified `did:web` services with its own violet identity (`VERIFIED BUSINESS · did:web` chip), so a business card can never be mistaken for a personal message. Consent revocation is one tap, returns a signed receipt, and leaves the personal mailbox intact.

---

## 📸 Screenshots

Captured from the live deployment with the coordinator's `tests/e2e/capture-app-screenshots.mjs`. The conversation is a
real federated exchange between two relay nodes and the card is a real signed `did:web` card — the inbox never renders
invented content.

| Chats (desktop) | Chats (phone width) | Empresas (verified business) | Instant Clip |
| :---: | :---: | :---: | :---: |
| ![Chats at desktop width](docs/images/app-inbox-desktop.png) | ![Chats at phone width](docs/images/app-inbox-mobile.png) | ![Empresas verified business](docs/images/app-empresas.png) | ![Instant Clip Smart Fallback](docs/images/app-instant-clip.png) |

---

## 🏗️ Cross-Platform Client Architecture

The following ASCII diagram illustrates the segregation between personal and verified business streams, Passkey key derivation, and media pipelines:

```text
+-----------------------------------------------------------------------------------+
|                        SONARAIM CLIENT APP ARCHITECTURE                           |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|  [Mobile User - iOS/Android]        [Desktop Companion]         [Instant Web Clip]|
|  - React Native / Expo SDK 51       - Tauri / WebApp Companion  - Zero-install    |
|  - Biometric Passkey WebAuthn       - 6-digit session pairing   - Rich Card view  |
|            |                                |                           |         |
|            v                                v                           v         |
|  +-----------------------------------------------------------------------------+  |
|  |                 CROSS-PLATFORM CLIENT RUNTIME (@sonaraim/app)               |  |
|  +-------------------------------------+---------------------------------------+  |
|                                        |                                          |
|                +-----------------------+----------------------+                   |
|                |                                              |                   |
|                v                                              v                   |
|  +---------------------------+              +----------------------------------+  |
|  |   DUAL INBOX CONTROLLER   |              |   ZERO-HTML CARD RENDERER        |  |
|  |     (dualInbox.mjs)       |              |  (cardRenderer.mjs, validator)   |  |
|  |                           |              |                                  |  |
|  | [PERSONAL INBOX]          |              | * Pure native declarative views  |  |
|  | - P2P friends & family    |              | * Zero-WebView / Zero-XSS vector |  |
|  | - did:sonaraim identities |              | * Ed25519 signature verification |  |
|  |                           |              | * Signed user action dispatch    |  |
|  | [SERVICES INBOX]          |              +-----------------+----------------+  |
|  | - Verified did:web brands |                                |                   |
|  | - Gated by ConsentToken   |                                |                   |
|  +-------------+-------------+                                |                   |
|                |                                              |                   |
|                +-----------------------+----------------------+                   |
|                                        |                                          |
|                                        v                                          |
|  +-----------------------------------------------------------------------------+  |
|  |                  SECURITY & REAL-TIME MULTIMEDIA ENGINE                     |  |
|  |  - Passkey WebAuthn PRF Zero-Knowledge Vault (zkVault.mjs: HKDF -> AES-GCM) |  |
|  |  - MLS Group Ratchet Manager with forward secrecy (groupManager.js)        |  |
|  |  - Client-Side AES-256-GCM Media Crypto & S3 Presigned Upload (mediaCrypto)|  |
|  |  - LiveKit Meet fallback: token issuance + external app (callControlsLogic.js UI state) |  |
|  |  - WhatsApp Parity: Reactions, Quotes, Receipts, 24h Status (chatFeatures)  |  |
|  +-------------------------------------+---------------------------------------+  |
|                                        |                                          |
|                                        v Envelopes & PSI                          |
|                       +----------------------------------+                        |
|                       |          sonaraim-node           |                        |
|                       |    (P2P Store-and-Forward Mesh)  |                        |
|                       +----------------------------------+                        |
|                                                                                   |
+-----------------------------------------------------------------------------------+
```

> [!NOTE]
> For full Mermaid sequence diagrams of Passkey derivation, Dual Inbox routing, and LiveKit WebRTC signaling, see [docs/DIAGRAMS.md](docs/DIAGRAMS.md).

---

## 📊 HTTP API Endpoints

The core web runtime (`src/server.mjs`) exposes the following endpoints:

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/health` | `GET` | Health check probe returning service status and timestamp |
| `/metrics` | `GET` | Prometheus metrics |
| `/login` | `GET` | Passkey WebAuthn sign-in view |
| `/manifest.webmanifest` | `GET` | W3C Web App Manifest for mobile PWA installation |
| `/auth/phone/register` | `POST` | E.164 phone registration and blinded token issuance |
| `/auth/devices/pair` | `POST` | 6-digit numeric companion device pairing session creation and redemption |
| `/auth/passkey/challenge` | `POST` | WebAuthn authentication challenge generation |
| `/auth/passkey/verify` | `POST` | WebAuthn assertion verification and session cookie issuance |
| `/auth/passkey/register/challenge` | `POST` | WebAuthn registration challenge for a new Passkey |
| `/auth/passkey/register` | `POST` | Passkey registration with COSE Ed25519 attestation verification |
| `/inbox` | `GET` | Protected Dual Inbox view (`?tab=chats` personal stream, `?tab=empresas` verified services) |
| `/inbox/messages` | `POST` | Outgoing encrypted P2P message dispatch to Node relay |
| `/inbox/consent/revoke` | `POST` | One-tap consent revocation returning a signed receipt and preserving the personal mailbox |
| `/directory` | `GET` | Verified `did:web` service directory |
| `/c/{token}` | `GET` | Instant Clip card for un-onboarded recipients |
| `/c/{token}/act` | `POST` | Instant Clip action submission |
| `/api/calls/token` | `POST` | LiveKit encrypted room token minting |
| `/api/contacts/discover` | `POST` | Blinded identifier Private Set Intersection (PSI) contact discovery |
| `/api/mailbox/{mailboxId}` | `GET` | Mailbox envelopes retrieval |
| `/api/vault/seal` | `POST` | Server-side sealing of state with the session-derived vault key |
| `/api/vault/open` | `POST` | Server-side opening of sealed state |

---

## 🧩 Repository Structure

```text
sonaraim-app/
├── docs/
│   ├── ARCHITECTURE.md      # Client system design and ASCII data flows
│   ├── CONFIGURATION.md     # Environment variable reference
│   ├── DIAGRAMS.md          # Mermaid sequence and state diagrams
│   └── STANDARDS.md         # Coding, testing, and security standards
├── mobile/                  # React Native (Expo) Mobile Application
│   ├── app.json             # Expo mobile manifest & bundle configuration
│   ├── App.js               # Mobile root entrypoint
│   ├── eas.json             # EAS native build profiles (dev, preview, prod)
│   ├── package.json         # Mobile dependencies and test scripts
│   ├── src/
│   │   ├── apiClient.js     # HTTP client for app web & node endpoints
│   │   ├── AppShell.js      # Bottom tab navigation & identity state
│   │   ├── callControlsLogic.js # In-app call control logic (mic, cam, speaker)
│   │   ├── cardValidator.js # Zero-HTML declarative card validator
│   │   ├── chatFeatures.js  # Reactions, quote replies, typing, and receipts
│   │   ├── components/      # UI components (MediaComposer, CallControls, etc.)
│   │   ├── config.js        # Mobile environment configuration resolver
│   │   ├── groupManager.js  # MLS ratcheted group chat manager
│   │   ├── mediaCrypto.js   # AES-256-GCM media crypto & catalog helpers
│   │   ├── nativeDeviceBridge.js # Hardware bridges (picker, audio, push, vault)
│   │   ├── screens/         # Activation, Calls, Groups, Inbox, Status screens
│   │   ├── statusStore.js   # 24h status timeline and blind push tokens
│   │   └── styles/          # Modular component styles
│   └── tests/
│       ├── calls.test.mjs
│       ├── mobile.test.mjs
│       ├── nativeBridge.test.mjs
│       └── whatsappParity.test.mjs
├── samples/
│   └── .env.example         # Sample environment configuration
├── src/                     # Core Web & PWA Server Engine
│   ├── apiRoutes.mjs        # Passkey, discovery, and message endpoints
│   ├── cardRenderer.mjs     # Zero-HTML declarative card parser & Ed25519 verifier
│   ├── clipRoutes.mjs       # Instant Clip views, actions, and consent revocation
│   ├── contactDiscovery.mjs # PSI contact discovery & LiveKit token issuance
│   ├── directoryRoutes.mjs  # Verified did:web service directory
│   ├── dualInbox.mjs        # PERSONAL vs SERVICES router & ConsentToken manager
│   ├── inboxModel.mjs       # Conversation grouping, stream classification, display names
│   ├── index.mjs            # Core package entry point
│   ├── main.mjs             # Server bootstrap
│   ├── nodeClient.mjs       # Upstream node relay HTTP client
│   ├── pairingRateLimit.mjs # Companion pairing rate limiting
│   ├── passkeyRegistration.mjs # Passkey registration ceremony
│   ├── passkeyRoutes.mjs    # Passkey challenge/verify/register routes
│   ├── passkeySession.mjs   # WebAuthn challenge & session verification
│   ├── phonePairing.mjs     # Phone normalization, 6-digit pairing, and PWA manifest
│   ├── server.mjs           # HTTP server and route dispatcher
│   ├── sessionCookie.mjs    # Signed session cookie helpers
│   ├── staticRoutes.mjs     # Static asset serving (icons, service worker, manifest)
│   ├── vaultRoutes.mjs      # Server-side vault seal/open endpoints
│   ├── webauthnCose.mjs     # COSE Ed25519 attestation parsing and verification
│   ├── zkVault.mjs          # Passkey WebAuthn PRF key derivation & AES-256-GCM vault
│   └── ui/                  # Server-rendered views
│       ├── chatShell.mjs    # WhatsApp-style document shell (app bar, two panes, bubbles)
│       ├── htmlUtils.mjs    # HTML escaping helpers
│       ├── inboxView.mjs    # Dual Inbox view (Chats / Empresas tabs, cards, revocation)
│       ├── instantClipView.mjs # Instant Clip card view
│       └── passkeyLoginView.mjs # Passkey sign-in view
├── tests/
│   └── app.test.mjs         # Automated node:test verification suite
├── Dockerfile               # Multi-stage build and minimal runtime container
├── LICENSE                  # Apache 2.0 Open Source License
├── CONTRIBUTING.md          # Contribution guidelines
├── CODE_OF_CONDUCT.md       # Contributor Covenant Code of Conduct
├── SECURITY.md              # Security vulnerability reporting policy
├── package.json             # Node.js ESM package manifest
└── README.md                # Project overview and quickstart
```

---

## 🚀 Quickstart

### Prerequisites

- Node.js `>= 20.0.0` (latest stable LTS recommended)

### Run Core Client Verification Suite

```bash
npm test
```

### Run Mobile App Verification Suite

```bash
cd mobile
npm test
```

### Launch React Native Mobile App (Expo)

```bash
cd mobile
npx expo start
```

### Build Native Mobile App Bundles (EAS)

```bash
cd mobile
npm run build:android    # eas build --platform android --profile production (AAB)
npm run build:ios        # eas build --platform ios --profile production (IPA)
```

---

## 📄 Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [System Diagrams](docs/DIAGRAMS.md)
- [Configuration Guide](docs/CONFIGURATION.md)
- [Engineering Standards](docs/STANDARDS.md)
- [Contributing Guide](CONTRIBUTING.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security Policy](SECURITY.md)

---

## 📜 License

Copyright 2026 Sonaraim Contributors. Licensed under the [Apache License, Version 2.0](LICENSE).
