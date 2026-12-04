/**
 * @fileoverview WhatsApp-style document shell for the Sonaraim Dual Inbox: green app bar,
 * two-pane layout (conversation list + conversation), message bubbles, and compose bar.
 */

import { escapeHtml } from './htmlUtils.mjs';

/**
 * Renders the Dual Inbox document shell.
 *
 * @param {object} params - Shell options.
 * @param {string} params.title - Document title.
 * @param {string} params.contentHtml - Pre-escaped inner HTML.
 * @returns {string} Complete HTML5 document.
 */
export function renderChatShell({ title, contentHtml }) {
  const safeTitle = escapeHtml(title);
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
      --wa-green: #008069; --wa-teal: #00a884; --wa-bg: #efeae2; --wa-panel: #ffffff;
      --wa-border: #e1e1de; --wa-text: #111b21; --wa-muted: #667781;
      --wa-out: #d9fdd3; --wa-in: #ffffff; --wa-head: #f0f2f5;
    }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    html, body { height: 100%; margin: 0; }
    body {
      display: flex; flex-direction: column; overflow: hidden; overflow-x: hidden;
      font-family: "Segoe UI", system-ui, -apple-system, Helvetica, Arial, sans-serif;
      background: #f0f2f5; color: var(--wa-text);
    }
    .wa-appbar {
      background: var(--wa-green); color: #fff; display: flex; align-items: center;
      gap: 12px; padding: 8px 14px; min-height: 52px; flex: 0 0 auto;
    }
    .wa-brand { font-size: 17px; font-weight: 700; letter-spacing: .01em; white-space: nowrap; }
    .wa-tabs { display: flex; gap: 6px; }
    .wa-tab {
      color: #d9fdd3; text-decoration: none; font-size: 13.5px; font-weight: 600;
      padding: 6px 13px; border-radius: 999px; white-space: nowrap;
    }
    .wa-tab.active { background: rgba(255,255,255,.2); color: #fff; }
    .wa-tab.empresas.active { background: #7f66ff; color: #fff; }
    .wa-tab .count {
      background: rgba(0,0,0,.22); border-radius: 999px; padding: 1px 7px;
      font-size: 11.5px; margin-left: 4px;
    }
    .wa-identity {
      margin-left: auto; font-size: 11px; background: rgba(0,0,0,.2);
      padding: 4px 10px; border-radius: 999px; max-width: 48%;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .wa-identity code { font-family: ui-monospace, Menlo, Consolas, monospace; color: #fff; }
    .wa-layout {
      flex: 1 1 auto; min-height: 0; display: grid;
      grid-template-columns: 300px minmax(0, 1fr); background: var(--wa-panel);
    }
    .wa-list {
      border-right: 1px solid var(--wa-border); background: #fff;
      display: flex; flex-direction: column; min-height: 0;
    }
    .wa-list-head {
      margin: 0; padding: 10px 14px 6px; font-size: 10.5px; font-weight: 700;
      letter-spacing: .09em; text-transform: uppercase; color: var(--wa-muted);
    }
    .wa-items { list-style: none; margin: 0; padding: 0; overflow-y: auto; flex: 1 1 auto; }
    .wa-item {
      display: flex; gap: 10px; align-items: center; padding: 9px 14px;
      border-bottom: 1px solid #f0f2f5; text-decoration: none; color: inherit;
    }
    .wa-item.active { background: #f0f2f5; }
    .wa-item:hover { background: #f5f6f6; }
    .wa-avatar {
      width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center;
      color: #fff; font-weight: 700; font-size: 14px; flex: 0 0 auto;
    }
    .wa-item-body { min-width: 0; flex: 1 1 auto; }
    .wa-item-top { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
    .wa-item-name {
      font-size: 14.5px; font-weight: 600; white-space: nowrap;
      overflow: hidden; text-overflow: ellipsis;
    }
    .wa-item-time { font-size: 11px; color: var(--wa-muted); flex: 0 0 auto; }
    .wa-item-preview {
      font-size: 12.5px; color: var(--wa-muted); white-space: nowrap;
      overflow: hidden; text-overflow: ellipsis;
    }
    .wa-item-did {
      font-size: 10px; color: #8696a0; font-family: ui-monospace, Menlo, Consolas, monospace;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .wa-chat { display: flex; flex-direction: column; min-height: 0; background: var(--wa-bg); }
    .wa-chat.services { border-top: 3px solid #7f66ff; }
    .wa-chat.services .wa-chat-head { background: #f3f0ff; }
    .wa-verified {
      display: inline-block; font-size: 10.5px; font-weight: 800; letter-spacing: .05em;
      background: #7f66ff; color: #fff; border-radius: 999px; padding: 3px 9px; margin-bottom: 7px;
    }
    .wa-chat-head {
      background: var(--wa-head); border-bottom: 1px solid var(--wa-border);
      padding: 8px 14px; display: flex; align-items: center; gap: 10px; flex: 0 0 auto;
    }
    .wa-chat-head > div { min-width: 0; }
    .wa-chat-name { font-size: 15px; font-weight: 600; overflow-wrap: anywhere; }
    .wa-chat-sub {
      font-size: 11px; color: var(--wa-muted);
      font-family: ui-monospace, Menlo, Consolas, monospace;
      overflow-wrap: anywhere;
    }
    .wa-refresh {
      margin-left: auto; text-decoration: none; color: var(--wa-muted);
      font-size: 18px; line-height: 1; padding: 4px 8px; border-radius: 999px;
    }
    .wa-refresh:hover { background: #e1e1de; color: var(--wa-text); }
    .wa-status {
      background: #e7fce3; color: #0b6b3a; border: 1px solid #b7e4c7;
      border-radius: 8px; padding: 6px 10px; font-size: 12px; margin: 8px 18px 0;
    }
    .wa-messages {
      flex: 1 1 auto; min-height: 0; overflow-y: auto; list-style: none;
      margin: 0; padding: 14px 18px; display: flex; flex-direction: column; gap: 6px;
    }
    .wa-bubble {
      max-width: min(74%, 470px); padding: 6px 9px 5px; border-radius: 8px;
      box-shadow: 0 1px 1px rgba(11,20,26,.13); font-size: 13.5px; line-height: 1.36;
      overflow-wrap: anywhere;
    }
    .wa-bubble.in { background: var(--wa-in); align-self: flex-start; border-top-left-radius: 0; }
    .wa-bubble.out { background: var(--wa-out); align-self: flex-end; border-top-right-radius: 0; }
    .wa-bubble .did {
      display: block; font-size: 9.5px; color: #8696a0; margin-bottom: 2px;
      font-family: ui-monospace, Menlo, Consolas, monospace;
    }
    .wa-bubble .meta {
      display: flex; justify-content: flex-end; gap: 4px; align-items: center;
      font-size: 10.5px; color: var(--wa-muted); margin-top: 2px;
    }
    .wa-ticks { color: #53bdeb; font-weight: 700; letter-spacing: -1px; }
    .wa-empty { padding: 18px; font-size: 13px; color: var(--wa-muted); }
    .wa-compose {
      background: var(--wa-head); border-top: 1px solid var(--wa-border);
      padding: 8px 12px; display: flex; gap: 8px; align-items: center; flex: 0 0 auto;
    }
    .wa-compose input {
      flex: 1 1 auto; min-width: 0; border: 1px solid var(--wa-border); border-radius: 8px;
      padding: 8px 10px; font-size: 13.5px; background: #fff; color: var(--wa-text);
    }
    .wa-compose input[name="recipientDid"] {
      flex: 0 0 36%; font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 11.5px;
    }
    .wa-compose button {
      background: var(--wa-teal); color: #fff; border: none; border-radius: 999px;
      padding: 8px 18px; font-size: 13.5px; font-weight: 700; cursor: pointer;
    }
    .wa-card {
      background: #fff; border: 1px solid var(--wa-border); border-left: 4px solid #7f66ff;
      border-radius: 10px; padding: 12px 14px; box-shadow: 0 1px 2px rgba(11,20,26,.08); max-width: 470px;
    }
    .wa-card h3 { margin: 0 0 4px; font-size: 15px; }
    .wa-card .tenant {
      font-size: 11px; color: var(--wa-muted);
      font-family: ui-monospace, Menlo, Consolas, monospace;
    }
    .wa-card .actions { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
    .wa-card .actions form { margin: 0; }
    .wa-card .actions button {
      background: var(--wa-teal); color: #fff; border: none; border-radius: 8px;
      padding: 6px 12px; font-size: 12.5px; font-weight: 600; cursor: pointer;
    }
    .wa-card .actions button.revoke {
      background: #fff; color: #b3261e; border: 1px solid #f0c2bd;
    }
    .wa-foot {
      border-top: 1px solid var(--wa-border); padding: 10px 14px; font-size: 12px;
      color: var(--wa-muted); background: #fff; flex: 0 0 auto;
    }
    .wa-foot h3 { margin: 0 0 6px; font-size: 12.5px; color: var(--wa-text); }
    .wa-foot form { display: flex; gap: 6px; margin: 0; }
    .wa-foot button {
      background: #fff; border: 1px solid var(--wa-border); border-radius: 8px;
      padding: 5px 10px; font-size: 12px; cursor: pointer;
    }
    @media (max-width: 768px) {
      .wa-layout { grid-template-columns: minmax(0, 1fr); }
      .wa-list { max-height: 36vh; }
      .wa-appbar { flex-wrap: wrap; row-gap: 6px; }
      .wa-identity { max-width: 100%; margin-left: 0; }
      .wa-messages { padding: 12px; }
      .wa-compose { flex-wrap: wrap; }
      .wa-compose input[name="recipientDid"] { flex: 1 1 100%; }
    }
    @media (max-width: 375px) {
      .wa-appbar { padding: 6px 10px; gap: 8px; }
      .wa-item { padding: 8px 10px; }
      .wa-bubble { max-width: 86%; }
    }
  </style>
</head>
<body>
  ${contentHtml}
  <script>
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      });
    }

    // Auto-refresh (#40): a message sent from the other client must show up without
    // pressing the refresh control. The page is server-rendered, so the poller compares
    // the visible conversations, bubbles and cards against a fresh render and reloads
    // only when they changed and the user is not typing.
    (function () {
      var POLL_MS = 5000;
      var SELECTOR = '.wa-item-preview, .wa-bubble, .wa-card h3';
      function signature(root) {
        return Array.prototype.map
          .call(root.querySelectorAll(SELECTOR), function (el) {
            return (el.textContent || '').trim();
          })
          .join('|');
      }
      function isTyping() {
        // Only the message body blocks a refresh: the recipient field is pre-filled by the
        // server with the active peer, so treating it as typing would disable the poller.
        var text = document.querySelector('.wa-compose input[name="text"]');
        return !!text && (text.value || '').trim() !== '';
      }
      setInterval(function () {
        if (isTyping()) return;
        fetch(window.location.href, { headers: { Accept: 'text/html' }, cache: 'no-store' })
          .then(function (res) {
            if (!res.ok) return null;
            return res.text();
          })
          .then(function (html) {
            if (!html) return;
            var next = new DOMParser().parseFromString(html, 'text/html');
            if (signature(next) !== signature(document)) {
              try {
                document.body.innerHTML = next.body.innerHTML;
              } catch (err) {
                window.location.reload();
              }
            }
          })
          .catch(function () {});
      }, POLL_MS);
    })();
  </script>
</body>
</html>`;
}
