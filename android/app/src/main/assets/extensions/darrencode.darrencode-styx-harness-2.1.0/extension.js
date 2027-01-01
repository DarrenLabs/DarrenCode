'use strict';
const vscode = require('vscode');
const { execFile, spawn } = require('child_process');
/* Shared dashboard host: every Styx panel renders the same shell from
   media/dashboard.css and media/dashboard.js, loaded as real webview
   resources with a strict CSP. State is retained while hidden so chat
   and scroll survive tab switches, the way Claude Code keeps its panel. */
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
        retainContextWhenHidden: true,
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
function updateCommand(pkg, version) { return 'npm install -g --prefix "$HOME/.local" ' + pkg + '@' + (version || 'latest'); }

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
function latestNpmVersion(context, pkg) {
    const key = 'styxLatest:' + pkg;
    const cached = context.globalState.get(key);
    if (cached && Date.now() - cached.at < 6 * 3600000) { return Promise.resolve(cached.version); }
    return new Promise((resolve) => {
        const req = https.get('https://registry.npmjs.org/' + pkg, { timeout: 3500 }, (res) => {
            let body = '';
            res.on('data', (c) => { if (body.length < 4194304) { body += c; } });
            res.on('end', () => {
                let version = null;
                try { version = pickLatestVersion(JSON.parse(body)); } catch (e) { version = null; }
                if (version) { context.globalState.update(key, { version, at: Date.now() }); }
                resolve(version || (cached && cached.version) || null);
            });
        });
        req.once('timeout', () => { req.destroy(); resolve((cached && cached.version) || null); });
        req.once('error', () => resolve((cached && cached.version) || null));
    });
}
function runtimeStatus(installed, latest) {
    if (!installed) { return 'missing'; }
    if (!latest) { return 'unknown-latest'; }
    const c = compareVersions(installed, latest);
    return c === null ? 'unknown' : (c < 0 ? 'stale' : 'latest');
}

const VIEW_TYPE = 'styxHarness.panel';
let planMode = false;
let stream = [];
let acp = null, acpSessionId = null, chatRunning = false, chatQueue = [];
let sessionsCache = [], permissionWaiters = new Map(), loadingSession = false;
function permissionMode() {
    const v = vscode.workspace.getConfiguration('styxHarness').get('permissionMode', 'ask');
    return ['observe','ask','auto','trusted','plan','accept-edits','dont-ask'].includes(v) ? v : 'ask';
}
function routerModel() {
    try {
        const parsed = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude', 'settings.json'), 'utf8'));
        return typeof parsed.model === 'string' && parsed.model ? parsed.model : 'router default';
    } catch (e) { return 'router default'; }
}
/* ACP client: newline JSON-RPC over stdio to `styx acp`. Streaming
   session/update chunks, session/request_permission approvals bridged
   to the webview (fail-closed server side), session/cancel interrupt. */
class AcpClient {
    constructor(proc, hooks) {
        this.proc = proc; this.hooks = hooks || {}; this.nextId = 1;
        this.pending = new Map(); this.buffer = ''; this.stderrTail = '';
        proc.stdout.setEncoding('utf8');
        proc.stdout.on('data', (d) => this.onData(d));
        if (proc.stderr) { proc.stderr.setEncoding('utf8');
            proc.stderr.on('data', (d) => { this.stderrTail = (this.stderrTail + d).slice(-2000); }); }
        proc.on('exit', (code) => {
            const err = new Error('styx acp exited (' + code + ')' +
                (this.stderrTail.trim() ? ': ' + this.stderrTail.trim().slice(-400) : ''));
            for (const p of this.pending.values()) { p.reject(err); }
            this.pending.clear();
            if (this.hooks.onExit) { this.hooks.onExit(err); }
        });
    }
    onData(d) {
        this.buffer += d;
        let i;
        while ((i = this.buffer.indexOf('\n')) >= 0) {
            const line = this.buffer.slice(0, i).trim(); this.buffer = this.buffer.slice(i + 1);
            if (!line) { continue; }
            let msg; try { msg = JSON.parse(line); } catch (e) { continue; }
            if (msg.method === 'session/update') {
                if (this.hooks.onUpdate) { this.hooks.onUpdate(msg.params || {}); }
            } else if (msg.method === 'session/request_permission') {
                const reply = (result) => this.send({ jsonrpc: '2.0', id: msg.id, result });
                if (this.hooks.onPermission) { this.hooks.onPermission(msg.params || {}, reply); }
                else { reply({ outcome: { outcome: 'selected', optionId: 'reject_once' } }); }
            } else if (msg.id != null && this.pending.has(msg.id)) {
                const p = this.pending.get(msg.id); this.pending.delete(msg.id);
                if (msg.error) { p.reject(new Error(msg.error.message || 'ACP error')); }
                else { p.resolve(msg.result || {}); }
            }
        }
    }
    send(obj) { this.proc.stdin.write(JSON.stringify(obj) + '\n'); }
    request(method, params) {
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            this.send({ jsonrpc: '2.0', id, method, params: params || {} });
        });
    }
    notify(method, params) { this.send({ jsonrpc: '2.0', method, params: params || {} }); }
    dispose() { try { this.proc.stdin.end(); } catch (e) {} try { this.proc.kill(); } catch (e) {} }
}
function parseSessionsList(stdout) {
    return String(stdout || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
        const m = l.match(/^(\S+)\s+(\S+)\s*(.*)$/);
        return m ? { id: m[1], status: m[2], title: m[3] || m[1] } : null;
    }).filter(Boolean).slice(0, 50);
}
let runtime = { installed: null, latest: null, status: 'checking', updating: false, error: '' };
let runtimeContext = null;
/* Windows cannot exec npm's .cmd shims without a shell, and `styx` on PATH
   there may be Styx Room, so the harness entry script is found by package
   and run with the editor's own runtime. Everywhere else the CLI is the
   command itself. */
const WINDOWS = process.platform === 'win32';
function cliCommand(cli, args) {
    return WINDOWS ? { file: process.execPath, args: [cli].concat(args) } : { file: cli, args };
}
function cliOptions(options) {
    return WINDOWS ? Object.assign({ windowsHide: true,
        env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }) }, options) : options;
}
function runFile(cli, args, options, done) {
    const c = cliCommand(cli, args);
    return execFile(c.file, c.args, cliOptions(options), done);
}
function cliPath() {
    if (WINDOWS) {
        const entry = path.join('node_modules', 'styx-harness', 'bin', 'styx.js');
        return [path.join(os.homedir(), '.local', entry),
                process.env.APPDATA && path.join(process.env.APPDATA, 'npm', entry)]
            .filter(Boolean).find((c) => fs.existsSync(c)) || null;
    }
    const candidates = [path.join(os.homedir(), '.local', 'bin', 'styx'),
                        path.join(os.homedir(), '.styx', 'bin', 'styx')];
    for (const c of candidates) { if (fs.existsSync(c)) { return c; } }
    for (const dir of (process.env.PATH || '').split(':')) {
        const c = path.join(dir, 'styx');
        if (dir && fs.existsSync(c)) { return c; }
    }
    return null;
}
function state() {
    const cli = cliPath();
    return {
        status: cli ? { label: 'Agent ready', tone: 'ok' } : { label: 'CLI not installed', tone: 'down' },
        cliInstalled: Boolean(cli), planMode, stream, runtime, running: chatRunning,
        queue: chatQueue.slice(), permissionMode: permissionMode(),
        model: routerModel(), provider: 'Styx Router',
        contextUsed: 0, contextCap: 200000, contextPct: 0, cost: null,
        sessions: sessionsCache, checkpoints: 0, learning: learningState(),
        profiles: [], gateway: {}
    };
}

function installedVersion(cli) {
    return new Promise((resolve) => {
        if (!cli) { resolve(null); return; }
        runFile(cli, ['--version'], { timeout: 10000 }, (err, stdout, stderr) => {
            const m = String(stdout || stderr || '').match(/(\d+\.\d+\.\d+)/);
            resolve(m ? m[1] : null);
        });
    });
}
async function refreshRuntime(provider, allowUpdate) {
    if (!runtimeContext) { return runtime; }
    const cli = cliPath();
    const [installed, latest] = await Promise.all([
        installedVersion(cli), latestNpmVersion(runtimeContext, 'styx-harness')]);
    runtime = { installed, latest, status: runtimeStatus(installed, latest), updating: false, error: '' };
    if (provider) { provider.push(); }
    const auto = vscode.workspace.getConfiguration('styxHarness').get('autoUpdate', true);
    if (allowUpdate && auto && (runtime.status === 'stale' || runtime.status === 'missing')) {
        await updateRuntime(provider);
    }
    return runtime;
}
function updateRuntime(provider) {
    if (runtime.updating) { return Promise.resolve(runtime); }
    runtime = Object.assign({}, runtime, { updating: true, error: '' });
    if (provider) { provider.push(); provider.append({ role: 'tool', tool: 'Styx update', summary: updateCommand('styx-harness', runtime.latest) }); }
    return new Promise((resolve) => {
        const npm = WINDOWS && path.join(vscode.env.appRoot, 'darrencode', 'npm', 'bin', 'npm-cli.js');
        const install = npm
            ? { file: process.execPath, args: [npm, 'install', '-g', '--prefix', path.join(os.homedir(), '.local'),
                '--no-audit', '--no-fund', 'styx-harness@' + (runtime.latest || 'latest')] }
            : { file: 'sh', args: ['-lc', updateCommand('styx-harness', runtime.latest)] };
        execFile(install.file, install.args, cliOptions({ timeout: 600000, maxBuffer: 4194304 }), async (err, stdout, stderr) => {
            if (err) {
                runtime = Object.assign({}, runtime, { updating: false,
                    error: String(stderr || err.message || 'update failed').slice(-600) });
                if (provider) { provider.append({ role: 'agent', text: 'Styx update failed. The installed version is still ' +
                    (runtime.installed || 'missing') + '; latest known is ' + (runtime.latest || 'unknown') + '. ' + runtime.error }); provider.push(); }
                resolve(runtime); return;
            }
            await refreshRuntime(provider, false);
            if (provider) { provider.append({ role: 'agent', text: 'Styx Harness is now ' + (runtime.installed || 'unknown') +
                ' (latest known ' + (runtime.latest || 'unknown') + ').' }); }
            resolve(runtime);
        });
    });
}
class HarnessViewProvider {
    constructor(context) { this.context = context; this.view = undefined; }
    resolveWebviewView(view) {
        this.view = view;
        view.webview.options = dashboardOptions(this.context);
        view.webview.html = dashboardHtml(this.context, view.webview, {
            app: 'harness', heading: 'Styx Harness',
            tabs: [{ id: 'chat', label: 'Chat' }, { id: 'sessions', label: 'Sessions' },
                   { id: 'learning', label: 'Learning' }, { id: 'profiles', label: 'Profiles' }],
            state: state()
        });
        view.webview.onDidReceiveMessage((m) => this.onMessage(m));
        refreshRuntime(this, true);
        view.onDidDispose(() => { this.view = undefined; });
    }
    push() { if (this.view) { this.view.webview.postMessage({ command: 'state', state: state() }); } }
    append(item) {
        stream.push(item);
        if (this.view) { this.view.webview.postMessage({ command: 'append', item }); }
    }
    onMessage(m) {
        if (m.command === 'ready' || m.command === 'refresh') { refreshRuntime(this, true); this.loadSessions(); }
        else if (m.command === 'update-runtime') { updateRuntime(this); }
        else if (m.command === 'terminal') { openTerminal(); }
        else if (m.command === 'prompt') { this.enqueue(String(m.text || '')); }
        else if (m.command === 'interrupt') { this.interrupt(); }
        else if (m.command === 'queue-cancel') {
            chatQueue.splice(Number(m.index || 0), 1); this.push();
        } else if (m.command === 'approve' || m.command === 'deny') {
            const waiter = permissionWaiters.get(String(m.id || ''));
            if (waiter) {
                permissionWaiters.delete(String(m.id || ''));
                waiter({ outcome: { outcome: 'selected',
                    optionId: m.command === 'approve' ? 'allow_once' : 'reject_once' } });
                this.append({ role: 'agent', text: m.command === 'approve'
                    ? 'Approved exactly that, once.' : 'Denied. Nothing ran.' });
            }
        } else if (m.command === 'session-open') { this.openSession(String(m.id || '')); }
        else if (m.command === 'new-session') { this.newSession(); }
        else if (m.command === 'permission-mode') {
            const modes = ['ask', 'accept-edits', 'plan', 'dont-ask'];
            const next = modes[(modes.indexOf(permissionMode()) + 1) % modes.length];
            vscode.workspace.getConfiguration('styxHarness')
                .update('permissionMode', next, vscode.ConfigurationTarget.Global)
                .then(() => { this.restartAcp(); this.push(); });
        } else if (m.command === 'inbox-approve' || m.command === 'inbox-reject') {
            runCli(['memory', m.command === 'inbox-approve' ? 'approve' : 'reject', String(m.index || '')],
                   () => this.push());
        } else if (m.command === 'rewind') { openTerminal('styx checkpoints list'); }
    }
    cwd() {
        const folders = vscode.workspace.workspaceFolders || [];
        return folders.length ? folders[0].uri.fsPath : os.homedir();
    }
    loadSessions() {
        const cli = cliPath(); if (!cli) { return; }
        runFile(cli, ['sessions', 'list'], { cwd: this.cwd(), timeout: 30000 },
            (err, stdout) => { if (!err) { sessionsCache = parseSessionsList(stdout); this.push(); } });
    }
    restartAcp() {
        if (acp) { acp.dispose(); acp = null; }
        acpSessionId = null;
    }
    async ensureAcp() {
        if (acp && acpSessionId) { return acp; }
        const cli = cliPath();
        if (!cli) { throw new Error('Styx harness CLI is not installed yet.'); }
        if (!acp) {
            const args = ['acp', '--base-url', 'http://127.0.0.1:20128',
                          '--permission-mode', planMode ? 'plan' : permissionMode()];
            const model = routerModel();
            if (model !== 'router default') { args.push('--model', model); }
            const c = cliCommand(cli, args);
            const proc = spawn(c.file, c.args, cliOptions({ cwd: this.cwd() }));
            acp = new AcpClient(proc, {
                onUpdate: (params) => this.onAcpUpdate(params),
                onPermission: (params, reply) => this.onPermission(params, reply),
                onExit: () => { acp = null; acpSessionId = null; chatRunning = false; this.push(); }
            });
            await acp.request('initialize', { protocolVersion: 1, clientCapabilities: {} });
        }
        if (!acpSessionId) {
            const r = await acp.request('session/new', { cwd: this.cwd(), mcpServers: [] });
            acpSessionId = r.sessionId;
        }
        return acp;
    }
    onAcpUpdate(params) {
        const u = params.update || {};
        const text = u.content && u.content.type === 'text' ? u.content.text : '';
        if (!text) { return; }
        if (u.sessionUpdate === 'user_message_chunk') {
            this.append({ role: 'user', text }); return;
        }
        if (u.sessionUpdate !== 'agent_message_chunk') { return; }
        const last = stream[stream.length - 1];
        if (last && last.role === 'agent' && last.streaming) {
            last.text += text;
            if (this.view) { this.view.webview.postMessage({ command: 'chunk', text }); }
        } else {
            this.append({ role: 'agent', text, streaming: true });
        }
    }
    onPermission(params, reply) {
        const tc = params.toolCall || {};
        const raw = tc.rawInput || {};
        const id = tc.toolCallId || ('perm-' + Date.now());
        permissionWaiters.set(id, reply);
        this.append({ role: 'approval', id,
            text: (tc.title || 'Approval needed') +
                (raw.command_or_key ? '\n' + raw.command_or_key : '') +
                (raw.reasons && raw.reasons.length ? '\n' + raw.reasons.join('; ') : ''),
            diff: raw.detail ? String(raw.detail).split('\n') : [] });
    }
    enqueue(text) {
        const trimmed = text.trim();
        if (!trimmed) { return; }
        if (trimmed === '/plan') { planMode = true; this.restartAcp(); this.push(); return; }
        if (trimmed === '/build') { planMode = false; this.restartAcp(); this.push(); return; }
        if (trimmed === '/clear') { this.newSession(); return; }
        if (trimmed.startsWith('/')) {
            const tabFor = { '/memory': 'learning', '/inbox': 'learning', '/journey': 'learning',
                             '/context': 'sessions', '/skills': 'learning' };
            const tab = tabFor[trimmed.split(' ')[0]];
            if (tab && this.view) { this.view.webview.postMessage({ command: 'tab', tab }); return; }
            openTerminal('styx ' + trimmed.slice(1));
            return;
        }
        if (chatRunning) { chatQueue.push(trimmed); this.push(); return; }
        this.runPrompt(trimmed);
    }
    async runPrompt(trimmed) {
        chatRunning = true; this.push();
        try {
            await refreshRuntime(this, true);
            const client = await this.ensureAcp();
            const blocks = [{ type: 'text', text: trimmed }];
            const result = await client.request('session/prompt',
                { sessionId: acpSessionId, prompt: blocks });
            const last = stream[stream.length - 1];
            if (last && last.streaming) { delete last.streaming; }
            if (result.stopReason === 'cancelled') {
                this.append({ role: 'agent', text: 'Interrupted.' });
            }
        } catch (err) {
            const last = stream[stream.length - 1];
            if (last && last.streaming) { delete last.streaming; }
            this.append({ role: 'agent', text: 'Styx could not run that: ' + err.message +
                ' Check the Router panel model test, then retry.' });
        }
        chatRunning = false; this.push(); this.loadSessions();
        const next = chatQueue.shift();
        if (next) { this.append({ role: 'user', text: next }); this.runPrompt(next); }
    }
    interrupt() {
        if (acp && acpSessionId && chatRunning) {
            acp.notify('session/cancel', { sessionId: acpSessionId });
        }
        chatQueue = []; this.push();
    }
    newSession() {
        this.interrupt();
        stream = []; acpSessionId = null; this.push();
        if (this.view) { this.view.webview.postMessage({ command: 'tab', tab: 'chat' }); }
    }
    async openSession(id) {
        if (!id || chatRunning) { return; }
        try {
            const client = await this.ensureAcp();
            stream = []; loadingSession = true; this.push();
            acpSessionId = id;
            await client.request('session/load',
                { sessionId: id, cwd: this.cwd(), mcpServers: [] });
            loadingSession = false;
            const last = stream[stream.length - 1];
            if (last && last.streaming) { delete last.streaming; }
            if (this.view) { this.view.webview.postMessage({ command: 'tab', tab: 'chat' }); }
            this.push();
        } catch (err) {
            loadingSession = false;
            this.append({ role: 'agent', text: 'Could not open that session: ' + err.message });
        }
    }
}
function runCli(args, done) {
    const cli = cliPath();
    if (!cli) { vscode.window.showWarningMessage(vscode.l10n.t('Styx harness CLI is not installed yet.')); return; }
    runFile(cli, args, { timeout: 60000 }, () => { if (done) { done(); } });
}
function openTerminal(command) {
    const local = path.join(os.homedir(), '.local');
    const terminal = vscode.window.createTerminal(WINDOWS
        ? { name: 'Styx Harness', env: { PATH: local + path.delimiter + (process.env.PATH || '') } }
        : { name: 'Styx Harness' });
    terminal.show();
    terminal.sendText(command || (cliPath() ? 'styx repl' :
        'echo "Styx harness CLI (styx) is not on PATH yet. Install it, then run: styx repl"'));
}
function activate(context) {
    runtimeContext = context;
    const provider = new HarnessViewProvider(context);
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider(VIEW_TYPE, provider,
            { webviewOptions: { retainContextWhenHidden: true } }),
        vscode.commands.registerCommand('darrencode.styxHarness.openPanel', () =>
            vscode.commands.executeCommand('styxHarness.panel.focus')),
        vscode.commands.registerCommand('darrencode.styxHarness.openTerminal', () => openTerminal()),
        vscode.commands.registerCommand('darrencode.styxHarness.newSession', () => {
            provider.newSession();
            vscode.commands.executeCommand('styxHarness.panel.focus');
        }),
        vscode.commands.registerCommand('darrencode.styxHarness.interrupt', () => provider.interrupt()),
        vscode.commands.registerCommand('darrencode.styxHarness.history', () => {
            provider.loadSessions();
            vscode.commands.executeCommand('styxHarness.panel.focus');
        })
    );
}
function deactivate() { if (acp) { acp.dispose(); acp = null; } }
module.exports = { activate, deactivate, _test: { compareVersions, runtimeStatus, updateCommand, pickLatestVersion, AcpClient, parseSessionsList } };
