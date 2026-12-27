#!/usr/bin/env node
// DarrenCode phone computer-use MCP server (stdio). Forwards tool
// calls to the localhost bridge in the app; the session token is
// written by the Phone Control card when Darren taps Allow, and
// deleted on Stop. Tree first, screenshot when tree is not enough.
// Confirm gate: send/payment/delete/install return
// needs_confirmation; ask Darren, then retry with confirmed=true.
const fs = require('fs');
const http = require('http');
const path = require('path');

const TOOLS = [
  ['phone_current_app', 'Foreground package and phone-control state', {}],
  ['phone_ui_tree', 'Visible UI nodes with text, bounds, clickable/editable flags. Prefer over screenshot.', {}],
  ['phone_screenshot', 'JPEG screenshot (base64) of the phone screen', {}],
  ['phone_tap', 'Tap coordinates', { x: 'number', y: 'number', label: 'string', confirmed: 'boolean' }],
  ['phone_tap_element', 'Tap element by visible text or resource id', { text: 'string', confirmed: 'boolean' }],
  ['phone_swipe', 'Swipe/drag/scroll', { x1: 'number', y1: 'number', x2: 'number', y2: 'number', durationMs: 'number' }],
  ['phone_pinch', 'Pinch zoom around center', { cx: 'number', cy: 'number', startDist: 'number', endDist: 'number' }],
  ['phone_type', 'Set text in focused field. Password fields refused.', { text: 'string' }],
  ['phone_key', 'Global key: back, home, recents, notifications, quick_settings, lock', { key: 'string' }],
  ['phone_open_app', 'Open app by package name', { package: 'string' }],
  ['phone_shell', 'Allowlisted shell only (pm list, getprop, wm, settings get, bounded dumpsys/logcat, am start)', { command: 'string' }],
  ['phone_wait', 'Wait until text appears in UI tree', { text: 'string', timeoutMs: 'number' }],
];

function token() {
  try { return fs.readFileSync(path.join(process.env.HOME || '', '.claude', 'phone-token'), 'utf8').trim(); }
  catch { return ''; }
}

function callTool(name, args) {
  return new Promise((resolve) => {
    const body = JSON.stringify({ tool: name, args: args || {} });
    const req = http.request({
      host: '127.0.0.1', port: 20129, path: '/tool', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body),
        'X-Phone-Token': token() },
      timeout: 30000,
    }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch { resolve({ ok: false, error: 'bad bridge reply: ' + data.slice(0, 200) }); }
      });
    });
    req.on('error', (e) => resolve({ ok: false,
      error: 'phone bridge unreachable (' + e.message + '); Darren opens gear > Phone Control, grants accessibility, taps Allow' }));
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, error: 'phone bridge timeout' }); });
    req.end(body);
  });
}

let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', async (chunk) => {
  buf += chunk;
  let idx;
  while ((idx = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, idx).trim(); buf = buf.slice(idx + 1);
    if (!line) continue;
    let msg; try { msg = JSON.parse(line); } catch { continue; }
    const reply = (result) => process.stdout.write(
      JSON.stringify({ jsonrpc: '2.0', id: msg.id, result }) + '\n');
    if (msg.method === 'initialize') {
      reply({ protocolVersion: '2024-11-05', capabilities: { tools: {} },
        serverInfo: { name: 'darrencode-phone', version: '1.0.0' } });
    } else if (msg.method === 'tools/list') {
      reply({ tools: TOOLS.map(([name, description, props]) => ({
        name, description,
        inputSchema: { type: 'object',
          properties: Object.fromEntries(Object.entries(props).map(([k, t]) => [k, { type: t }])) },
      })) });
    } else if (msg.method === 'tools/call') {
      const r = await callTool(msg.params?.name, msg.params?.arguments);
      const content = [];
      if (r && r.image_base64_jpeg) {
        content.push({ type: 'image', data: r.image_base64_jpeg, mimeType: 'image/jpeg' });
        delete r.image_base64_jpeg;
      }
      content.push({ type: 'text', text: JSON.stringify(r) });
      reply({ content, isError: !(r && r.ok) });
    } else if (msg.id !== undefined) {
      reply({});
    }
  }
});
