/**
 * @fileoverview Issue #40: the Dual Inbox refreshes itself so a message sent from the other
 * client appears without pressing the refresh control.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { renderChatShell } from '../src/ui/chatShell.mjs';

test('Issue #40: the shell ships an auto-refresh poller that never reloads while typing', () => {
  const html = renderChatShell({ title: 'Sonaraim Dual Inbox', contentHtml: '<div class="wa-chat"></div>' });

  assert.match(html, /setInterval/, 'the shell must poll itself');
  assert.match(html, /window\.location\.reload\(\)/, 'the poller must reload when the inbox changed');
  assert.match(html, /function isTyping\(\)/, 'the poller must check whether the user is typing');
  assert.match(html, /input\[name="text"\]/, 'only the message body may block a refresh');
  assert.match(html, /document\.body\.innerHTML = next\.body\.innerHTML/, 'the poller swaps the rendered body in place');
  assert.match(html, /\.wa-item-preview, \.wa-bubble, \.wa-card h3/, 'the signature must cover conversations, bubbles and cards');
  assert.match(html, /cache: 'no-store'/, 'the poll must bypass the cache');
});
