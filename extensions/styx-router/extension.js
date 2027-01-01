'use strict';
const vscode = require('vscode');
/* Shared dashboard host: every Styx panel renders the same shell from
   media/dashboard.css and media/dashboard.js, loaded as real webview
   resources with a strict CSP. Context is not retained while hidden (phone RAM);
   tab, query and draft persist via the webview state API. */
const crypto = require('crypto');
function dashboardHtml(context, webview, boot) {
    const media = vscode.Uri.joinPath(context.extensionUri, 'media');
    const css = webview.asWebviewUri(vscode.Uri.joinPath(media, 'dashboard.css'));
    const js = webview.asWebviewUri(vscode.Uri.joinPath(media, 'dashboard.js'));
    const nonce = crypto.randomBytes(16).toString('base64');
    const bootJson = JSON.stringify(boot).replace(/</g, '\\u003c');
    return '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">' +
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; ' +
        'style-src ' + webview.cspSource + '; script-src \'nonce-' + nonce + '\'; img-src ' + webview.cspSource + ' data:;">' +
        '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">' +
        '<link rel="stylesheet" href="' + css + '"></head><body><div id="root"></div>' +
        '<script nonce="' + nonce + '">window.__STYX_BOOT__ = ' + bootJson + ';</script>' +
        '<script nonce="' + nonce + '" src="' + js + '"></script></body></html>';
}
function dashboardOptions(context) {
    return {
        enableScripts: true,
        retainContextWhenHidden: false,
        localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'media')]
    };
}

const fs = require('fs');
const os = require('os');
const path = require('path');
function readLen(p) { try { return fs.readFileSync(p, 'utf8').length; } catch (e) { return 0; } }
function learningState() {
    const home = os.homedir();
    const memDir = path.join(home, '.styx', 'memory');
    const inbox = [];
    for (const base of [path.join(home, '.styx'), path.join(home, 'data')]) {
        try {
            const lines = fs.readFileSync(path.join(base, 'memory_inbox.jsonl'), 'utf8').split('\n').filter(Boolean);
            for (const line of lines.slice(-20)) {
                try {
                    const item = JSON.parse(line);
                    if (item.status && item.status !== 'pending') { continue; }
                    inbox.push({ kind: item.kind || 'memory', source: item.source || 'session',
                                 heading: item.title || item.text || 'Proposed learning',
                                 body: item.body || item.reason || '' });
                } catch (e) { /* one bad line never hides the rest */ }
            }
        } catch (e) { /* no inbox yet is a state, not an error */ }
    }
    return {
        memoryUsed: readLen(path.join(memDir, 'MEMORY.md')), memoryCap: 2200,
        userUsed: readLen(path.join(memDir, 'USER.md')), userCap: 1375,
        inbox, journey: []
    };
}
function probeHttp(host, port, paths) {
    const http = require('http');
    const attempt = (p) => new Promise((resolve) => {
        let settled = false;
        const done = (v) => { if (!settled) { settled = true; resolve(v); } };
        const req = http.get({ host, port, path: p, timeout: 3500 }, (res) => {
            let body = '';
            res.on('data', (c) => { if (body.length < 262144) { body += c; } });
            res.on('end', () => done({ answered: true, statusCode: res.statusCode, body }));
            res.on('error', () => done({ answered: true, statusCode: res.statusCode, body }));
        });
        req.once('timeout', () => { req.destroy(); done({ answered: false }); });
        req.once('error', () => done({ answered: false }));
    });
    return (async () => {
        for (const p of paths) {
            const r = await attempt(p);
            if (r.answered) { return r; }
        }
        return { answered: false };
    })();
}


const https = require('https');
function parseVersion(v) { const m = String(v || '').match(/(\d+)\.(\d+)\.(\d+)/); return m ? m.slice(1).map(Number) : null; }
function compareVersions(a, b) {
    const x = parseVersion(a), y = parseVersion(b);
    if (!x || !y) { return null; }
    for (let i = 0; i < 3; i++) { if (x[i] !== y[i]) { return x[i] < y[i] ? -1 : 1; } }
    return 0;
}
function updateCommand(pkg, version) {
    return 'npm install -g --prefix "$HOME/.local" ' + pkg + '@' + (version || 'latest');
}
/* Live registry lookup. Resolves {version, live}: live is true only when
   the registry itself answered just now. A cached or recorded version is
   shown as a fallback, never passed off as live, and never installed. */

/* Highest published version wins over the npm "latest" dist-tag:
   approving an old staged release moves that tag backwards
   (styx-harness 0.19.0 over 0.66.0), and an update must never
   downgrade. */
function pickLatestVersion(meta) {
    let best = (meta && meta['dist-tags'] && meta['dist-tags'].latest) || null;
    for (const v of Object.keys((meta && meta.versions) || {})) {
        if (/^\d+\.\d+\.\d+$/.test(v) && (!best || compareVersions(v, best) > 0)) { best = v; }
    }
    return best;
}
function latestNpmVersion(context, pkg, force) {
    const key = 'styxLatest:' + pkg;
    const cached = context && context.globalState ? context.globalState.get(key) : null;
    if (!force && cached && Date.now() - cached.at < 6 * 3600000) {
        return Promise.resolve({ version: cached.version, live: false });
    }
    return new Promise((resolve) => {
        const req = https.get('https://registry.npmjs.org/' + pkg, { timeout: 6000 }, (res) => {
            let body = '';
            res.on('data', (c) => { if (body.length < 4194304) { body += c; } });
            res.on('end', () => {
                let version = null;
                try { version = pickLatestVersion(JSON.parse(body)); } catch (e) { version = null; }
                if (version && res.statusCode === 200) {
                    if (context && context.globalState) {
                        context.globalState.update(key, { version, at: Date.now() });
                    }
                    resolve({ version, live: true });
                } else {
                    resolve({ version: (cached && cached.version) || null, live: false });
                }
            });
        });
        req.once('timeout', () => { req.destroy(); resolve({ version: (cached && cached.version) || null, live: false }); });
        req.once('error', () => resolve({ version: (cached && cached.version) || null, live: false }));
    });
}
function runtimeStatus(installed, latest) {
    if (!installed) { return 'missing'; }
    if (!latest) { return 'unknown-latest'; }
    const c = compareVersions(installed, latest);
    return c === null ? 'unknown' : (c < 0 ? 'stale' : 'latest');
}

/* ---------- Claude Code settings (~/.claude/settings.json) ----------
   The working model picker (Darren, 30 Dec 2026) writes this file
   only after a real 1-token call to the chosen model succeeds, with
   a backup beside it. The auth token is synced from the router's own
   key list, never displayed, never logged. */
function claudeSettingsPath(home) {
    return path.join(home || os.homedir(), '.claude', 'settings.json');
}
function readClaudeSettings(home) {
    const file = claudeSettingsPath(home);
    let raw;
    try { raw = fs.readFileSync(file, 'utf8'); }
    catch (e) {
        if (e.code === 'ENOENT') { return { exists: false, valid: true, model: null, baseUrl: null, effortLevel: null, envEffort: null, error: '' }; }
        return { exists: true, valid: false, model: null, baseUrl: null, effortLevel: null, envEffort: null,
                 error: 'settings.json could not be read (' + e.code + ').' };
    }
    let parsed;
    try { parsed = JSON.parse(raw); }
    catch (e) {
        return { exists: true, valid: false, model: null, baseUrl: null, effortLevel: null, envEffort: null,
                 error: 'settings.json is not valid JSON. Fix it, then recheck.' };
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { exists: true, valid: false, model: null, baseUrl: null, effortLevel: null, envEffort: null,
                 error: 'settings.json does not hold a settings object.' };
    }
    const env = (parsed.env && typeof parsed.env === 'object' && !Array.isArray(parsed.env)) ? parsed.env : {};
    return {
        exists: true, valid: true,
        model: typeof parsed.model === 'string' ? parsed.model : null,
        baseUrl: typeof env.ANTHROPIC_BASE_URL === 'string' ? env.ANTHROPIC_BASE_URL : null,
        hasToken: typeof env.ANTHROPIC_AUTH_TOKEN === 'string' && env.ANTHROPIC_AUTH_TOKEN.length > 0,
        effortLevel: typeof parsed.effortLevel === 'string' ? parsed.effortLevel : null,
        envEffort: typeof env.CLAUDE_CODE_EFFORT_LEVEL === 'string' ? env.CLAUDE_CODE_EFFORT_LEVEL : null,
        error: ''
    };
}
function isAnthropicModel(model) {
    const base = String(model || '').split('/').pop() || '';
    return /^claude-/i.test(base);
}
function providerPrefix(model, provider) {
    if (provider) { return String(provider); }
    const parts = String(model || '').split('/');
    return parts.length > 1 && parts[0] ? parts[0] : 'router';
}
/* The exact shape Claude Code sends, shrunk to one token, with the
   effort settings.json itself declares (env override first). No
   effort declared means no thinking/effort fields at all. */
const EFFORT_LEVELS = ['low', 'medium', 'high', 'xhigh'];
function settingsEffort(claude) {
    const e = claude && (claude.envEffort || claude.effortLevel);
    return EFFORT_LEVELS.indexOf(e) >= 0 ? e : null;
}
function buildTestPayload(model, effort) {
    const payload = {
        model, max_tokens: 1,
        messages: [{ role: 'user', content: 'Hi' }],
        stream: false
    };
    if (EFFORT_LEVELS.indexOf(effort) >= 0) {
        payload.output_config = { effort };
        if (isAnthropicModel(model)) { payload.thinking = { type: 'adaptive' }; }
    }
    return payload;
}
const REAL_TEST_TIMEOUT_MS = 20000;
/* Real 1-token POST /v1/messages against the loopback router, with
   the router key Claude Code itself will send: a router with
   requireApiKey on answers 401 Invalid API key to the stale seeded
   token, which is exactly the retry loop Darren hit. A hang is cut
   at the timeout and the error names provider and model. */
function realTestModel(host, port, model, effort, timeoutMs, authToken) {
    const http = require('http');
    const timeout = timeoutMs || REAL_TEST_TIMEOUT_MS;
    const provider = providerPrefix(model);
    const named = provider + ' · ' + model;
    const body = JSON.stringify(buildTestPayload(model, effort));
    const started = Date.now();
    return new Promise((resolve) => {
        let settled = false;
        const done = (v) => { if (!settled) { settled = true; resolve(v); } };
        const req = http.request({
            host, port, path: '/v1/messages', method: 'POST',
            headers: Object.assign({ 'content-type': 'application/json',
                       'anthropic-version': '2023-06-01',
                       'content-length': Buffer.byteLength(body) },
                       authToken ? { authorization: 'Bearer ' + authToken } : {})
        }, (res) => {
            let text = '';
            res.on('data', (c) => { if (text.length < 65536) { text += c; } });
            res.on('end', () => {
                const ms = Date.now() - started;
                let detail = '';
                try {
                    const parsed = JSON.parse(text || '{}');
                    detail = (parsed.error && (parsed.error.message || parsed.error.type)) ||
                        parsed.message || '';
                    if (res.statusCode >= 200 && res.statusCode < 300 && parsed.type !== 'error') {
                        done({ ok: true, ms, statusCode: res.statusCode, reason: '', model, provider });
                        return;
                    }
                } catch (e) { detail = text.slice(0, 160); }
                done({ ok: false, ms, statusCode: res.statusCode, model, provider,
                       reason: named + ' failed: HTTP ' + res.statusCode +
                           (detail ? ': ' + String(detail).slice(0, 200) : '') });
            });
            res.on('error', () => done({ ok: false, ms: Date.now() - started, model, provider,
                reason: named + ' failed while answering (HTTP ' + res.statusCode + ')' }));
        });
        req.setTimeout(timeout, () => {
            req.destroy();
            const wait = timeout >= 1000 ? Math.round(timeout / 1000) + 's' : timeout + ' ms';
            done({ ok: false, ms: Date.now() - started, model, provider, timedOut: true,
                   reason: named + ' timed out after ' + wait +
                       ', the provider accepted the call but never answered, so it was not saved' });
        });
        req.once('error', (e) => {
            if (settled) { return; }
            done({ ok: false, ms: Date.now() - started, model, provider,
                   reason: 'no answer from the router at ' + host + ':' + port + ' for ' + named +
                       ' (' + (e.code || e.message) + ')' });
        });
        req.end(body);
    });
}
function parseModelList(body) {
    let parsed;
    try { parsed = JSON.parse(body || '{}'); } catch (e) { return null; }
    const rows = parsed.data || parsed.models;
    if (!Array.isArray(rows)) { return null; }
    const models = [];
    for (const m of rows) {
        const id = typeof m === 'string' ? m : (m && (m.id || m.name));
        if (typeof id === 'string' && id) {
            models.push({ id, provider: (m && (m.owned_by || m.provider)) || '' });
        }
    }
    return models;
}


/* ---------- Working model picker ----------
   Lists only what the router can actually call: combos Darren made
   and models of providers he configured. The full /v1/models catalog
   (thousands of unconfigured models) is filtered to configured
   provider prefixes, never dumped raw. */
function normalizeBaseUrl(value, fallback) {
    let v = String(value || '').trim().replace(/\/+$/, '');
    v = v.replace(/\/v1$/, '');
    v = v.replace('://localhost', '://127.0.0.1');
    return v || fallback || 'http://127.0.0.1:20128';
}
function httpJson(host, port, method, pathName, bodyObj, authToken, timeoutMs) {
    const http = require('http');
    const body = bodyObj ? JSON.stringify(bodyObj) : null;
    return new Promise((resolve) => {
        let settled = false;
        const done = (v) => { if (!settled) { settled = true; resolve(v); } };
        const req = http.request({ host, port, path: pathName, method,
            headers: Object.assign({ 'content-type': 'application/json' },
                body ? { 'content-length': Buffer.byteLength(body) } : {},
                authToken ? { authorization: 'Bearer ' + authToken } : {}) }, (res) => {
            let text = '';
            res.on('data', (c) => { if (text.length < 1000000) { text += c; } });
            res.on('end', () => {
                let json = null;
                try { json = JSON.parse(text || '{}'); } catch (e) { json = null; }
                done({ ok: res.statusCode >= 200 && res.statusCode < 300,
                       statusCode: res.statusCode, json, text: text.slice(0, 400) });
            });
            res.on('error', () => done({ ok: false, statusCode: res.statusCode, json: null }));
        });
        req.setTimeout(timeoutMs || 8000, () => { req.destroy(); done({ ok: false, statusCode: 0, json: null, error: 'timeout' }); });
        req.once('error', (e) => done({ ok: false, statusCode: 0, json: null, error: e.code || e.message }));
        req.end(body || undefined);
    });
}
/* The router key Claude Code must send. Reuse an active key Darren
   already has; create one named DarrenCode only when none exists.
   The value stays in memory and settings.json, never in UI or logs. */
async function ensureRouterKey(host, port) {
    const list = await httpJson(host, port, 'GET', '/api/keys');
    const keys = list.json && Array.isArray(list.json.keys) ? list.json.keys : [];
    const active = keys.find((k) => k && k.key && k.isActive !== false);
    if (active) { return { key: active.key, created: false }; }
    if (list.ok) {
        const made = await httpJson(host, port, 'POST', '/api/keys', { name: 'DarrenCode' });
        if (made.json && made.json.key) { return { key: made.json.key, created: true }; }
    }
    return { key: null, created: false };
}
function buildPickerItems(combos, connections, liveModels, catalog) {
    const items = [];
    const seen = new Set();
    const add = (group, id, detail) => {
        if (!id || seen.has(id)) { return; }
        seen.add(id);
        items.push({ group, id, detail: detail || '' });
    };
    for (const c of combos || []) {
        if (c && c.name) {
            add('Combos', c.name, Array.isArray(c.models) && c.models.length
                ? c.models.slice(0, 3).join(' → ') : 'combo');
        }
    }
    const configured = new Set();
    for (const conn of connections || []) {
        if (!conn || !conn.provider) { continue; }
        configured.add(String(conn.provider));
        if (conn.providerAlias) { configured.add(String(conn.providerAlias)); }
        if (conn.defaultModel) {
            add(conn.name || conn.provider,
                String(conn.defaultModel).includes('/')
                    ? conn.defaultModel : conn.provider + '/' + conn.defaultModel,
                'default model');
        }
    }
    for (const [provider, models] of Object.entries(liveModels || {})) {
        if (!configured.has(provider)) { continue; }
        for (const m of models || []) {
            const id = typeof m === 'string' ? m : (m && (m.id || m.model || m.name));
            if (id) { add(provider, id.includes('/') ? id : provider + '/' + id, ''); }
        }
    }
    for (const m of catalog || []) {
        const prefix = String(m.id || '').split('/')[0];
        if (configured.has(prefix) || configured.has(m.provider)) {
            add(m.provider || prefix, m.id, '');
        }
    }
    return items;
}
async function fetchPickerItems(host, port, authToken) {
    const [combosR, providersR, modelsR] = await Promise.all([
        httpJson(host, port, 'GET', '/api/combos'),
        httpJson(host, port, 'GET', '/api/providers?include=models'),
        httpJson(host, port, 'GET', '/v1/models', null, authToken)
    ]);
    const combos = combosR.json && combosR.json.combos;
    const connections = providersR.json && providersR.json.connections;
    const liveModels = providersR.json && providersR.json.liveModels;
    const catalog = modelsR.ok ? parseModelList(JSON.stringify(modelsR.json || {})) : null;
    return buildPickerItems(combos, connections, liveModels, catalog);
}
/* Atomic settings save: backup first, temp file + rename, only the
   model, base URL and auth token change. Everything else Darren set
   (permissions, skills, MCP) rides through untouched. */
function saveClaudeModel(home, model, baseUrl, authToken) {
    const file = claudeSettingsPath(home);
    let parsed = {};
    try { parsed = JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch (e) { if (e.code !== 'ENOENT') { throw new Error('settings.json is not valid JSON, nothing was written'); } }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('settings.json does not hold a settings object, nothing was written');
    }
    if (fs.existsSync(file)) {
        fs.copyFileSync(file, file + '.bak-' + new Date().toISOString().replace(/[:.]/g, '-'));
    }
    parsed.model = model;
    parsed.env = (parsed.env && typeof parsed.env === 'object' && !Array.isArray(parsed.env)) ? parsed.env : {};
    parsed.env.ANTHROPIC_BASE_URL = normalizeBaseUrl(baseUrl);
    if (authToken) { parsed.env.ANTHROPIC_AUTH_TOKEN = authToken; }
    if (parsed.modelOverrides && parsed.modelOverrides[model] &&
        parsed.modelOverrides[model] !== model) {
        delete parsed.modelOverrides[model];
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + '.tmp-' + process.pid;
    fs.writeFileSync(tmp, JSON.stringify(parsed, null, 2) + '\n', { mode: 0o600 });
    fs.renameSync(tmp, file);
    return { model, baseUrl: parsed.env.ANTHROPIC_BASE_URL };
}
function readSettingsToken(home) {
    try {
        const parsed = JSON.parse(fs.readFileSync(claudeSettingsPath(home), 'utf8'));
        const t = parsed && parsed.env && parsed.env.ANTHROPIC_AUTH_TOKEN;
        return typeof t === 'string' && t ? t : null;
    } catch (e) { return null; }
}

/* ---------- Styx products: versions and updates ----------
   Router, Harness and Room install from npm into ~/.local; Skills and
   Stack are bundled with DarrenCode and update with the app itself.
   Recorded pins are only a fallback label when the registry cannot be
   reached: an update installs a version the live registry just named,
   verifies the installed version afterwards, and rolls back to the
   previous version when the install fails or lands on the wrong one. */
const PRODUCTS = [
    { id: 'router', name: 'Styx Router', pkg: 'styx-router', pin: '0.3.3' },
    { id: 'harness', name: 'Styx Harness', pkg: 'styx-harness', pin: '0.88.0' },
    { id: 'room', name: 'Styx Room', pkg: 'styxroom', pin: '0.1.10' },
    { id: 'skills', name: 'Styx Skills', pkg: null, bundled: true },
    { id: 'stack', name: 'Styx Stack', pkg: null, bundled: true }
];
/* npm -g keeps packages in <prefix>/lib/node_modules, except on Windows,
   where they sit directly in <prefix>/node_modules. */
function globalModulesDir(home) {
    const prefix = path.join(home || os.homedir(), '.local');
    return process.platform === 'win32'
        ? path.join(prefix, 'node_modules') : path.join(prefix, 'lib', 'node_modules');
}
function installedPackageVersion(home, pkg) {
    try {
        const parsed = JSON.parse(fs.readFileSync(
            path.join(globalModulesDir(home), pkg, 'package.json'), 'utf8'));
        return typeof parsed.version === 'string' ? parsed.version : null;
    } catch (e) { return null; }
}
function productStatus(p) {
    if (p.bundled) { return 'bundled'; }
    if (!p.installed) { return 'missing'; }
    if (!p.latest) { return 'unknown'; }
    const c = compareVersions(p.installed, p.latest);
    return c === null ? 'unknown' : (c < 0 ? 'stale' : 'latest');
}
function needsUpdate(p) {
    return !p.bundled && p.latestLive && Boolean(p.latest) &&
        (!p.installed || compareVersions(p.installed, p.latest) < 0);
}
/* Update state machine, with npm behind deps.install so tests drive it
   with a mock. Products run one at a time; a failure rolls that product
   back and the rest still run. deps.onUpdate receives a snapshot after
   every change so the panel can show progress. */
async function runProductUpdates(products, deps) {
    const work = products.map((p) => Object.assign({}, p, { phase: 'idle', detail: '' }));
    const emit = () => { if (deps.onUpdate) { deps.onUpdate(work.map((p) => Object.assign({}, p))); } };
    const queue = work.filter(needsUpdate);
    for (const p of queue) { p.phase = 'waiting'; }
    emit();
    for (const p of queue) {
        const previous = p.installed;
        p.phase = 'installing';
        p.detail = 'installing ' + p.latest + '…';
        emit();
        let result = await deps.install(p.pkg, p.latest, (line) => { p.detail = line; emit(); });
        p.phase = 'verifying';
        p.detail = 'verifying ' + p.latest + '…';
        emit();
        let now = result.ok ? await deps.readInstalled(p.pkg) : null;
        if (result.ok && compareVersions(now, p.latest) !== 0) {
            result = { ok: false, error: 'installed version is ' + (now || 'unknown') + ', not ' + p.latest };
        }
        if (result.ok) {
            p.installed = now;
            p.phase = 'done';
            p.detail = p.latest + ' installed';
            p.status = productStatus(p);
            emit();
            continue;
        }
        const failure = result.error || 'install failed';
        if (previous) {
            p.phase = 'rolling-back';
            p.detail = 'update failed (' + failure + '), rolling back to ' + previous + '…';
            emit();
            const back = await deps.install(p.pkg, previous, (line) => { p.detail = line; emit(); });
            const restored = back.ok ? await deps.readInstalled(p.pkg) : null;
            p.installed = restored || previous;
            p.phase = 'failed';
            p.detail = back.ok && compareVersions(restored, previous) === 0
                ? 'update failed (' + failure + '); rolled back to ' + previous
                : 'update failed (' + failure + ') and rollback did not verify; installed version is ' + (restored || 'unknown');
        } else {
            p.phase = 'failed';
            p.detail = 'install failed (' + failure + '); nothing was installed before, so there is nothing to roll back to';
        }
        p.status = productStatus(p);
        emit();
    }
    return work;
}
/* npm is run as node + npm-cli.js, never as a bare `npm` spawn: there
   is no npm executable on PATH in DarrenCode (SELinux refuses script
   exec under filesDir, so terminal npm is a bash function and the
   exec-table launcher is for trampoline callers). Spawning 'npm'
   from the extension host was ENOENT, which is why panel updates
   and terminal globals disagreed about where packages live. One
   global prefix everywhere: ~/.local, on PATH for the terminal. */
function npmCliPath(home) {
    const h = home || os.homedir();
    const appRoot = vscode.env && vscode.env.appRoot;
    const candidates = [
        appRoot && path.join(appRoot, 'darrencode', 'npm', 'bin', 'npm-cli.js'),
        process.env.PREFIX && path.join(process.env.PREFIX, 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
        path.join(h, '..', 'usr', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
        path.join(h, '.local', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js')
    ].filter(Boolean);
    return candidates.find((c) => fs.existsSync(c)) || null;
}
/* The last npm line is always "A complete log of this run can be
   found in: ..." which tells Darren nothing. Surface the real
   npm error lines instead. */
function npmErrorDetail(tail) {
    const lines = String(tail || '').split('\n').map((l) => l.trim()).filter(Boolean);
    const errors = lines.filter((l) => /^npm (error|ERR!)/.test(l) &&
        !/complete log/i.test(l)).map((l) => l.replace(/^npm (error|ERR!)\s*/, ''));
    if (errors.length) { return errors.slice(0, 3).join(' · ').slice(0, 300); }
    const useful = lines.filter((l) => !/complete log/i.test(l));
    return useful.length ? useful[useful.length - 1].slice(0, 200) : 'no error output';
}
function npmInstall(pkg, version, onLine) {
    const { spawn } = require('child_process');
    const home = os.homedir();
    const prefix = path.join(home, '.local');
    const cli = npmCliPath(home);
    if (!cli) {
        return Promise.resolve({ ok: false,
            error: 'bundled npm was not found under the app prefix; reopen DarrenCode so setup can repair it' });
    }
    return new Promise((resolve) => {
        let tail = '';
        let settled = false;
        const done = (v) => { if (!settled) { settled = true; resolve(v); } };
        let child;
        try {
            child = spawn(process.execPath,
                [cli, 'install', '-g', '--prefix', prefix,
                 '--prefer-offline', '--no-audit', '--no-fund', '--progress=false',
                 pkg + '@' + version],
                { env: Object.assign({}, process.env, {
                    DARRENCODE_PLATFORM_FIX: '1',
                    /* On a PC execPath is the editor itself; this makes it run as node. */
                    ELECTRON_RUN_AS_NODE: '1',
                    NPM_CONFIG_PREFIX: prefix,
                    PATH: path.join(prefix, 'bin') + path.delimiter + (process.env.PATH || '')
                }) });
        } catch (e) {
            done({ ok: false, error: 'npm could not start (' + e.message + ')' });
            return;
        }
        const timer = setTimeout(() => {
            try { child.kill('SIGTERM'); } catch (e) { /* already gone */ }
            done({ ok: false, error: 'npm timed out after 10 minutes' });
        }, 600000);
        const onData = (chunk) => {
            tail = (tail + chunk.toString()).slice(-4000);
            const lines = tail.split('\n').map((l) => l.trim()).filter(Boolean);
            if (lines.length && onLine) { onLine(lines[lines.length - 1].slice(0, 140)); }
        };
        child.stdout.on('data', onData);
        child.stderr.on('data', onData);
        child.once('error', (e) => {
            clearTimeout(timer);
            done({ ok: false, error: 'npm could not start (' + e.message + ')' });
        });
        child.once('close', (code) => {
            clearTimeout(timer);
            if (code === 0) { done({ ok: true }); }
            else {
                done({ ok: false, error: 'npm exited ' + code + ': ' + npmErrorDetail(tail) });
            }
        });
    });
}

/* ---------- Router restart through server.js child control ----------
   Same file protocol the StyxRoom panel uses: server.js writes
   ~/.darrencode/child-control/styxrouter.state.json with the pid it
   spawned. Restart pauses the watcher, stops only that pid, then files
   a start request, so the updated install in ~/.local is what comes
   back up (server.js prefers it over the bundled copy). The running
   router is never killed without the user tapping Restart. */
const CHILD_CONTROL_DIR = path.join(os.homedir(), '.darrencode', 'child-control');
function childControlPath(name) { return path.join(CHILD_CONTROL_DIR, 'styxrouter.' + name); }
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

const VIEW_TYPE = 'styxRouter.panel';
function resolveLoopbackHost(value) {
    if (value === '127.0.0.1' || value === 'localhost') { return '127.0.0.1'; }
    if (value === '::1' || value === '[::1]') { return '[::1]'; }
    return '127.0.0.1';
}
function routerAddress() {
    const config = vscode.workspace.getConfiguration('styxRouter');
    const port = Number(config.get('port'));
    return { host: resolveLoopbackHost(config.get('host')),
             port: Number.isInteger(port) && port >= 1 && port <= 65535 ? port : 20128 };
}
function probeHost(host) { return host === '[::1]' ? '::1' : host; }
let lastTest = '';
let lastTestOk = null;
let lastTestFix = [];
let runtime = { installed: null, latest: null, status: 'checking', updating: false, error: '' };
let runtimeContext = null;
let products = PRODUCTS.map((p) => Object.assign({}, p, {
    installed: null, latest: p.pin || null, latestLive: false,
    status: p.bundled ? 'bundled' : 'checking', phase: 'idle', detail: ''
}));
let productsChecked = false;
let updateRunning = false;
let updateSummary = '';
let restartOffered = false;
let restartNote = '';

function stateGet(key) {
    return runtimeContext && runtimeContext.globalState
        ? runtimeContext.globalState.get(key) : undefined;
}
function stateSet(key, value) {
    if (runtimeContext && runtimeContext.globalState) {
        runtimeContext.globalState.update(key, value);
    }
}
function setLastTest(result, model) {
    lastTestOk = Boolean(result.ok);
    lastTest = result.ok
        ? 'Test passed · real message to ' + model + ' answered in ' + result.ms + ' ms'
        : 'Test failed · ' + result.reason;
    lastTestFix = result.ok ? [] : ['change-model', 'restart-router', 'update-all', 'open-settings'];
}
function routerBaseUrl() {
    const { host, port } = routerAddress();
    return 'http://' + host + ':' + port;
}

async function refreshProducts(force) {
    const home = os.homedir();
    const { host, port } = routerAddress();
    const next = [];
    for (const def of PRODUCTS) {
        const prev = products.find((p) => p.id === def.id) || {};
        const p = Object.assign({}, def, {
            installed: null, latest: prev.latest || def.pin || null,
            latestLive: Boolean(prev.latestLive), phase: updateRunning ? (prev.phase || 'idle') : 'idle',
            detail: updateRunning ? (prev.detail || '') : ''
        });
        if (!def.bundled) {
            p.installed = installedPackageVersion(home, def.pkg);
            if (!p.installed && def.id === 'router') {
                const v = await probeHttp(probeHost(host), port, ['/api/version']);
                try {
                    const parsed = JSON.parse(v.body || '{}');
                    p.installed = parsed.version || parsed.current || null;
                } catch (e) { /* older router */ }
            }
            if (!p.installed && def.id === 'room') {
                const v = await probeHttp('127.0.0.1', 8787, ['/health']);
                try {
                    const parsed = JSON.parse(v.body || '{}');
                    p.installed = typeof parsed.version === 'string' ? parsed.version : null;
                } catch (e) { /* room down or older */ }
            }
            const latest = await latestNpmVersion(runtimeContext, def.pkg, force);
            if (latest.version) { p.latest = latest.version; }
            p.latestLive = latest.live;
        }
        p.status = productStatus(p);
        next.push(p);
    }
    if (!updateRunning) { products = next; }
    productsChecked = true;
    const router = products.find((p) => p.id === 'router');
    runtime = {
        installed: router ? router.installed : null,
        latest: router ? router.latest : null,
        status: router ? runtimeStatus(router.installed, router.latest) : 'checking',
        updating: updateRunning, error: ''
    };
    return products;
}

async function routerState() {
    const { host, port } = routerAddress();
    const url = 'http://' + host + ':' + port + '/';
    const health = await probeHttp(probeHost(host), port, ['/health', '/']);
    let models = null;
    if (health.answered) {
        const list = await probeHttp(probeHost(host), port, ['/v1/models']);
        const parsed = list.answered && list.statusCode === 200
            ? parseModelList(list.body) : null;
        models = parsed ? parsed.length : null;
    }
    const claude = readClaudeSettings();
    let childState = null;
    try { childState = JSON.parse(fs.readFileSync(childControlPath('state.json'), 'utf8')); }
    catch (e) { childState = null; }
    const adopted = Boolean(health.answered && childState && childState.adopted);
    return {
        status: health.answered
            ? { label: adopted ? 'Gateway live (adopted)' : 'Gateway live', tone: 'ok' }
            : { label: 'Gateway down', tone: 'down' },
        router: {
            running: health.answered, adopted, url, port,
            note: health.answered
                ? vscode.l10n.t('Health check answered {0}', health.statusCode) +
                  (adopted ? ' · adopted from another instance, no duplicate spawned' : '')
                : ((childState && childState.lastError) || 'no answer'),
            models, providers: null,
            testResult: lastTest, testOk: lastTestOk, testFix: lastTestFix, runtime
        },
        claude: {
            model: claude.model, baseUrl: claude.baseUrl,
            routerBaseUrl: routerBaseUrl(),
            exists: claude.exists, valid: claude.valid, error: claude.error
        },
        products,
        productsChecked,
        update: { running: updateRunning, summary: updateSummary,
                  restartOffered, restartNote,
                  canUpdate: !updateRunning && products.some(needsUpdate) },
        learning: learningState()
    };
}

/* Test is a real 1-token message to the model settings.json names,
   with the effort shape that file declares. */
async function testConnection() {
    const { host, port } = routerAddress();
    const claude = readClaudeSettings();
    if (!claude.valid) {
        lastTestOk = false;
        lastTest = 'Test failed · ' + claude.error;
        lastTestFix = ['open-settings'];
        return lastTest;
    }
    if (!claude.model) {
        lastTestOk = false;
        lastTest = 'Test failed · no model is set in settings.json yet.';
        lastTestFix = ['open-settings'];
        return lastTest;
    }
    let token = readSettingsToken();
    let result = await realTestModel(probeHost(host), port, claude.model,
        settingsEffort(claude), undefined, token);
    if (!result.ok && result.statusCode === 401) {
        /* Stale seeded token against requireApiKey: sync the router's
           real key, retry once, and save it so Claude stops retrying. */
        const ensured = await ensureRouterKey(probeHost(host), port);
        if (ensured.key && ensured.key !== token) {
            const retry = await realTestModel(probeHost(host), port, claude.model,
                settingsEffort(claude), undefined, ensured.key);
            if (retry.ok) {
                try { saveClaudeModel(null, claude.model, routerBaseUrl(), ensured.key); } catch (e) { /* test result still true */ }
                result = retry;
            } else { result = retry; }
        }
    }
    setLastTest(result, claude.model);
    return lastTest;
}

/* Pick a model Darren's router can actually call, prove it with a
   real 1-token message, then set it in Claude Code settings. A model
   that fails the call is never saved. */
async function pickModel(provider) {
    const { host, port } = routerAddress();
    const ensured = await ensureRouterKey(probeHost(host), port);
    const token = ensured.key || readSettingsToken();
    const items = await fetchPickerItems(probeHost(host), port, token);
    if (!items.length) {
        vscode.window.showWarningMessage(vscode.l10n.t(
            'No configured provider or combo found in StyxRouter yet. Add a provider in the router dashboard first, then pick a model.'));
        return;
    }
    const current = readClaudeSettings().model;
    const qpItems = [];
    let lastGroup = null;
    for (const item of items) {
        if (item.group !== lastGroup) {
            qpItems.push({ label: item.group, kind: vscode.QuickPickItemKind.Separator });
            lastGroup = item.group;
        }
        qpItems.push({ label: (item.id === current ? '$(check) ' : '') + item.id,
                       description: item.detail, modelId: item.id });
    }
    const picked = await vscode.window.showQuickPick(qpItems, {
        title: vscode.l10n.t('Claude Code model via StyxRouter'),
        placeHolder: vscode.l10n.t('Only combos and configured providers are listed'),
        matchOnDescription: true
    });
    if (!picked || !picked.modelId) { return; }
    const claude = readClaudeSettings();
    const effort = isAnthropicModel(picked.modelId) ? settingsEffort(claude) : null;
    const result = await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification,
          title: vscode.l10n.t('Testing {0} with a real message…', picked.modelId) },
        () => realTestModel(probeHost(host), port, picked.modelId, effort, undefined, token));
    if (!result.ok) {
        setLastTest(result, picked.modelId);
        provider.push();
        vscode.window.showErrorMessage(vscode.l10n.t(
            'Not saved. {0} Pick another model or fix that provider in StyxRouter.', result.reason));
        return;
    }
    try {
        saveClaudeModel(null, picked.modelId, routerBaseUrl(), token);
    } catch (e) {
        vscode.window.showErrorMessage(vscode.l10n.t('Model tested fine but settings were not written: {0}', e.message));
        return;
    }
    setLastTest(result, picked.modelId);
    provider.push();
    const choice = await vscode.window.showInformationMessage(vscode.l10n.t(
        'Claude Code now uses {0} via StyxRouter. Test answered in {1} ms.', picked.modelId, result.ms),
        vscode.l10n.t('Open Claude Code'), vscode.l10n.t('Reload window'));
    if (choice === vscode.l10n.t('Reload window')) {
        vscode.commands.executeCommand('workbench.action.reloadWindow');
    } else if (choice === vscode.l10n.t('Open Claude Code')) {
        vscode.commands.executeCommand('darrencode.openClaudeCode').then(undefined, () =>
            vscode.commands.executeCommand('claude-vscode.primaryEditor.open').then(undefined, () => {}));
    }
}
/* Repair the seeded base URL shape on activation: localhost with a
   trailing /v1 makes Claude call /v1/v1/messages and the panel say
   not routed while the gateway is live. Only that field changes. */
function repairClaudeBaseUrl() {
    const claude = readClaudeSettings();
    if (!claude.valid || !claude.baseUrl) { return false; }
    const fixed = normalizeBaseUrl(claude.baseUrl);
    if (fixed === claude.baseUrl) { return false; }
    try {
        const file = claudeSettingsPath();
        const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
        parsed.env.ANTHROPIC_BASE_URL = fixed;
        const tmp = file + '.tmp-' + process.pid;
        fs.writeFileSync(tmp, JSON.stringify(parsed, null, 2) + '\n', { mode: 0o600 });
        fs.renameSync(tmp, file);
        return true;
    } catch (e) { return false; }
}

async function updateAll(provider) {
    if (updateRunning) { return; }
    await refreshProducts(true);
    const queue = products.filter(needsUpdate);
    if (!queue.length) {
        updateSummary = products.some((p) => !p.bundled && !p.latestLive)
            ? 'npm could not be reached, so latest versions are unknown and nothing was installed. Recheck when you are back online.'
            : 'Everything is already on the latest version.';
        provider.push();
        return;
    }
    updateRunning = true;
    updateSummary = '';
    restartOffered = false;
    restartNote = '';
    provider.push();
    let results;
    try {
        results = await runProductUpdates(products, {
            install: npmInstall,
            readInstalled: async (pkg) => installedPackageVersion(null, pkg),
            onUpdate: (snapshot) => { products = snapshot; provider.push(); }
        });
    } finally {
        updateRunning = false;
    }
    products = results;
    const updated = results.filter((p) => p.phase === 'done');
    const failed = results.filter((p) => p.phase === 'failed');
    restartOffered = updated.some((p) => p.id === 'router');
    const parts = [];
    if (updated.length) {
        parts.push('Updated ' + updated.map((p) => p.name + ' ' + p.latest).join(', ') + '.');
    }
    if (failed.length) {
        parts.push('Failed: ' + failed.map((p) => p.name).join(', ') + ' (see the row for what happened).');
    }
    if (updated.some((p) => p.id === 'room')) {
        parts.push('Restart DarrenCode to run the new Styx Room.');
    }
    updateSummary = parts.join(' ') || 'Nothing needed updating.';
    runtime = Object.assign({}, runtime, { updating: false });
    provider.push();
    const message = 'Styx update finished. ' + updateSummary;
    if (restartOffered) {
        const choice = await vscode.window.showInformationMessage(message, vscode.l10n.t('Restart router'), vscode.l10n.t('Later'));
        if (choice === vscode.l10n.t('Restart router')) { await restartRouter(provider); }
    } else {
        vscode.window.showInformationMessage(message);
    }
}

async function restartRouter(provider) {
    const { host, port } = routerAddress();
    restartNote = 'Restarting router…';
    provider.push();
    const answering = async () => (await probeHttp(probeHost(host), port, ['/health', '/'])).answered;
    let state = null;
    try { state = JSON.parse(fs.readFileSync(childControlPath('state.json'), 'utf8')); }
    catch (e) { state = null; }
    const pid = state && typeof state.pid === 'number' ? state.pid
        : (state && typeof state.ownerPid === 'number' ? state.ownerPid : null);
    if (await answering()) {
        if (!pid) {
            restartNote = state && state.adopted
                ? 'Router is running adopted from another instance and its process is not ours to stop, so it was left running. It already serves Claude; close the other instance first to restart it here.'
                : 'Could not find the router process server.js started, so it was left running. Reopen DarrenCode to run the updated router.';
            provider.push();
            return;
        }
        try {
            fs.mkdirSync(CHILD_CONTROL_DIR, { recursive: true });
            fs.writeFileSync(childControlPath('paused'), '');
        } catch (e) { /* marker best effort; pid stop below still applies */ }
        try { process.kill(pid, 'SIGTERM'); } catch (e) { /* already gone */ }
        let quiet = false;
        for (let i = 0; i < 10 && !quiet; i++) { await sleep(500); quiet = !(await answering()); }
        if (!quiet) {
            try { process.kill(pid, 'SIGKILL'); } catch (e) { /* already gone */ }
            for (let i = 0; i < 20 && !quiet; i++) { await sleep(500); quiet = !(await answering()); }
        }
        if (!quiet) {
            try { fs.unlinkSync(childControlPath('paused')); } catch (e) { /* already clear */ }
            restartNote = 'The router did not stop, so it is still running the old version. Nothing else was changed.';
            provider.push();
            return;
        }
    }
    try {
        fs.mkdirSync(CHILD_CONTROL_DIR, { recursive: true });
        try { fs.unlinkSync(childControlPath('paused')); } catch (e) { /* already clear */ }
        fs.writeFileSync(childControlPath('start'), '');
    } catch (e) {
        restartNote = 'Could not file the router start request (' + (e.code || e.message) + '). Reopen DarrenCode to start it.';
        provider.push();
        return;
    }
    let up = false;
    for (let i = 0; i < 60 && !up; i++) { await sleep(500); up = await answering(); }
    restartOffered = false;
    restartNote = up
        ? 'Router restarted and answering. It now runs the updated install.'
        : 'Router did not come back within 30 seconds. Reopen DarrenCode, or check ~/.styxrouter/launcher.log.';
    if (up && readClaudeSettings().model) { await testConnection(); }
    provider.push();
    vscode.window.showInformationMessage(restartNote);
}

class RouterViewProvider {
    constructor(context) { this.context = context; this.view = undefined; this.timer = undefined; }
    resolveWebviewView(view) {
        this.view = view;
        view.webview.options = dashboardOptions(this.context);
        view.webview.html = dashboardHtml(this.context, view.webview, {
            app: 'router', heading: 'Styx Router',
            tabs: [{ id: 'main', label: 'Gateway' }, { id: 'learning', label: 'Learning' }],
            state: { status: { label: 'Checking', tone: 'busy' }, router: {}, claude: {},
                     products, update: { running: updateRunning }, learning: learningState() }
        });
        view.webview.onDidReceiveMessage(async (m) => {
            if (m.command === 'ready' || m.command === 'refresh' || m.command === 'recheck-products') {
                await refreshProducts(m.command !== 'ready');
                this.push();
            } else if (m.command === 'open') {
                const { host, port } = routerAddress();
                vscode.env.openExternal(vscode.Uri.parse('http://' + host + ':' + port + '/'));
            } else if (m.command === 'terminal') {
                const t = vscode.window.createTerminal({ name: 'Styx Router' });
                t.show(); t.sendText('echo "Styx Router dashboard: http://127.0.0.1:' + routerAddress().port + '/"');
            } else if (m.command === 'open-settings') {
                const doc = await vscode.workspace.openTextDocument(
                    vscode.Uri.file(claudeSettingsPath()));
                await vscode.window.showTextDocument(doc);
            } else if (m.command === 'update-all' || m.command === 'update-runtime') {
                await updateAll(this);
            } else if (m.command === 'restart-router') {
                await restartRouter(this);
            } else if (m.command === 'dismiss-restart') {
                restartOffered = false;
                restartNote = 'The running router keeps its old version until it restarts.';
                this.push();
            } else if (m.command === 'change-model') {
                await pickModel(this);
            } else if (m.command === 'route-test' || m.command === 'test-connection') {
                await testConnection();
                this.push();
            }
        });
        view.onDidChangeVisibility(() => {
            if (view.visible) { this.push(); this.startTimer(); } else { this.stopTimer(); }
        });
        view.onDidDispose(() => { this.view = undefined; this.stopTimer(); });
        refreshProducts(false).then(() => this.push());
        this.push(); this.startTimer();
    }
    startTimer() { this.stopTimer(); this.timer = setInterval(() => this.push(), 30000); }
    stopTimer() { if (this.timer) { clearInterval(this.timer); this.timer = undefined; } }
    async push() {
        if (!this.view) { return; }
        /* Sequence guard: timer and action pushes overlap, and a slow
           older state must never overwrite a newer one. */
        const seq = (this.pushSeq = (this.pushSeq || 0) + 1);
        const s = await routerState();
        if (this.view && seq === this.pushSeq) {
            this.view.webview.postMessage({ command: 'state', state: s });
        }
    }
}
function activate(context) {
    runtimeContext = context;
    repairClaudeBaseUrl();
    const provider = new RouterViewProvider(context);
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider(VIEW_TYPE, provider,
            { webviewOptions: { retainContextWhenHidden: false } }),
        vscode.commands.registerCommand('darrencode.styxRouter.openDashboard', () =>
            vscode.commands.executeCommand('styxRouter.panel.focus')),
        vscode.commands.registerCommand('darrencode.styxRouter.refresh', () => provider.push()),
        vscode.commands.registerCommand('darrencode.styxRouter.openTerminal', () => {
            const t = vscode.window.createTerminal({ name: 'Styx Router' });
            t.show(); t.sendText('echo "Styx Router: http://127.0.0.1:' + routerAddress().port + '/"');
        }),
        vscode.commands.registerCommand('darrencode.styxRouter.testConnection', async () => {
            const result = await testConnection();
            provider.push();
            vscode.window.showInformationMessage(result);
        }),
        vscode.commands.registerCommand('darrencode.styxRouter.updateAll', () => updateAll(provider)),
        vscode.commands.registerCommand('darrencode.styxRouter.changeModel', () => pickModel(provider))
    );
}
function deactivate() {}
module.exports = { activate, deactivate, _test: {
    compareVersions, runtimeStatus, updateCommand,
    readClaudeSettings, parseModelList, isAnthropicModel, settingsEffort,
    buildTestPayload, providerPrefix, realTestModel, REAL_TEST_TIMEOUT_MS,
    PRODUCTS, productStatus, needsUpdate, runProductUpdates,
    installedPackageVersion, latestNpmVersion, pickLatestVersion, npmCliPath,
    normalizeBaseUrl, buildPickerItems, saveClaudeModel, npmErrorDetail, ensureRouterKey, fetchPickerItems
} };
