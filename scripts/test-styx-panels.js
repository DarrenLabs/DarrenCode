'use strict';
const assert = require('assert');
const Module = require('module');
const fs = require('fs');
const os = require('os');
const path = require('path');
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'vscode') {
    return {
      Uri: { joinPath: (...parts) => parts.join('/') },
      workspace: { workspaceFolders: [], getConfiguration: () => ({ get: (k, d) => d }) },
      window: {}, commands: {}, env: {}, l10n: { t: (s) => s }
    };
  }
  return originalLoad.apply(this, arguments);
};
for (const name of ['styx-harness', 'styx-router']) {
  const ext = require(path.join(__dirname, '..', 'extensions', name, 'extension.js'));
  assert.strictEqual(ext._test.compareVersions('0.14.0', '0.22.0'), -1);
  assert.strictEqual(ext._test.compareVersions('0.1.2', '0.1.2'), 0);
  assert.strictEqual(ext._test.runtimeStatus(null, '0.14.0'), 'missing');
  assert.strictEqual(ext._test.runtimeStatus('0.14.0', null), 'unknown-latest');
  assert.ok(ext._test.updateCommand('styx-harness', '0.66.0').includes('styx-harness@0.66.0'));
  assert.strictEqual(ext._test.pickLatestVersion({'dist-tags':{latest:'0.19.0'},versions:{'0.19.0':{},'0.66.0':{},'0.54.0':{}}}), '0.66.0', 'old staged approval moving latest backwards never downgrades');
}
const skills = require(path.join(__dirname, '..', 'extensions', 'styx-skills', 'extension.js'));
const seedRoot = path.join(__dirname, '..', 'android/app/src/main/assets/seed/home/dot-claude/skills');
for (const name of ['styx', 'ponytail', 'karpathy-guidelines']) {
  const skill = skills._test.parseSkill(seedRoot, name, 'seed');
  assert.ok(skill && skill.name, name + ' parses');
  assert.ok(skill.description, name + ' has description');
  console.log(name + ': ' + skill.name + ' parsed from ' + skill.path);
}
/* Theme following: every Styx panel colour is a --vscode-* theme
   variable, so panels follow every DarrenCode theme and repaint live.
   Hex may survive only as the fallback inside a var(--vscode-...) call,
   for a page VS Code never themed. No manual theme toggle remains. */
const root = path.join(__dirname, '..');
const cssCopies = [];
for (const name of ['styx-harness', 'styx-router', 'styx-skills', 'styx-stack', 'superhive']) {
  cssCopies.push(path.join(root, 'extensions', name, 'media', 'dashboard.css'));
}
const assets = path.join(root, 'android/app/src/main/assets/extensions');
for (const dir of fs.readdirSync(assets)) {
  const css = path.join(assets, dir, 'media', 'dashboard.css');
  if (dir.startsWith('darrencode.') && fs.existsSync(css)) cssCopies.push(css);
}
const requiredVars = [
  '--vscode-sideBar-background', '--vscode-editor-background',
  '--vscode-foreground', '--vscode-descriptionForeground',
  '--vscode-textLink-foreground', '--vscode-button-background',
  '--vscode-button-foreground', '--vscode-charts-green',
  '--vscode-editorWarning-foreground', '--vscode-errorForeground',
  '--vscode-sideBar-border', '--vscode-focusBorder',
  '--vscode-diffEditor-insertedTextBackground',
  '--vscode-diffEditor-removedTextBackground',
  '--vscode-contrastBorder', '--vscode-font-family',
  '--vscode-editor-font-family'
];
let firstCss = null;
for (const file of cssCopies) {
  const css = fs.readFileSync(file, 'utf8');
  if (firstCss === null) firstCss = css;
  assert.strictEqual(css, firstCss, file + ' matches the shared dashboard.css');
  for (const v of requiredVars) assert.ok(css.includes('var(' + v), file + ' uses ' + v);
  for (const line of css.split('\n')) {
    if (/#[0-9a-fA-F]{3,8}\b/.test(line)) {
      assert.ok(line.includes('var(--vscode-'),
        file + ' hex outside a theme-variable fallback: ' + line.trim());
    }
  }
  assert.ok(!css.includes('data-theme'), file + ' has no manual theme override');
  // Native match: Styx reads as DarrenCode (Dark Modern default), not a
  // separate editorial product. No serif display face may return.
  assert.ok(!/Newsreader|Barlow|Georgia|serif/.test(css.replace(/sans-serif/g, '')),
    file + ' uses the editor UI font, no serif or bundled display face');
  assert.ok(!css.includes('@font-face') && !css.includes('woff2'),
    file + ' bundles no webfont');
  assert.ok(!/font-family:(?!var\(--)/.test(css),
    file + ' every font-family goes through a --vscode-* token');
  assert.ok(css.includes('--sans:var(--vscode-font-family') &&
    css.includes('--mono:var(--vscode-editor-font-family'),
    file + ' UI and code type follow the editor fonts');
  assert.ok(css.includes('font-size:13px') && !/font-size:(1[7-9]|2\d)(\.\d+)?px/.test(css),
    file + ' stays on the 13px native UI scale');
  for (const v of ['--vscode-input-background', '--vscode-input-border',
      '--vscode-input-placeholderForeground', '--vscode-tab-activeForeground',
      '--vscode-list-hoverBackground', '--vscode-button-secondaryBackground']) {
    assert.ok(css.includes('var(' + v), file + ' uses ' + v);
  }
  assert.ok(!/masthead|wordmark|tally|double-rule/.test(css),
    file + ' has no editorial masthead or ledger residuals');
  assert.ok(!fs.existsSync(path.join(path.dirname(file), 'fonts')),
    file + ' ships no bundled font directory');
  const js = fs.readFileSync(file.replace(/dashboard\.css$/, 'dashboard.js'), 'utf8');
  assert.ok(!js.includes('themebtn') && !js.includes('data-theme'),
    file + ' dashboard.js has no theme toggle');
  assert.ok(!/masthead|wordmark|tally|ledger|Newsreader|Barlow/.test(js),
    file + ' dashboard.js has no editorial residuals');
}
const stackIcon = fs.readFileSync(
  path.join(root, 'extensions/styx-stack/media/styx-stack.svg'), 'utf8');
assert.ok(stackIcon.includes('currentColor') && !/#[0-9a-fA-F]{3,8}\b/.test(stackIcon),
  'styx-stack icon follows the activity bar theme colour');

/* Working model picker (30 Dec 2026): read never surfaces the
   token; save writes model/base/token atomically with a backup;
   picker lists only combos and configured providers. */
const router = require(path.join(__dirname, '..', 'extensions', 'styx-router', 'extension.js'));
{
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'styx-settings-'));
  const dir = path.join(home, '.claude');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'settings.json');
  fs.writeFileSync(file, JSON.stringify({
    model: 'old-model', effortLevel: 'high',
    env: { ANTHROPIC_BASE_URL: 'http://127.0.0.1:20128', ANTHROPIC_AUTH_TOKEN: 'dummy-token-value' }
  }, null, 2) + '\n');
  const read = router._test.readClaudeSettings(home);
  assert.strictEqual(read.model, 'old-model');
  assert.strictEqual(read.baseUrl, 'http://127.0.0.1:20128');
  assert.strictEqual(router._test.settingsEffort(read), 'high');
  assert.ok(!JSON.stringify(read).includes('dummy-token-value'),
    'readClaudeSettings never surfaces the token');
  assert.strictEqual(router._test.normalizeBaseUrl('http://localhost:20128/v1'),
    'http://127.0.0.1:20128', 'base URL strips /v1 and localhost');
  const saved = router._test.saveClaudeModel(home, 'combo1', 'http://localhost:20128/v1', 'router-key');
  assert.strictEqual(saved.baseUrl, 'http://127.0.0.1:20128');
  const after = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.strictEqual(after.model, 'combo1');
  assert.strictEqual(after.env.ANTHROPIC_AUTH_TOKEN, 'router-key');
  assert.ok(fs.readdirSync(dir).some((f) => f.startsWith('settings.json.bak-')), 'backup written');
  const items = router._test.buildPickerItems(
    [{ name: 'combo1', models: ['p1/m1'] }],
    [{ provider: 'p1', name: 'P1', defaultModel: 'm1' }],
    { p1: [{ id: 'm2' }], p2: [{ id: 'nope' }] },
    [{ id: 'p1/m3', provider: 'p1' }, { id: 'p2/m9', provider: 'p2' }]);
  assert.deepStrictEqual(items.map((i) => i.id), ['combo1', 'p1/m1', 'p1/m2', 'p1/m3'],
    'only combos and configured providers listed');
  assert.ok(router._test.npmErrorDetail('npm error code EACCES\nnpm error A complete log of this run can be found in: /x')
    .includes('EACCES'), 'npm error detail surfaces the real error');
  fs.writeFileSync(file, '{not json');
  assert.strictEqual(router._test.readClaudeSettings(home).valid, false);
  assert.strictEqual(fs.readFileSync(file, 'utf8'), '{not json', 'invalid JSON untouched');
  assert.deepStrictEqual(router._test.parseModelList('{"data":[{"id":"a","owned_by":"p"}]}'),
    [{ id: 'a', provider: 'p' }]);
  assert.strictEqual(router._test.parseModelList('junk'), null, 'junk model list is null, not a crash');
  const envKt = fs.readFileSync(path.join(root,
    'android/app/src/main/kotlin/com/darrencode/util/Environment.kt'), 'utf8');
  assert.ok(envKt.includes(':$homeDir/.local/bin:'), '~/.local/bin is on PATH');
  assert.ok(envKt.includes('"NPM_CONFIG_PREFIX" to "$homeDir/.local"'),
    'terminal npm global prefix is ~/.local');
  const routerJs = fs.readFileSync(path.join(root,
    'extensions/styx-router/extension.js'), 'utf8');
  assert.ok(routerJs.includes('spawn(process.execPath'), 'panel npm spawns node');
  assert.ok(!routerJs.includes('spawn(npmBinary'), 'no bare npm spawn');
  const fakePrefix = fs.mkdtempSync(path.join(os.tmpdir(), 'styx-npm-'));
  const cliDir = path.join(fakePrefix, 'lib', 'node_modules', 'npm', 'bin');
  fs.mkdirSync(cliDir, { recursive: true });
  fs.writeFileSync(path.join(cliDir, 'npm-cli.js'), '');
  const oldPrefix = process.env.PREFIX;
  process.env.PREFIX = fakePrefix;
  assert.strictEqual(router._test.npmCliPath(home), path.join(cliDir, 'npm-cli.js'));
  if (oldPrefix === undefined) { delete process.env.PREFIX; } else { process.env.PREFIX = oldPrefix; }
  console.log('claude settings picker checks passed');
}

/* Native identity guards: no marketing subtitle or lede, no custom
   stat grid, no type above the 13px native scale, and every dashboard
   copy (5 extensions + 5 APK assets) byte-identical, js and css. */
{
  const jsCopies = cssCopies.map((f) => f.replace(/dashboard\.css$/, 'dashboard.js'));
  assert.strictEqual(cssCopies.length, 10, 'ten dashboard copies guarded');
  const firstJs = fs.readFileSync(jsCopies[0], 'utf8');
  for (const file of jsCopies) {
    assert.strictEqual(fs.readFileSync(file, 'utf8'), firstJs, file + ' matches the shared dashboard.js');
  }
  assert.ok(!/subtitle|lede|class="grid"|class="stat"/.test(firstJs),
    'dashboard.js has no marketing subtitle, lede, or stat grid');
  assert.ok(!/font-size:(1[4-9]|2\d)(\.\d+)?px/.test(firstCss),
    'dashboard.css has no type above 13px');
  assert.ok(!/\.lede\{|\.grid\{|\.stat[ {.]/ .test(firstCss),
    'dashboard.css has no lede or stat-grid rules');
  for (const name of ['styx-harness', 'styx-router', 'styx-skills', 'styx-stack', 'superhive']) {
    const ext = fs.readFileSync(path.join(root, 'extensions', name, 'extension.js'), 'utf8');
    assert.ok(!ext.includes('subtitle:'), name + ' panel boots with no marketing subtitle');
  }
  for (const needle of ['Claude Code', 'Styx products', 'Update all',
                        'Restart router', 'bundled with DarrenCode', 'test-connection',
                        'update-all', 'recheck-products', 'open-settings',
                        'Change model']) {
    assert.ok(firstJs.includes(needle), 'dashboard.js renders ' + needle);
  }
  for (const gone of ['toggle-router-models', 'change-effort',
                      'Use Styx Router models', 'modelList']) {
    assert.ok(!firstJs.includes(gone), 'dashboard.js has no picker remnant: ' + gone);
  }
  const server = fs.readFileSync(
    path.join(root, 'android/app/src/main/assets/server.js'), 'utf8');
  assert.ok(server.includes("localStyxInstallDir('styx-router'") &&
            server.includes("localStyxInstallDir('styxroom'"),
    'server.js prefers updated ~/.local installs over the bundles');
  console.log('native identity guard checks passed (10 dashboard copies identical)');
}

/* Update state machine with mock npm: success verifies, failure and
   wrong-version roll back, other products continue, bundled/latest/
   registry-unknown products are never installed. */
async function updateMachineChecks() {
  const base = [
    { id: 'router', name: 'Styx Router', pkg: 'styx-router', installed: '0.1.2', latest: '0.2.1', latestLive: true },
    { id: 'harness', name: 'Styx Harness', pkg: 'styx-harness', installed: '0.14.0', latest: '0.14.0', latestLive: true },
    { id: 'room', name: 'Styx Room', pkg: 'styxroom', installed: '0.1.0', latest: '0.1.3', latestLive: true },
    { id: 'skills', name: 'Styx Skills', pkg: null, bundled: true, installed: null, latest: null, latestLive: false },
    { id: 'stack', name: 'Styx Stack', pkg: null, bundled: true, installed: null, latest: null, latestLive: false }
  ];
  // Success path.
  {
    const installed = { 'styx-router': '0.1.2', 'styxroom': '0.1.0' };
    const calls = [];
    const out = await router._test.runProductUpdates(base, {
      install: async (pkg, version) => { calls.push(pkg + '@' + version); installed[pkg] = version; return { ok: true }; },
      readInstalled: async (pkg) => installed[pkg] || null
    });
    assert.deepStrictEqual(calls, ['styx-router@0.2.1', 'styxroom@0.1.3'],
      'only stale npm products install, in order');
    assert.strictEqual(out[0].phase, 'done');
    assert.strictEqual(out[0].installed, '0.2.1');
    assert.strictEqual(out[2].phase, 'done');
    assert.strictEqual(out[1].phase, 'idle', 'latest product untouched');
    assert.strictEqual(out[3].phase, 'idle', 'bundled product untouched');
  }
  // Install failure rolls back; the next product still runs.
  {
    const installed = { 'styx-router': '0.1.2', 'styxroom': '0.1.0' };
    const calls = [];
    const out = await router._test.runProductUpdates(base, {
      install: async (pkg, version) => {
        calls.push(pkg + '@' + version);
        if (pkg === 'styx-router' && version === '0.2.1') { return { ok: false, error: 'npm exited 1' }; }
        installed[pkg] = version; return { ok: true };
      },
      readInstalled: async (pkg) => installed[pkg] || null
    });
    assert.deepStrictEqual(calls, ['styx-router@0.2.1', 'styx-router@0.1.2', 'styxroom@0.1.3'],
      'failure rolls back to the previous version, then continues');
    assert.strictEqual(out[0].phase, 'failed');
    assert.ok(out[0].detail.includes('rolled back to 0.1.2'), out[0].detail);
    assert.strictEqual(out[2].phase, 'done', 'other products continue after a failure');
  }
  // Wrong version after install is a failure and rolls back.
  {
    const installed = { 'styx-router': '0.1.2', 'styxroom': '0.1.0' };
    const out = await router._test.runProductUpdates(base, {
      install: async (pkg, version) => {
        installed[pkg] = (pkg === 'styx-router' && version === '0.2.1') ? '0.2.0' : version;
        return { ok: true };
      },
      readInstalled: async (pkg) => installed[pkg] || null
    });
    assert.strictEqual(out[0].phase, 'failed');
    assert.ok(out[0].detail.includes('rolled back to 0.1.2'), out[0].detail);
    assert.strictEqual(installed['styx-router'], '0.1.2');
  }
  // Registry unknown: nothing installs, however stale the pin looks.
  {
    const offline = base.map((p) => Object.assign({}, p, { latestLive: false }));
    let calls = 0;
    const out = await router._test.runProductUpdates(offline, {
      install: async () => { calls++; return { ok: true }; },
      readInstalled: async () => null
    });
    assert.strictEqual(calls, 0, 'no live registry answer, no install');
    assert.ok(out.every((p) => p.phase === 'idle'));
  }
  // Missing product installs; a failed first install has no rollback.
  {
    const missing = [Object.assign({}, base[0], { installed: null })];
    const out = await router._test.runProductUpdates(missing, {
      install: async () => ({ ok: false, error: 'npm exited 1' }),
      readInstalled: async () => null
    });
    assert.strictEqual(out[0].phase, 'failed');
    assert.ok(out[0].detail.includes('nothing to roll back'), out[0].detail);
  }
  assert.strictEqual(router._test.compareVersions('0.2.1', '0.10.0'), -1, 'numeric version compare');
  console.log('update state machine checks passed');
}

/* Real 1-token message test: exact payload from settings effort,
   healthy, broken, hang timeout naming the provider/model. */
async function routerModelChecks() {
  const t = router._test;
  assert.strictEqual(t.isAnthropicModel('claude-opus-5-5'), true);
  assert.strictEqual(t.isAnthropicModel('cmc/deepseek/deepseek-v4.1-flash'), false);
  const deep = 'cmc/deepseek/deepseek-v4.1-flash';
  assert.deepStrictEqual(t.buildTestPayload(deep, null), {
    model: deep, max_tokens: 1,
    messages: [{ role: 'user', content: 'Hi' }], stream: false
  }, 'no effort declared: no thinking/effort fields');
  assert.deepStrictEqual(t.buildTestPayload(deep, 'high').output_config, { effort: 'high' });
  assert.strictEqual(t.buildTestPayload(deep, 'high').thinking, undefined);
  assert.deepStrictEqual(t.buildTestPayload('claude-opus-5-5', 'high').thinking,
    { type: 'adaptive' });
  assert.strictEqual(t.settingsEffort({ envEffort: 'low', effortLevel: 'high' }), 'low',
    'env effort wins, as Claude Code reads it');
  assert.strictEqual(t.settingsEffort({ envEffort: 'bogus', effortLevel: null }), null);
  assert.strictEqual(t.REAL_TEST_TIMEOUT_MS, 20000, 'hang guard is 20s');
  const http = require('http');
  const seen = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const parsed = JSON.parse(body || '{}');
      seen.push(parsed);
      res.setHeader('content-type', 'application/json');
      if (parsed.model === 'hang/model') { return; }
      if (parsed.model === 'broken/model') {
        res.statusCode = 401;
        res.end(JSON.stringify({ error: { message: 'invalid_api_key' } }));
        return;
      }
      res.end(JSON.stringify({ type: 'message', content: [{ type: 'text', text: 'Hi' }] }));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  try {
    const ok = await t.realTestModel('127.0.0.1', port, deep, null);
    assert.strictEqual(ok.ok, true, ok.reason);
    assert.deepStrictEqual(seen[seen.length - 1], t.buildTestPayload(deep, null),
      'wire payload is the exact 1-token shape');
    const broken = await t.realTestModel('127.0.0.1', port, 'broken/model', null);
    assert.strictEqual(broken.ok, false);
    assert.ok(broken.reason.includes('broken · broken/model') &&
      broken.reason.includes('401') && broken.reason.includes('invalid_api_key'),
      broken.reason);
    const hang = await t.realTestModel('127.0.0.1', port, 'hang/model', null, 150);
    assert.strictEqual(hang.ok, false);
    assert.strictEqual(hang.timedOut, true);
    assert.ok(hang.reason.includes('hang · hang/model') &&
      hang.reason.includes('timed out'), hang.reason);
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
  console.log('router real-test checks passed');
}

/* Live registry lookup, only when asked: CI lint stays offline. Run
   with STYX_LIVE_REGISTRY=1 to prove the three npm products resolve. */
async function liveRegistryChecks() {
  if (!process.env.STYX_LIVE_REGISTRY) { return; }
  for (const pkg of ['styx-router', 'styx-harness', 'styxroom']) {
    const latest = await router._test.latestNpmVersion(null, pkg, true);
    assert.strictEqual(latest.live, true, pkg + ' registry answered live');
    assert.ok(/^\d+\.\d+\.\d+$/.test(latest.version), pkg + ' latest is a version: ' + latest.version);
    console.log('live registry: ' + pkg + '@' + latest.version);
  }
}


/* ACP chat transport against a fake styx acp stdio server: streaming
   chunks, permission approve/deny bridged to the client, cancel,
   session load replay, sessions-list parsing. */
async function acpChecks() {
  const { spawn } = require('child_process');
  const harness = require(path.join(__dirname, '..', 'extensions', 'styx-harness', 'extension.js'));
  assert.deepStrictEqual(
    harness._test.parseSessionsList('abc123 finished Fix the bug\ndef456 running Second task\n'),
    [{ id: 'abc123', status: 'finished', title: 'Fix the bug' },
     { id: 'def456', status: 'running', title: 'Second task' }]);
  const fake = `
    const rl = require('readline').createInterface({ input: process.stdin });
    const send = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
    let permReply = null;
    rl.on('line', (line) => {
      const m = JSON.parse(line);
      if (m.method === 'initialize') send({ jsonrpc:'2.0', id:m.id, result:{ protocolVersion:1 } });
      else if (m.method === 'session/new') send({ jsonrpc:'2.0', id:m.id, result:{ sessionId:'sess1' } });
      else if (m.method === 'session/load') {
        send({ jsonrpc:'2.0', method:'session/update', params:{ sessionId:m.params.sessionId,
          update:{ sessionUpdate:'user_message_chunk', content:{ type:'text', text:'old question' } } } });
        send({ jsonrpc:'2.0', method:'session/update', params:{ sessionId:m.params.sessionId,
          update:{ sessionUpdate:'agent_message_chunk', content:{ type:'text', text:'old answer' } } } });
        send({ jsonrpc:'2.0', id:m.id, result:{} });
      } else if (m.method === 'session/prompt') {
        const text = m.params.prompt[0].text;
        if (text === 'approve-me' || text === 'deny-me') {
          permReply = m.id;
          send({ jsonrpc:'2.0', id:'perm-1', method:'session/request_permission',
            params:{ sessionId:'sess1', toolCall:{ toolCallId:'tc1', title:'Bash ls',
              rawInput:{ command_or_key:'ls', reasons:['test'] } },
              options:[{optionId:'allow_once'},{optionId:'reject_once'}] } });
        } else if (text === 'hang') {
          global.__hangId = m.id;
        } else {
          send({ jsonrpc:'2.0', method:'session/update', params:{ sessionId:'sess1',
            update:{ sessionUpdate:'agent_message_chunk', content:{ type:'text', text:'Hel' } } } });
          send({ jsonrpc:'2.0', method:'session/update', params:{ sessionId:'sess1',
            update:{ sessionUpdate:'agent_message_chunk', content:{ type:'text', text:'lo' } } } });
          send({ jsonrpc:'2.0', id:m.id, result:{ stopReason:'end_turn' } });
        }
      } else if (m.method === 'session/cancel') {
        if (global.__hangId) send({ jsonrpc:'2.0', id:global.__hangId, result:{ stopReason:'cancelled' } });
      } else if (m.id === 'perm-1') {
        const ok = m.result.outcome.optionId === 'allow_once';
        send({ jsonrpc:'2.0', method:'session/update', params:{ sessionId:'sess1',
          update:{ sessionUpdate:'agent_message_chunk',
            content:{ type:'text', text: ok ? 'ran it' : 'skipped it' } } } });
        send({ jsonrpc:'2.0', id:permReply, result:{ stopReason:'end_turn' } });
      }
    });`;
  const chunks = []; const approvals = [];
  const proc = spawn(process.execPath, ['-e', fake]);
  const client = new harness._test.AcpClient(proc, {
    onUpdate: (params) => chunks.push(params.update.sessionUpdate + ':' + params.update.content.text),
    onPermission: (params, reply) => {
      approvals.push(params.toolCall.title);
      reply({ outcome: { outcome: 'selected',
        optionId: approvals.length === 1 ? 'allow_once' : 'reject_once' } });
    }
  });
  try {
    await client.request('initialize', { protocolVersion: 1 });
    const created = await client.request('session/new', { cwd: '/tmp', mcpServers: [] });
    assert.strictEqual(created.sessionId, 'sess1');
    const done = await client.request('session/prompt',
      { sessionId: 'sess1', prompt: [{ type: 'text', text: 'Hi' }] });
    assert.strictEqual(done.stopReason, 'end_turn');
    assert.deepStrictEqual(chunks, ['agent_message_chunk:Hel', 'agent_message_chunk:lo'],
      'streaming chunks arrive in order');
    await client.request('session/prompt',
      { sessionId: 'sess1', prompt: [{ type: 'text', text: 'approve-me' }] });
    await client.request('session/prompt',
      { sessionId: 'sess1', prompt: [{ type: 'text', text: 'deny-me' }] });
    assert.deepStrictEqual(approvals, ['Bash ls', 'Bash ls']);
    assert.ok(chunks.includes('agent_message_chunk:ran it'), 'approve path runs');
    assert.ok(chunks.includes('agent_message_chunk:skipped it'), 'deny path skips');
    const hang = client.request('session/prompt',
      { sessionId: 'sess1', prompt: [{ type: 'text', text: 'hang' }] });
    client.notify('session/cancel', { sessionId: 'sess1' });
    assert.strictEqual((await hang).stopReason, 'cancelled', 'cancel interrupts');
    chunks.length = 0;
    await client.request('session/load', { sessionId: 'sess1', cwd: '/tmp', mcpServers: [] });
    assert.deepStrictEqual(chunks,
      ['user_message_chunk:old question', 'agent_message_chunk:old answer'],
      'load replays history');
  } finally { client.dispose(); }
  console.log('styx harness ACP chat checks passed');
}

/* Portrait phone guards (27 Dec audit): sidebar-width panels get
   finger-size targets on coarse pointers and stacking layouts at
   narrow widths; only harness chat retains webview context; async
   panel pushes are sequence-guarded; tab/query/draft persist. */
{
  const css = firstCss;
  assert.ok(css.includes('@media(pointer:coarse)'), 'coarse-pointer targets exist');
  for (const rule of ['.iconbtn{width:44px;height:44px', '.btn{min-height:44px}',
      '.tab{min-height:44px}', '.search{min-height:44px}',
      '.sendbtn{width:44px;height:44px', '.modelchip{min-height:44px}']) {
    assert.ok(css.includes(rule), 'portrait tap target ' + rule);
  }
  assert.ok(css.includes('@media(max-width:480px)'), 'narrow breakpoint exists');
  for (const rule of ['.statusline{grid-template-columns:1fr 1fr',
      '.stackcard{display:flex;flex-wrap:wrap}',
      '.kv{flex-direction:column', '.section>h3{flex-wrap:wrap}',
      '.row{flex-wrap:wrap}']) {
    assert.ok(css.includes(rule), 'portrait stacking ' + rule);
  }
  const dashJs = fs.readFileSync(
    path.join(root, 'extensions/styx-router/media/dashboard.js'), 'utf8');
  assert.ok(dashJs.includes('vscode.getState') && dashJs.includes('vscode.setState'),
    'dashboard persists tab/query/draft');
  assert.ok(dashJs.includes('np.value = draft'), 'composer draft restored on render');
  for (const name of ['styx-router', 'styx-skills', 'styx-stack', 'superhive']) {
    const src = fs.readFileSync(path.join(root, 'extensions', name, 'extension.js'), 'utf8');
    assert.ok(!src.includes('retainContextWhenHidden: true'),
      name + ' does not retain webview context on phone RAM');
  }
  const harness = fs.readFileSync(
    path.join(root, 'extensions/styx-harness/extension.js'), 'utf8');
  assert.ok(harness.includes('retainContextWhenHidden: true'),
    'harness chat retains context for draft/stream');
  for (const name of ['styx-router', 'styx-stack']) {
    const src = fs.readFileSync(path.join(root, 'extensions', name, 'extension.js'), 'utf8');
    assert.ok(src.includes('seq === this.pushSeq'), name + ' push sequence guard');
  }
  const hive = fs.readFileSync(path.join(root, 'extensions/superhive/extension.js'), 'utf8');
  assert.ok(hive.includes('seq !== this.refreshSeq') && hive.includes('seq !== this.driveSeq'),
    'superhive refresh sequence guards');
  console.log('portrait panel checks passed');
}


/* Token usage panel: transcript parsing dedupes streaming copies,
   cost estimates price cache read/write correctly, waste warnings
   fire on churn, and cache optimization preserves user settings and
   never surfaces a credential. */
{
  const stack = require(path.join(__dirname, '..', 'extensions', 'styx-stack', 'extension.js'));
  const t = stack._test;
  const line = (id, ts, model, usage, session) => JSON.stringify({
    type: 'assistant', timestamp: ts, sessionId: session || 'sess-1',
    cwd: '/data/home/projects/demo', message: { id, model, usage } });
  const usage = (input, output, read, write) => ({
    input_tokens: input, output_tokens: output,
    cache_read_input_tokens: read, cache_creation_input_tokens: write,
    cache_creation: { ephemeral_5m_input_tokens: write, ephemeral_1h_input_tokens: 0 } });
  const turns = t.parseTranscript([
    line('m1', '2026-12-31T01:00:00Z', 'claude-sonnet-4-5', usage(1000, 10, 0, 9000)),
    line('m1', '2026-12-31T01:00:05Z', 'claude-sonnet-4-5', usage(1000, 200, 0, 9000)),
    line('m2', '2026-12-31T01:01:00Z', 'claude-sonnet-4-5', usage(500, 300, 9500, 0)),
    line('m3', '2026-12-31T01:02:00Z', '<synthetic>', usage(1, 1, 0, 0)),
    '{"broken json"',
    JSON.stringify({ type: 'user', message: { content: 'no usage here' } })
  ].join('\n'), 'fallback');
  assert.strictEqual(turns.length, 2, 'streaming copy deduped, synthetic skipped');
  assert.strictEqual(turns[0].output, 200, 'largest streaming copy kept');
  const agg = t.summarizeTurns(turns);
  assert.strictEqual(agg.input, 1500);
  assert.strictEqual(agg.cacheRead, 9500);
  assert.strictEqual(agg.cacheWrite, 9000);
  assert.strictEqual(agg.hitPct, 48, 'hit rate over input-side tokens');
  const expected = ((1000 + 500) * 3 + 9500 * 3 * 0.1 + 9000 * 3 * 1.25 +
    (200 + 300) * 15) / 1000000;
  assert.ok(Math.abs(agg.cost - expected) < 1e-9, 'cache pricing applied: ' + agg.cost);
  assert.strictEqual(t.turnCost({ model: 'combo1', input: 10, output: 10,
    cacheRead: 0, cacheWrite: 0 }), null, 'routed combo model has no invented price');
  const churn = [0, 1, 2, 3].map((i) => ({
    ts: '2026-12-31T02:0' + i + ':00Z', model: i % 2 ? 'claude-sonnet-4-5' : 'claude-opus-4-5',
    input: 1000, output: 10, cacheRead: 0, cacheWrite: 30000 }));
  const warnings = t.wasteWarnings(t.summarizeTurns(churn), churn,
    { listingTokens: 7000, mcpServers: ['phone'], toolSearch: false,
      baseUrlKind: 'router', claudeMdBytes: 20000 });
  assert.ok(warnings.some((w) => w.includes('Cache hit rate')), 'low hit warning');
  assert.ok(warnings.some((w) => w.includes('models in this session')), 'model switch warning');
  assert.ok(warnings.some((w) => w.includes('Skill listing')), 'listing warning');
  assert.ok(warnings.some((w) => w.includes('MCP server')), 'mcp upfront warning');
  assert.ok(warnings.some((w) => w.includes('CLAUDE.md')), 'claude.md size warning');

  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'styx-tokens-'));
  const proj = path.join(home, '.claude', 'projects', '-data-demo');
  fs.mkdirSync(proj, { recursive: true });
  fs.writeFileSync(path.join(proj, 'sess-1.jsonl'), [
    line('a1', new Date().toISOString(), 'claude-sonnet-4-5', usage(100, 50, 9000, 0)),
    line('a2', new Date().toISOString(), 'combo1', usage(200, 60, 0, 5000))
  ].join('\n') + '\n');
  const skillDir = path.join(home, '.claude', 'skills');
  for (const name of ['copywriting', 'ad-creative', 'archify']) {
    fs.mkdirSync(path.join(skillDir, name), { recursive: true });
    fs.writeFileSync(path.join(skillDir, name, 'SKILL.md'),
      '---\nname: ' + name + '\ndescription: ' + 'x'.repeat(400) + '\n---\nbody\n');
  }
  fs.writeFileSync(path.join(home, '.claude', 'CLAUDE.md'), '# hi\n');
  fs.writeFileSync(path.join(home, '.claude', 'settings.json'), JSON.stringify({
    model: 'combo1',
    env: { ANTHROPIC_BASE_URL: 'http://127.0.0.1:20128',
           ANTHROPIC_AUTH_TOKEN: 'dummy-secret-value' },
    mcpServers: { phone: { command: 'node', args: ['~/.claude/phone-mcp.js'] } },
    skillOverrides: { archify: 'off' }
  }, null, 2) + '\n');
  const state = t.tokenUsageState(home);
  assert.strictEqual(state.available, true);
  assert.strictEqual(state.latest.turns, 2);
  assert.strictEqual(state.latest.project, 'demo', 'folder name only, no full path');
  assert.strictEqual(state.prefix.mcpServers.join(','), 'phone');
  assert.ok(!JSON.stringify(state).includes('dummy-secret-value'),
    'token state never surfaces the credential');
  const opt = t.applyCacheOptimization(home, ['copywriting', 'ad-creative', 'archify']);
  assert.deepStrictEqual(opt.applied, ['ad-creative'],
    'core skill kept, user override preserved, rest name-only');
  assert.ok(opt.savedTokens >= 100, 'saved estimate from description size');
  assert.ok(opt.backup && fs.existsSync(opt.backup), 'settings backed up first');
  const after = JSON.parse(fs.readFileSync(
    path.join(home, '.claude', 'settings.json'), 'utf8'));
  assert.strictEqual(after.skillOverrides['ad-creative'], 'name-only');
  assert.strictEqual(after.skillOverrides.archify, 'off', 'user override untouched');
  assert.strictEqual(after.env.ANTHROPIC_AUTH_TOKEN, 'dummy-secret-value',
    'credential preserved in place, never printed');
  assert.strictEqual(after.model, 'combo1', 'model untouched');
  assert.strictEqual(t.applyCacheOptimization(home, ['ad-creative']).alreadyOptimal, true,
    'second run is a no-op');
  t.setToolSearch(home, true);
  assert.strictEqual(JSON.parse(fs.readFileSync(
    path.join(home, '.claude', 'settings.json'), 'utf8')).env.ENABLE_TOOL_SEARCH, 'true');
  t.setToolSearch(home, false);
  assert.strictEqual(JSON.parse(fs.readFileSync(
    path.join(home, '.claude', 'settings.json'), 'utf8')).env.ENABLE_TOOL_SEARCH, undefined);
  const empty = t.tokenUsageState(fs.mkdtempSync(path.join(os.tmpdir(), 'styx-empty-')));
  assert.strictEqual(empty.available, false, 'no transcripts is an honest empty state');
  const dash = fs.readFileSync(path.join(root,
    'extensions/styx-stack/media/dashboard.js'), 'utf8');
  for (const needle of ['tokensHtml', 'Cache hit', 'Waste warnings',
                        'Optimize skill listing', 'optimize-cache',
                        'tool-search-on', 'Recent turns']) {
    assert.ok(dash.includes(needle), 'dashboard renders ' + needle);
  }
  console.log('token usage panel checks passed');
}

console.log('styx theme checks passed (' + cssCopies.length + ' dashboard copies)');
(async () => { await updateMachineChecks(); await routerModelChecks(); await acpChecks(); await liveRegistryChecks();
  console.log('styx panel checks passed'); })().catch((e) => { console.error(e); process.exit(1); });
