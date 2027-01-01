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

const VIEW_TYPE = 'styxStack.hub';
let EXT_PATH = '';
const PARTS = [
    { id: 'router', name: 'Styx Router', desc: 'Model gateway. One endpoint, every provider.',
      host: '127.0.0.1', port: 20128, paths: ['/health', '/'], view: 'styxRouter.panel.focus' },
    { id: 'room', name: 'StyxRoom', desc: 'Agent room with shared graph memory.',
      host: '127.0.0.1', port: 8787, paths: ['/health', '/'], view: 'superhive.room.focus' },
    { id: 'harness', name: 'Styx Harness', desc: 'Coding agent. Chat, diffs, exact approvals.',
      cli: true, view: 'styxHarness.panel.focus' },
    { id: 'skills', name: 'Styx Skills', desc: 'Skill library with curator state.',
      skills: true, view: 'styxSkills.library.focus' }
];
function cliInstalled() {
    if (process.platform === 'win32') {
        const entry = path.join('node_modules', 'styx-harness', 'bin', 'styx.js');
        return [path.join(os.homedir(), '.local', entry), path.join(process.env.APPDATA || '', 'npm', entry)]
            .some((c) => fs.existsSync(c));
    }
    const candidates = [path.join(os.homedir(), '.local', 'bin', 'styx')];
    for (const dir of (process.env.PATH || '').split(':')) {
        if (dir) { candidates.push(path.join(dir, 'styx')); }
    }
    return candidates.some((c) => fs.existsSync(c));
}
function skillCount() {
    let n = 0;
    for (const dir of [path.join(os.homedir(), '.claude', 'skills'),
                       path.join(os.homedir(), '.styx', 'skills')]) {
        try {
            n += fs.readdirSync(dir, { withFileTypes: true })
                .filter((e) => e.isDirectory() && fs.existsSync(path.join(dir, e.name, 'SKILL.md'))).length;
        } catch (e) { /* absent library counts as zero, honestly */ }
    }
    return n;
}
async function stackState() {
    const parts = [];
    for (const part of PARTS) {
        let tone = 'busy'; let label = 'Checking';
        if (part.cli) {
            const ok = cliInstalled();
            tone = ok ? 'ok' : 'down'; label = ok ? 'CLI ready' : 'CLI missing';
        } else if (part.skills) {
            const n = skillCount();
            tone = n ? 'ok' : 'busy'; label = n + ' installed';
        } else {
            const r = await probeHttp(part.host, part.port, part.paths);
            tone = r.answered ? 'ok' : 'down'; label = r.answered ? 'Live' : 'Down';
        }
        parts.push({ id: part.id, name: part.name, desc: part.desc, tone, label });
    }
    const live = parts.filter((p) => p.tone === 'ok').length;
    return {
        status: { label: live + ' of ' + parts.length + ' live', tone: live === parts.length ? 'ok' : 'busy' },
        parts, learning: learningState(), profiles: [], gateway: {},
        skillsBundle: skillsBundleState(EXT_PATH, os.homedir())
    };
}
class StackViewProvider {
    constructor(context) { this.context = context; this.view = undefined; this.timer = undefined; }
    resolveWebviewView(view) {
        this.view = view;
        view.webview.options = dashboardOptions(this.context);
        view.webview.html = dashboardHtml(this.context, view.webview, {
            app: 'stack', heading: 'StyxStack',
            tabs: [{ id: 'main', label: 'Stack' }, { id: 'learning', label: 'Learning' },
                   { id: 'profiles', label: 'Profiles' }],
            state: { status: { label: 'Checking', tone: 'busy' }, parts: [], learning: learningState() }
        });
        view.webview.onDidReceiveMessage((m) => {
            if (m.command === 'ready' || m.command === 'refresh') { this.push(); }
            else if (m.command === 'launch') {
                const part = PARTS.find((p) => p.id === m.target);
                if (part) { vscode.commands.executeCommand(part.view); }
            } else if (m.command === 'update-skills') {
                updateSkills(this.context).then(() => this.push());
            } else if (m.command === 'open-skill') {
                const file = vscode.Uri.joinPath(this.context.extensionUri, 'skills', 'styxstack', 'SKILL.md');
                vscode.workspace.openTextDocument(file).then((doc) => vscode.window.showTextDocument(doc));
            }
        });
        view.onDidChangeVisibility(() => {
            if (view.visible) { this.push(); this.startTimer(); } else { this.stopTimer(); }
        });
        view.onDidDispose(() => { this.view = undefined; this.stopTimer(); });
        this.push(); this.startTimer();
    }
    startTimer() { this.stopTimer(); this.timer = setInterval(() => this.push(), 30000); }
    stopTimer() { if (this.timer) { clearInterval(this.timer); this.timer = undefined; } }
    async push() {
        if (!this.view) { return; }
        /* Sequence guard: timer and action pushes overlap, and a slow
           older state must never overwrite a newer one. */
        const seq = (this.pushSeq = (this.pushSeq || 0) + 1);
        const s = await stackState();
        if (this.view && seq === this.pushSeq) {
            this.view.webview.postMessage({ command: 'state', state: s });
        }
    }
}

/* Claude skills bundle: the curated library ships inside this
   extension (skills/ plus skills-manifest.json), so seeding and the
   offline fallback need no network. Update fetches the same paths
   from the DarrenCode repo and falls back to the bundled copy.
   Install is staged and hash-verified before any swap; each skill
   swaps by rename with the previous copy kept in a timestamped
   backup, and a failure mid-swap rolls every swapped skill back.
   A skill the user edited (its SKILL.md no longer matches the
   installed marker) is preserved on seeding and backed up, never
   silently overwritten, on an explicit update. settings.json and
   any token in it are never read or touched here. */
const https = require('https');
const SKILLS_RAW = 'https://raw.githubusercontent.com/DarthSandD/DarrenCode/main/extensions/styx-stack/';
const ROUTER_START = '<!-- styx-skills-router:start -->';
const ROUTER_END = '<!-- styx-skills-router:end -->';
function sha256(data) { return crypto.createHash('sha256').update(data).digest('hex'); }
function bundledManifest(extPath) {
    return JSON.parse(fs.readFileSync(path.join(extPath, 'skills-manifest.json'), 'utf8'));
}
function installedMarker(home) {
    try {
        return JSON.parse(fs.readFileSync(
            path.join(home, '.claude', 'skills', '.styx-bundle.json'), 'utf8'));
    } catch (e) { return null; }
}
function skillsBundleState(extPath, home) {
    let bundled = null;
    try { bundled = bundledManifest(extPath); } catch (e) { /* shown as missing */ }
    const marker = installedMarker(home || os.homedir());
    const counts = {};
    if (bundled) {
        for (const s of bundled.skills) { counts[s.tier] = (counts[s.tier] || 0) + 1; }
    }
    return {
        installedVersion: marker ? marker.bundleVersion : null,
        bundledVersion: bundled ? bundled.bundleVersion : null,
        count: bundled ? bundled.skills.length : 0,
        counts,
        upToDate: !!(marker && bundled && marker.bundleVersion === bundled.bundleVersion)
    };
}
function mergeRouter(claudeMd, routerText) {
    const block = routerText.trim();
    if (!claudeMd) { return block + '\n'; }
    const start = claudeMd.indexOf(ROUTER_START);
    const end = claudeMd.indexOf(ROUTER_END);
    if (start >= 0 && end > start) {
        return claudeMd.slice(0, start) + block + claudeMd.slice(end + ROUTER_END.length);
    }
    return claudeMd.replace(/\n*$/, '\n\n') + block + '\n';
}
/* readFile(rel) returns a Buffer for a bundle-relative path such as
   skills/<name>/SKILL.md, skills-manifest.json or CLAUDE-router.md.
   opts: { home, force, failAt } - failAt exists for the rollback test. */
async function installBundle(manifest, readFile, opts) {
    const home = (opts && opts.home) || os.homedir();
    const force = !!(opts && opts.force);
    const root = path.join(home, '.claude', 'skills');
    const marker = installedMarker(home);
    fs.mkdirSync(root, { recursive: true });
    const staging = fs.mkdtempSync(path.join(root, '.styx-staging-'));
    const backup = path.join(home, '.claude',
        'skills-backup-' + new Date().toISOString().replace(/[:.]/g, '-'));
    const preserved = [];
    const plan = [];
    try {
        for (const skill of manifest.skills) {
            const dest = path.join(root, skill.name);
            const destSkill = path.join(dest, 'SKILL.md');
            if (fs.existsSync(destSkill) && !force) {
                const known = marker && marker.skills && marker.skills[skill.name];
                const current = sha256(fs.readFileSync(destSkill));
                if (current === skill.sha256) { continue; }
                if (!known || known !== current) { preserved.push(skill.name); continue; }
            }
            for (const file of skill.files) {
                const data = await readFile('skills/' + skill.name + '/' + file.path);
                if (sha256(data) !== file.sha256) {
                    throw new Error('hash mismatch: ' + skill.name + '/' + file.path);
                }
                const target = path.join(staging, skill.name, file.path);
                fs.mkdirSync(path.dirname(target), { recursive: true });
                fs.writeFileSync(target, data);
            }
            plan.push(skill.name);
        }
        const routerText = (await readFile('CLAUDE-router.md')).toString('utf8');
        const swapped = [];
        try {
            for (const name of plan) {
                if (opts && opts.failAt === name) { throw new Error('injected failure at ' + name); }
                const dest = path.join(root, name);
                if (fs.existsSync(dest)) {
                    fs.mkdirSync(backup, { recursive: true });
                    fs.renameSync(dest, path.join(backup, name));
                }
                swapped.push(name);
                fs.renameSync(path.join(staging, name), dest);
            }
        } catch (e) {
            for (const name of swapped) {
                fs.rmSync(path.join(root, name), { recursive: true, force: true });
                const old = path.join(backup, name);
                if (fs.existsSync(old)) { fs.renameSync(old, path.join(root, name)); }
            }
            throw e;
        }
        const skills = {};
        for (const s of manifest.skills) { skills[s.name] = s.sha256; }
        for (const name of preserved) {
            if (marker && marker.skills && marker.skills[name]) {
                skills[name] = marker.skills[name];
            } else { delete skills[name]; }
        }
        fs.writeFileSync(path.join(root, '.styx-bundle.json'), JSON.stringify({
            bundleVersion: manifest.bundleVersion,
            installedAt: new Date().toISOString(), skills
        }, null, 2) + '\n');
        const claudeMdPath = path.join(home, '.claude', 'CLAUDE.md');
        let before = '';
        try { before = fs.readFileSync(claudeMdPath, 'utf8'); } catch (e) { /* created below */ }
        const after = mergeRouter(before, routerText);
        if (after !== before) {
            if (before) { fs.writeFileSync(claudeMdPath + '.bak', before); }
            fs.writeFileSync(claudeMdPath, after);
        }
        return { installed: plan, preserved, backup: fs.existsSync(backup) ? backup : null,
                 bundleVersion: manifest.bundleVersion };
    } finally {
        fs.rmSync(staging, { recursive: true, force: true });
    }
}
function localReader(extPath) {
    return async (rel) => fs.readFileSync(path.join(extPath, rel));
}
function fetchText(url) {
    return new Promise((resolve, reject) => {
        https.get(url, { timeout: 20000 }, (res) => {
            if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
            const chunks = [];
            res.on('data', (c) => chunks.push(c));
            res.on('end', () => resolve(Buffer.concat(chunks)));
        }).on('error', reject).on('timeout', function () { this.destroy(new Error('timeout')); });
    });
}
async function seedSkills(context) {
    const manifest = bundledManifest(context.extensionPath);
    const marker = installedMarker(os.homedir());
    if (marker && marker.bundleVersion === manifest.bundleVersion) { return; }
    await installBundle(manifest, localReader(context.extensionPath), {});
}
/* A failed seed leaves the library empty, so it is said out loud, once
   per distinct reason rather than on every activation. */
function reportSeedFailure(context, error) {
    if (context.globalState.get('skillsSeedFailure') === error.message) { return; }
    context.globalState.update('skillsSeedFailure', error.message);
    vscode.window.showErrorMessage(vscode.l10n.t(
        'StyxStack skills update failed, previous skills kept: {0}', error.message));
}
async function updateSkills(context) {
    const bundled = bundledManifest(context.extensionPath);
    let manifest = bundled;
    let reader = localReader(context.extensionPath);
    let source = 'bundled';
    try {
        const remote = JSON.parse((await fetchText(SKILLS_RAW + 'skills-manifest.json')).toString('utf8'));
        if (remote && Array.isArray(remote.skills) && remote.bundleVersion) {
            manifest = remote;
            reader = async (rel) => fetchText(SKILLS_RAW + rel.split('/').map(encodeURIComponent).join('/'));
            source = 'online';
        }
    } catch (e) { /* offline: the bundled copy is the fallback, installed below */ }
    try {
        const result = await installBundle(manifest, reader, { force: true });
        vscode.window.showInformationMessage(vscode.l10n.t(
            'StyxStack skills {0} installed ({1} updated, {2}). Restart Claude to load them.',
            manifest.bundleVersion, result.installed.length,
            result.backup ? source + vscode.l10n.t(', previous copies backed up') : source));
    } catch (e) {
        vscode.window.showErrorMessage(vscode.l10n.t(
            'StyxStack skills update failed, previous skills kept: {0}', e.message));
    }
}

function activate(context) {
    EXT_PATH = context.extensionPath;
    /* Seeding retries on the next activation. */
    seedSkills(context).then(
        () => context.globalState.update('skillsSeedFailure', undefined),
        (e) => reportSeedFailure(context, e));
    const provider = new StackViewProvider(context);
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider(VIEW_TYPE, provider,
            { webviewOptions: { retainContextWhenHidden: false } }),
        vscode.commands.registerCommand('darrencode.styxStack.openHub', () =>
            vscode.commands.executeCommand('styxStack.hub.focus')),
        vscode.commands.registerCommand('darrencode.styxStack.refresh', () => provider.push()),
        vscode.commands.registerCommand('darrencode.styxStack.updateSkills', () => updateSkills(context))
    );
}
function deactivate() {}
module.exports = { activate, deactivate,
    _test: { installBundle, mergeRouter, skillsBundleState, localReader,
        reportSeedFailure } };
