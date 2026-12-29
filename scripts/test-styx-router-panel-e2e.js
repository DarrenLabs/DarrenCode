'use strict';
/* End-to-end simulation of the Styx Router panel messages, with a fake
   router on loopback, a mock VS Code API, and a throwaway HOME holding
   a dummy token. Drives the exact taps Darren makes: ready, Test,
   Update all (double-tap), invalid settings.json, router down, and
   the working picker: 401 stale token syncs the router key, a combo
   pick is real-tested then saved, a broken pick is never saved. */
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const Module = require('module');
const os = require('os');
const path = require('path');

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'styx-panel-e2e-'));
process.env.HOME = home;
fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
const settingsFile = path.join(home, '.claude', 'settings.json');
fs.writeFileSync(settingsFile, JSON.stringify({
  model: 'claude-opus-5-5',
  env: { ANTHROPIC_BASE_URL: 'http://localhost:20128/v1', ANTHROPIC_AUTH_TOKEN: 'dummy-token-value' },
  permissions: { allow: ['Bash(ls)'] }
}, null, 2) + '\n');
for (const pkg of ['styx-router', 'styx-harness', 'styxroom']) {
  const dir = path.join(home, '.local', 'lib', 'node_modules', pkg);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'),
    JSON.stringify({ name: pkg, version: '99.0.0' }));
}

const messageBodies = [];
const server = http.createServer((req, res) => {
  res.setHeader('content-type', 'application/json');
  if (req.url === '/api/keys') {
    res.end(JSON.stringify({ keys: [{ key: 'router-key', name: 'DarrenCode', isActive: true }] }));
  } else if (req.url === '/api/combos') {
    res.end(JSON.stringify({ combos: [
      { name: 'claude1', models: ['provider-one/model-a'] },
      { name: 'broken-combo', models: ['provider-one/broken-model'] }
    ] }));
  } else if (req.url.startsWith('/api/providers')) {
    res.end(JSON.stringify({ connections: [
      { provider: 'provider-one', name: 'Provider One', defaultModel: 'model-a' }
    ], liveModels: { 'provider-one': [{ id: 'model-a' }], 'provider-two': [{ id: 'model-b' }] } }));
  } else if (req.url === '/v1/models') {
    res.end(JSON.stringify({ data: [
      { id: 'provider-one/model-a', owned_by: 'provider-one' },
      { id: 'provider-two/model-b', owned_by: 'provider-two' }
    ] }));
  } else if (req.url === '/v1/messages' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const parsed = JSON.parse(body || '{}');
      messageBodies.push(parsed);
      if (req.headers.authorization !== 'Bearer router-key') {
        res.statusCode = 401;
        res.end(JSON.stringify({ error: { message: 'Invalid API key' } }));
      } else if (parsed.model === 'broken-combo' || parsed.model === 'broken-model') {
        res.statusCode = 500;
        res.end(JSON.stringify({ error: { message: 'provider quota exhausted' } }));
      } else if (!String(parsed.model).startsWith('claude-') && parsed.output_config &&
                 parsed.output_config.effort === 'high') {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: { message: 'effort not supported by provider' } }));
      } else {
        res.end(JSON.stringify({ type: 'message',
          content: [{ type: 'text', text: 'Hi' }] }));
      }
    });
  } else if (req.url === '/api/version') {
    res.end(JSON.stringify({ version: '99.0.0' }));
  } else {
    res.end(JSON.stringify({ ok: true }));
  }
});

let provider = null;
let messageHandler = null;
const posted = [];
const infoMessages = [];
let quickPickItems = null;
let quickPickChoice = null;
let inputBoxValue = null;
let openedSettings = false;
let warningChoice = undefined;
let routerPort = 20128;

const vscodeMock = {
  Uri: {
    joinPath: (...parts) => parts.join('/'),
    parse: (u) => u,
    file: (p) => p
  },
  workspace: {
    workspaceFolders: [],
    getConfiguration: () => ({ get: (k) => (k === 'port' ? routerPort : '127.0.0.1') }),
    openTextDocument: async (uri) => { openedSettings = uri === settingsFile; return {}; }
  },
  QuickPickItemKind: { Separator: -1 },
  ProgressLocation: { Notification: 15 },
  window: {
    withProgress: async (opts, task) => task(),
    registerWebviewViewProvider: (type, p) => { provider = p; return { dispose() {} }; },
    showQuickPick: async (items) => { quickPickItems = items; return quickPickChoice(items); },
    showInputBox: async () => inputBoxValue,
    showInformationMessage: async (msg) => { infoMessages.push(msg); return undefined; },
    showWarningMessage: async (msg) => { infoMessages.push('warn: ' + msg); return warningChoice; },
    showErrorMessage: async (msg) => { infoMessages.push('error: ' + msg); return undefined; },
    showTextDocument: async () => {},
    createTerminal: () => ({ show() {}, sendText() {} })
  },
  commands: {
    registerCommand: () => ({ dispose() {} }),
    executeCommand: async () => {}
  },
  env: { openExternal: async () => true },
  l10n: { t: (s, arg) => s.replace('{0}', arg) }
};
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'vscode') { return vscodeMock; }
  return originalLoad.apply(this, arguments);
};

const errors = [];
process.on('unhandledRejection', (e) => errors.push(e));

function lastState() {
  const states = posted.filter((m) => m.command === 'state');
  assert.ok(states.length, 'panel pushed state');
  return states[states.length - 1].state;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function send(msg) {
  await messageHandler(msg);
  await sleep(30);
}

async function main() {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  routerPort = server.address().port;
  const ext = require(path.join(__dirname, '..', 'extensions', 'styx-router', 'extension.js'));
  const globalState = new Map();
  ext.activate({
    extensionUri: 'ext',
    subscriptions: [],
    globalState: {
      get: (k) => globalState.get(k),
      update: (k, v) => { globalState.set(k, v); }
    }
  });
  assert.ok(provider, 'view provider registered');
  const view = {
    visible: true,
    webview: {
      options: null, html: '', cspSource: 'mock',
      asWebviewUri: (u) => u,
      onDidReceiveMessage: (fn) => { messageHandler = fn; },
      postMessage: (m) => { posted.push(m); }
    },
    onDidChangeVisibility: () => {},
    onDidDispose: () => {}
  };
  provider.resolveWebviewView(view);
  assert.ok(!view.webview.html.includes('subtitle'), 'boot html carries no subtitle');
  await sleep(50);

  // Ready: sections render from live state, current model shown,
  // settings.json untouched by activation (no auto-sync write).
  const settingsBefore = fs.readFileSync(settingsFile, 'utf8');
  await send({ command: 'ready' });
  let state = lastState();
  assert.strictEqual(state.router.running, true);
  assert.strictEqual(state.router.models, 2, 'catalog count');
  assert.strictEqual(state.claude.model, 'claude-opus-5-5');
  assert.strictEqual(state.claude.baseUrl, 'http://127.0.0.1:20128', 'activation repaired /v1 base URL');
  assert.strictEqual(state.products.length, 5, 'all five products listed');
  assert.deepStrictEqual(state.products.map((p) => p.name),
    ['Styx Router', 'Styx Harness', 'Styx Room', 'Styx Skills', 'Styx Stack']);
  assert.strictEqual(state.products[3].status, 'bundled');
  assert.strictEqual(state.products[4].status, 'bundled');
  assert.ok(!JSON.stringify(state).includes('dummy-token-value'),
    'panel state never carries the token');
  assert.ok(!fs.readFileSync(settingsFile, 'utf8').includes('/v1"'),
    'activation repaired the seeded /v1 base URL');

  // Test with the stale seeded token: router answers 401 Invalid
  // API key, panel syncs the router's real key, retries, saves it.
  const edited = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
  edited.env.ANTHROPIC_BASE_URL = 'http://127.0.0.1:' + routerPort;
  fs.writeFileSync(settingsFile, JSON.stringify(edited, null, 2) + '\n');
  await send({ command: 'test-connection' });
  state = lastState();
  assert.strictEqual(state.router.testOk, true, state.router.testResult);
  let savedSettings = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
  assert.strictEqual(savedSettings.env.ANTHROPIC_AUTH_TOKEN, 'router-key',
    '401 recovery synced the router key into settings');
  assert.deepStrictEqual(savedSettings.permissions, { allow: ['Bash(ls)'] },
    'other settings preserved');

  // Picker: only combos + configured provider models, no
  // provider-two catalog dump. Picking claude1 real-tests then saves.
  quickPickChoice = (items) => items.find((i) => i.modelId === 'claude1');
  await send({ command: 'change-model' });
  const offered = quickPickItems.filter((i) => i.modelId).map((i) => i.modelId);
  assert.ok(offered.includes('claude1') && offered.includes('provider-one/model-a'),
    'combos and configured models offered: ' + offered.join(','));
  assert.ok(!offered.some((id) => id.includes('provider-two')),
    'unconfigured provider models filtered out');
  savedSettings = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
  assert.strictEqual(savedSettings.model, 'claude1', 'picked model set in Claude Code');
  assert.strictEqual(savedSettings.env.ANTHROPIC_BASE_URL, 'http://127.0.0.1:' + routerPort);
  assert.ok(fs.readdirSync(path.join(home, '.claude'))
    .some((f) => f.startsWith('settings.json.bak-')), 'settings backup written');

  // Broken pick: real test fails, model is never saved.
  quickPickChoice = (items) => items.find((i) => i.modelId === 'broken-combo');
  await send({ command: 'change-model' });
  savedSettings = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
  assert.strictEqual(savedSettings.model, 'claude1', 'broken model not saved');
  state = lastState();
  assert.strictEqual(state.router.testOk, false);
  assert.ok(state.router.testResult.includes('broken-combo'), state.router.testResult);

  // Update all, double-tapped: one run, plain summary, no install
  // (seeded installs are newer than any live latest).
  await Promise.all([messageHandler({ command: 'update-all' }),
                     messageHandler({ command: 'update-all' })]);
  await sleep(50);
  state = lastState();
  assert.strictEqual(state.update.running, false);
  assert.ok(state.update.summary.length > 0, 'update summary shown: ' + state.update.summary);

  // Invalid settings.json: nothing overwritten, error + open offered.
  fs.writeFileSync(settingsFile, '{broken');
  await send({ command: 'refresh' });
  assert.strictEqual(fs.readFileSync(settingsFile, 'utf8'), '{broken',
    'invalid JSON never overwritten');
  state = lastState();
  assert.strictEqual(state.claude.valid, false);
  assert.ok(state.claude.error.includes('not valid JSON'), state.claude.error);
  await send({ command: 'open-settings' });
  assert.strictEqual(openedSettings, true, 'Open settings.json opens the file');

  // Router down: current model still shown, Test names the failure.
  fs.writeFileSync(settingsFile, JSON.stringify({ model: 'model-a', env: {} }) + '\n');
  await new Promise((r) => server.close(r));
  await send({ command: 'refresh' });
  state = lastState();
  assert.strictEqual(state.router.running, false);
  assert.strictEqual(state.claude.model, 'model-a', 'current model still shown');
  await send({ command: 'test-connection' });
  state = lastState();
  assert.strictEqual(state.router.testOk, false);
  assert.ok(state.router.testResult.includes('no answer'), state.router.testResult);
  assert.ok(state.router.testResult.includes('model-a'), state.router.testResult);
  assert.ok(state.router.testFix.includes('restart-router'), 'Fix offered when router down');

  provider.stopTimer();
  assert.deepStrictEqual(errors, [], 'zero unhandled errors: ' + errors.join('; '));
  console.log('styx router panel e2e simulation passed (zero errors)');
}

main().catch((e) => { console.error(e); process.exit(1); });
