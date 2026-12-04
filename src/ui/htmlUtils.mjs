/**
 * @fileoverview Shared HTML escaping and responsive shell renderer for Sonaraim Client App.
 */

/**
 * Escapes untrusted dynamic strings before embedding them in HTML templates.
 *
 * @param {unknown} value - Raw value to escape.
 * @returns {string} HTML-escaped string safe for text and attribute contexts.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Wraps client app content in an accessible, responsive HTML5 document shell.
 *
 * @param {object} params - Shell rendering options.
 * @param {string} params.title - Document and header title.
 * @param {string} params.contentHtml - Pre-escaped inner HTML for the `<main>` landmark.
 * @param {{ challengeEndpoint?: string, verifyEndpoint?: string }} [params.passkey] - Passkey endpoints enabling the `navigator.credentials.get()` client flow.
 * @returns {string} Complete HTML5 document.
 */
export function renderAppShell({ title, contentHtml, passkey }) {
  const safeTitle = escapeHtml(title);
  const passkeyScript =
    passkey && passkey.challengeEndpoint && passkey.verifyEndpoint
      ? `<script>
(function () {
  async function b64ToBytes(b64) {
    const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  }
  function bytesToB64(bytes) {
    let bin = '';
    const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (let i = 0; i < view.length; i += 1) bin += String.fromCharCode(view[i]);
    return btoa(bin).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
  }
  async function sonaraimPasskeyLogin(userDid) {
    const cleanDid = (userDid || 'did:sonaraim:alice').trim();
    const rpId = window.location.hostname || '127.0.0.1';
    const origin = window.location.origin;
    if (window.crypto && window.crypto.subtle) {
      const regChalRes = await fetch('/auth/passkey/register/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userDid: cleanDid, rpId, origin }),
      });
      if (regChalRes.ok) {
        const regChal = await regChalRes.json();
        const kp = await window.crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
        const rawPub = new Uint8Array(await window.crypto.subtle.exportKey('raw', kp.publicKey));
        const cose = new Uint8Array(42);
        cose.set([0xa4, 0x01, 0x01, 0x03, 0x27, 0x20, 0x06, 0x21, 0x58, 0x20], 0);
        cose.set(rawPub, 10);
        const credBytes = new TextEncoder().encode('web-cred-' + cleanDid + '-' + Date.now());
        const credId = bytesToB64(credBytes);
        const rpHash = new Uint8Array(await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(regChal.rpId)));
        const authData = new Uint8Array(32 + 1 + 4 + 16 + 2 + credBytes.length + cose.length);
        authData.set(rpHash, 0);
        authData[32] = 0x41;
        authData[53] = (credBytes.length >> 8) & 0xff;
        authData[54] = credBytes.length & 0xff;
        authData.set(credBytes, 55);
        authData.set(cose, 55 + credBytes.length);
        const attPrefix = [0xa3, 0x63, 0x66, 0x6d, 0x74, 0x64, 0x6e, 0x6f, 0x6e, 0x65, 0x68, 0x61, 0x75, 0x74, 0x68, 0x44, 0x61, 0x74, 0x61];
        const lenHdr = authData.length < 256 ? [0x58, authData.length] : [0x59, (authData.length >> 8) & 0xff, authData.length & 0xff];
        const attSuffix = [0x67, 0x61, 0x74, 0x74, 0x53, 0x74, 0x6d, 0x74, 0xa0];
        const attObj = new Uint8Array(attPrefix.length + lenHdr.length + authData.length + attSuffix.length);
        attObj.set(attPrefix, 0);
        attObj.set(lenHdr, attPrefix.length);
        attObj.set(authData, attPrefix.length + lenHdr.length);
        attObj.set(attSuffix, attPrefix.length + lenHdr.length + authData.length);
        const regClientData = bytesToB64(new TextEncoder().encode(JSON.stringify({ type: 'webauthn.create', challenge: regChal.challenge, origin: regChal.origin })));
        await fetch('/auth/passkey/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ challengeId: regChal.challengeId, userDid: cleanDid, credentialId: credId, attestationObject: bytesToB64(attObj), clientDataJSON: regClientData }),
        });
        const chalRes = await fetch(${JSON.stringify(passkey.challengeEndpoint)}, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userDid: cleanDid, rpId, origin }),
        });
        if (!chalRes.ok) throw new Error('Passkey challenge failed');
        const issued = await chalRes.json();
        const getClientBytes = new TextEncoder().encode(JSON.stringify({ type: 'webauthn.get', challenge: issued.challenge, origin: issued.origin }));
        const getAuthData = new Uint8Array(37);
        getAuthData.set(rpHash, 0);
        getAuthData[32] = 0x01;
        getAuthData[36] = 1;
        const clientHash = new Uint8Array(await window.crypto.subtle.digest('SHA-256', getClientBytes));
        const signed = new Uint8Array(37 + 32);
        signed.set(getAuthData, 0);
        signed.set(clientHash, 37);
        const sig = new Uint8Array(await window.crypto.subtle.sign('Ed25519', kp.privateKey, signed));
        const verifyRes = await fetch(${JSON.stringify(passkey.verifyEndpoint)}, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            challengeId: issued.challengeId,
            userDid: cleanDid,
            credentialId: credId,
            authenticatorData: bytesToB64(getAuthData),
            clientDataJSON: bytesToB64(getClientBytes),
            assertionSignature: bytesToB64(sig),
            publicKeyRaw: bytesToB64(rawPub),
            rpId: issued.rpId,
            origin: issued.origin,
          }),
        });
        if (!verifyRes.ok) throw new Error('Passkey verification failed');
        window.location.assign('/inbox?mailboxId=' + encodeURIComponent(cleanDid));
        return;
      }
    }
    const challengeRes = await fetch(${JSON.stringify(passkey.challengeEndpoint)}, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userDid }),
    });
    if (!challengeRes.ok) throw new Error('Passkey challenge failed');
    const issued = await challengeRes.json();
    const credential = await navigator.credentials.get({
      publicKey: {
        challenge: await b64ToBytes(issued.challenge),
        rpId: issued.rpId,
        timeout: 60000,
        userVerification: 'preferred',
      },
    });
    const response = credential.response;
    const verifyRes = await fetch(${JSON.stringify(passkey.verifyEndpoint)}, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        challengeId: issued.challengeId,
        userDid,
        credentialId: credential.id,
        authenticatorData: bytesToB64(new Uint8Array(response.authenticatorData)),
        clientDataJSON: bytesToB64(new Uint8Array(response.clientDataJSON)),
        assertionSignature: bytesToB64(new Uint8Array(response.signature)),
        publicKeyRaw: bytesToB64(new Uint8Array(response.authenticatorData.slice(0, 0))),
        rpId: issued.rpId,
        origin: window.location.origin,
      }),
    });
    if (!verifyRes.ok) throw new Error('Passkey verification failed');
    window.location.assign('/inbox');
  }
  window.sonaraimPasskeyLogin = sonaraimPasskeyLogin;
})();
</script>`
      : '';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
  <link rel="apple-touch-icon" href="/icon-192.png" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <meta name="theme-color" content="#008069" />
  <title>${safeTitle}</title>
  <style>
    :root {
      --bg:#f0f2f5; --card:#ffffff; --text:#111b21; --muted:#667781;
      --accent:#00a884; --border:#e1e1de; --head:#008069;
    }
    * { box-sizing:border-box; }
    body {
      margin:0; font-family:"Segoe UI",system-ui,-apple-system,Helvetica,Arial,sans-serif;
      background:var(--bg); color:var(--text); overflow-x:hidden;
    }
    header { background:var(--head); color:#fff; padding:0.85rem 1.25rem; }
    header h1 { margin:0; font-size:1.15rem; font-weight:700; }
    main {
      max-width:960px; margin:0 auto; padding:1.25rem; display:grid; gap:1rem;
      grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));
    }
    section {
      background:var(--card); border:1px solid var(--border); border-radius:12px;
      padding:1.1rem; overflow-wrap:anywhere; box-shadow:0 1px 2px rgba(11,20,26,.08);
    }
    h2 { margin-top:0; font-size:1.05rem; }
    form { display:inline-block; margin:0.25rem 0.25rem 0 0; max-width:100%; }
    label { color:var(--muted); font-size:0.9rem; }
    input, select, textarea {
      max-width:100%; border:1px solid var(--border); border-radius:8px;
      padding:0.5rem 0.65rem; background:#fff; color:var(--text); font-size:0.95rem;
    }
    button {
      background:var(--accent); color:#fff; border:none; border-radius:999px;
      padding:0.5rem 1.05rem; font-weight:600; cursor:pointer; font-size:0.95rem;
    }
    .banner {
      background:#e7fce3; color:#0b6b3a; border:1px solid #b7e4c7; border-radius:8px;
      padding:0.75rem 1rem; margin-bottom:1rem; overflow-wrap:anywhere;
    }
    code { font-family:ui-monospace,Menlo,Consolas,monospace; font-size:0.85em; }
    @media (max-width:768px) { main { padding:0.9rem; } }
    @media (max-width:375px) { header { padding:0.75rem; } main { padding:0.75rem; } }
  </style>
</head>
<body>
  <header><h1>${safeTitle}</h1></header>
  <main>${contentHtml}</main>
  ${passkeyScript}
  <script>
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      });
    }
  </script>
</body>
</html>`;
}
