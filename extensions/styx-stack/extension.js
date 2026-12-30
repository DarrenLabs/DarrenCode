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
        skillsBundle: skillsBundleState(EXT_PATH, os.homedir()),
        tokens: tokenUsageState(os.homedir())
    };
}

/* Live token usage and cache health, read from Claude Code transcripts
   (under ~/.claude/projects, one .jsonl per session). Only usage numbers, model names,
   timestamps and the workspace folder name leave this module: message
   text, tool inputs and every credential stay on disk unread. Parsing
   is cached per file by mtime and size, so the 5 second live check
   re-reads only the transcript that just grew. Cost is an estimate
   from the price table below, never a bill: models routed through
   StyxRouter under combo names have no known price and show tokens
   only, honestly labelled. */
const TOKEN_PRICES = [
    { match: /opus-(4-[5-9]|5)/, input: 5, output: 25 },
    { match: /opus/, input: 15, output: 75 },
    { match: /sonnet/, input: 3, output: 15 },
    { match: /haiku/, input: 1, output: 5 }
];
const CORE_SKILLS = new Set([
    'karpathy-guidelines', 'coding', 'copywriting', 'humanizer',
    'auto-skill-router', 'product-retention-ux', 'frontend-design-official',
    'archify', 'security-audit', 'publication-checklist',
    'real-surface-proof', 'styxstack'
]);
function priceFor(model) {
    const name = String(model || '').toLowerCase();
    for (const row of TOKEN_PRICES) {
        if (row.match.test(name)) { return row; }
    }
    return null;
}
function turnCost(turn) {
    const price = priceFor(turn.model);
    if (!price) { return null; }
    /* Anthropic cache pricing relative to base input: read 0.1x,
       5 minute write 1.25x, 1 hour write 2x. */
    const write5 = turn.cacheWrite5m != null ? turn.cacheWrite5m : turn.cacheWrite;
    const write1 = turn.cacheWrite1h || 0;
    return (turn.input * price.input +
        turn.cacheRead * price.input * 0.1 +
        write5 * price.input * 1.25 +
        write1 * price.input * 2 +
        turn.output * price.output) / 1000000;
}
function num(v) { return typeof v === 'number' && isFinite(v) && v > 0 ? v : 0; }
function parseTranscript(text, fallbackSession) {
    const byId = new Map();
    const turns = [];
    for (const line of String(text || '').split('\n')) {
        if (!line || line.indexOf('"usage"') < 0) { continue; }
        let entry;
        try { entry = JSON.parse(line); } catch (e) { continue; }
        const msg = entry && entry.message;
        const usage = msg && msg.usage;
        if (!usage || typeof usage !== 'object') { continue; }
        const model = String(msg.model || '');
        if (!model || model === '<synthetic>') { continue; }
        const split = usage.cache_creation || {};
        const turn = {
            id: String(msg.id || entry.requestId || entry.uuid || ''),
            ts: String(entry.timestamp || ''),
            session: String(entry.sessionId || fallbackSession || ''),
            project: entry.cwd ? path.basename(String(entry.cwd)) : '',
            model,
            input: num(usage.input_tokens),
            output: num(usage.output_tokens),
            cacheRead: num(usage.cache_read_input_tokens),
            cacheWrite: num(usage.cache_creation_input_tokens),
            cacheWrite5m: split.ephemeral_5m_input_tokens != null
                ? num(split.ephemeral_5m_input_tokens) : null,
            cacheWrite1h: num(split.ephemeral_1h_input_tokens)
        };
        if (!turn.input && !turn.output && !turn.cacheRead && !turn.cacheWrite) { continue; }
        /* Streaming rewrites the same assistant message with growing
           output_tokens. Keep the largest copy, count it once. */
        if (turn.id && byId.has(turn.id)) {
            const prev = byId.get(turn.id);
            if (turn.output >= prev.output) { Object.assign(prev, turn); }
            continue;
        }
        if (turn.id) { byId.set(turn.id, turn); }
        turns.push(turn);
    }
    return turns;
}
function hitPct(agg) {
    const denom = agg.input + agg.cacheRead + agg.cacheWrite;
    return denom > 0 ? Math.round(agg.cacheRead / denom * 100) : null;
}
function summarizeTurns(turns) {
    const agg = { turns: turns.length, input: 0, output: 0, cacheRead: 0,
                  cacheWrite: 0, cost: 0, pricedTurns: 0 };
    for (const turn of turns) {
        agg.input += turn.input;
        agg.output += turn.output;
        agg.cacheRead += turn.cacheRead;
        agg.cacheWrite += turn.cacheWrite;
        const cost = turnCost(turn);
        if (cost != null) { agg.cost += cost; agg.pricedTurns++; }
    }
    agg.hitPct = hitPct(agg);
    agg.costKnown = agg.pricedTurns > 0;
    agg.costComplete = agg.pricedTurns === agg.turns;
    return agg;
}
function wasteWarnings(agg, turns, prefix) {
    const warnings = [];
    if (agg.turns >= 4 && agg.hitPct != null && agg.hitPct < 50 && agg.cacheWrite > 0) {
        warnings.push('Cache hit rate is ' + agg.hitPct + '% over ' + agg.turns +
            ' turns. The stable prefix is changing between turns, or sessions ' +
            'restart before the cache pays back. Keep CLAUDE.md, skills and ' +
            'MCP servers unchanged mid-session.');
    }
    if (agg.turns >= 4 && agg.cacheWrite > agg.cacheRead && agg.cacheWrite > 20000) {
        warnings.push('Cache writes (' + agg.cacheWrite + ') exceed cache reads (' +
            agg.cacheRead + '). You pay the write premium without collecting ' +
            'the read discount: longer sessions on one model fix this.');
    }
    const models = new Set(turns.map((t) => t.model));
    if (models.size > 1 && agg.turns >= 4) {
        warnings.push(models.size + ' models in this session (' +
            Array.from(models).join(', ') + '). Switching model discards the ' +
            'prompt cache, so the next turn rewrites the whole prefix.');
    }
    let expired = 0;
    for (let i = 1; i < turns.length; i++) {
        const gap = Date.parse(turns[i].ts) - Date.parse(turns[i - 1].ts);
        if (gap > 5 * 60 * 1000 && turns[i].cacheWrite > 10000 &&
            turns[i].cacheRead < turns[i].cacheWrite) { expired++; }
    }
    if (expired > 0) {
        warnings.push(expired + ' turn(s) rewrote a large prefix after a gap ' +
            'over 5 minutes. The default cache lifetime expired; batch ' +
            'questions instead of returning to a cold session.');
    }
    const biggest = turns.reduce((m, t) =>
        Math.max(m, t.input + t.cacheRead + t.cacheWrite), 0);
    if (biggest > 150000) {
        warnings.push('Largest turn carried ' + biggest + ' input-side tokens. ' +
            'Compact or start a fresh session before the window fills: every ' +
            'later turn re-reads all of it.');
    }
    if (prefix && prefix.listingTokens > 2000) {
        warnings.push('Skill listing costs about ' + prefix.listingTokens +
            ' tokens every turn, past the roughly 2,000 token listing budget, ' +
            'so descriptions get dropped and skills stop triggering. Run ' +
            'Optimize skill listing below.');
    }
    if (prefix && prefix.mcpServers.length > 0 && !prefix.toolSearch &&
        prefix.baseUrlKind === 'router') {
        warnings.push(prefix.mcpServers.length + ' MCP server(s) load every tool ' +
            'definition upfront: Claude Code defers them only on first-party ' +
            'endpoints, and this session routes through StyxRouter. Enable MCP ' +
            'tool search below only if the router forwards tool_reference blocks.');
    }
    if (prefix && prefix.claudeMdBytes > 16384) {
        warnings.push('~/.claude/CLAUDE.md is ' + prefix.claudeMdBytes + ' bytes. ' +
            'It rides in every turn; move detail into a skill body, which ' +
            'loads only when invoked.');
    }
    return warnings;
}
function collectTranscripts(home) {
    const root = path.join(home, '.claude', 'projects');
    const found = [];
    const walk = (dir, depth) => {
        let entries = [];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
        for (const entry of entries) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory() && depth < 4) { walk(full, depth + 1); }
            else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
                try {
                    const stat = fs.statSync(full);
                    found.push({ file: full, mtime: stat.mtimeMs, size: stat.size });
                } catch (e) { /* vanished mid-scan */ }
            }
        }
    };
    walk(root, 0);
    return found.sort((a, b) => b.mtime - a.mtime).slice(0, 60);
}
const transcriptCache = new Map();
function transcriptSignature(home) {
    return collectTranscripts(home).slice(0, 10)
        .map((f) => f.file + ':' + f.mtime + ':' + f.size).join('|');
}
function readSettings(home) {
    const file = path.join(home, '.claude', 'settings.json');
    try {
        const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
        return { file, valid: true, settings: parsed };
    } catch (e) {
        return { file, valid: !fs.existsSync(file), settings: {} };
    }
}
function prefixAudit(home) {
    const { settings } = readSettings(home);
    const overrides = (settings && settings.skillOverrides) || {};
    let listingChars = 0;
    let skillCount = 0;
    let nameOnly = 0;
    const skillsRoot = path.join(home, '.claude', 'skills');
    let dirs = [];
    try { dirs = fs.readdirSync(skillsRoot, { withFileTypes: true }); } catch (e) { /* none */ }
    for (const entry of dirs) {
        if (!entry.isDirectory()) { continue; }
        let text = '';
        try {
            text = fs.readFileSync(path.join(skillsRoot, entry.name, 'SKILL.md'), 'utf8');
        } catch (e) { continue; }
        skillCount++;
        const state = overrides[entry.name];
        if (state === 'off' || state === 'user-invocable-only') { continue; }
        if (state === 'name-only') { nameOnly++; listingChars += entry.name.length + 2; continue; }
        const fm = text.match(/^---\n([\s\S]*?)\n---/);
        const desc = fm ? (fm[1].match(/^description:\s*(.+)$/m) || [])[1] || '' : '';
        listingChars += entry.name.length + desc.length + 4;
    }
    const env = (settings && settings.env) || {};
    const baseUrl = String(env.ANTHROPIC_BASE_URL || '');
    let claudeMdBytes = 0;
    try {
        claudeMdBytes = fs.statSync(path.join(home, '.claude', 'CLAUDE.md')).size;
    } catch (e) { /* absent is a state */ }
    return {
        claudeMdBytes,
        skillCount,
        nameOnly,
        listingTokens: Math.round(listingChars / 4),
        mcpServers: Object.keys((settings && settings.mcpServers) || {}),
        toolSearch: String(env.ENABLE_TOOL_SEARCH || '') === 'true',
        baseUrlKind: !baseUrl ? 'default'
            : /api\.anthropic\.com/.test(baseUrl) ? 'first-party' : 'router'
    };
}
function tokenUsageState(home) {
    const files = collectTranscripts(home);
    const all = [];
    for (const item of files) {
        const cached = transcriptCache.get(item.file);
        let turns;
        if (cached && cached.mtime === item.mtime && cached.size === item.size) {
            turns = cached.turns;
        } else {
            let text = '';
            try { text = fs.readFileSync(item.file, 'utf8'); } catch (e) { text = ''; }
            turns = parseTranscript(text, path.basename(item.file, '.jsonl'));
            transcriptCache.set(item.file, { mtime: item.mtime, size: item.size, turns });
        }
        for (const turn of turns) { all.push(turn); }
    }
    all.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
    const prefix = prefixAudit(home);
    if (!all.length) {
        return { available: false, files: files.length, prefix, warnings: [],
                 recentTurns: [], sessions: [], byModel: [] };
    }
    const latestSession = all[all.length - 1].session;
    const sessionTurns = all.filter((t) => t.session === latestSession);
    const now = new Date();
    const todayKey = now.getFullYear() + '-' +
        String(now.getMonth() + 1).padStart(2, '0') + '-' +
        String(now.getDate()).padStart(2, '0');
    const todayTurns = all.filter((t) => {
        const d = new Date(t.ts);
        return !isNaN(d) && d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0') === todayKey;
    });
    const byModelMap = new Map();
    const bySessionMap = new Map();
    for (const turn of all) {
        if (!byModelMap.has(turn.model)) { byModelMap.set(turn.model, []); }
        byModelMap.get(turn.model).push(turn);
        if (!bySessionMap.has(turn.session)) { bySessionMap.set(turn.session, []); }
        bySessionMap.get(turn.session).push(turn);
    }
    const decorate = (turns) => {
        const agg = summarizeTurns(turns);
        const last = turns[turns.length - 1] || {};
        return Object.assign(agg, {
            model: last.model || '', project: last.project || '',
            session: last.session || '', lastTs: last.ts || ''
        });
    };
    const sessionAgg = decorate(sessionTurns);
    return {
        available: true,
        files: files.length,
        updatedAt: all[all.length - 1].ts,
        latest: sessionAgg,
        today: decorate(todayTurns),
        total: decorate(all),
        byModel: Array.from(byModelMap.entries())
            .map(([model, turns]) => Object.assign(summarizeTurns(turns), { model }))
            .sort((a, b) => (b.input + b.cacheRead) - (a.input + a.cacheRead))
            .slice(0, 6),
        sessions: Array.from(bySessionMap.values()).map(decorate)
            .sort((a, b) => String(b.lastTs).localeCompare(String(a.lastTs)))
            .slice(0, 5),
        recentTurns: sessionTurns.slice(-12).reverse().map((turn) => ({
            ts: turn.ts, model: turn.model, input: turn.input, output: turn.output,
            cacheRead: turn.cacheRead, cacheWrite: turn.cacheWrite,
            hitPct: hitPct(turn), cost: turnCost(turn)
        })),
        prefix,
        warnings: wasteWarnings(sessionAgg, sessionTurns, prefix)
    };
}
function writeSettings(home, settings) {
    const file = path.join(home, '.claude', 'settings.json');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    let backup = null;
    if (fs.existsSync(file)) {
        backup = file + '.bak-' + new Date().toISOString().replace(/[:.]/g, '-');
        fs.copyFileSync(file, backup);
    }
    const tmp = file + '.tmp-' + process.pid;
    fs.writeFileSync(tmp, JSON.stringify(settings, null, 2) + '\n');
    fs.renameSync(tmp, file);
    return backup;
}
/* Lazy skill listing: bundled skills outside the core set drop to
   name-only, so Claude still sees the name (and the router table in
   CLAUDE.md says when to invoke each) but the description stops
   riding in every turn. A skill the user already set an override for
   is never touched, and no other settings key is read for output or
   changed. Returns what changed so the panel can report it plainly. */
function applyCacheOptimization(home, bundledNames) {
    const { valid, settings } = readSettings(home);
    if (!valid) { throw new Error('settings.json is not valid JSON; left untouched'); }
    if (!fs.existsSync(path.join(home, '.claude', 'settings.json'))) {
        /* Creating it here would block the first-run seed copy. */
        return { applied: [], savedTokens: 0, backup: null, alreadyOptimal: false };
    }
    const overrides = Object.assign({}, settings.skillOverrides || {});
    const applied = [];
    let savedChars = 0;
    for (const name of bundledNames || []) {
        if (CORE_SKILLS.has(name) || overrides[name]) { continue; }
        overrides[name] = 'name-only';
        applied.push(name);
        try {
            const text = fs.readFileSync(
                path.join(home, '.claude', 'skills', name, 'SKILL.md'), 'utf8');
            const fm = text.match(/^---\n([\s\S]*?)\n---/);
            const desc = fm ? (fm[1].match(/^description:\s*(.+)$/m) || [])[1] || '' : '';
            savedChars += desc.length;
        } catch (e) { /* estimate only */ }
    }
    if (!applied.length) {
        return { applied, savedTokens: 0, backup: null, alreadyOptimal: true };
    }
    settings.skillOverrides = overrides;
    const backup = writeSettings(home, settings);
    return { applied, savedTokens: Math.round(savedChars / 4), backup,
             alreadyOptimal: false };
}
function setToolSearch(home, on) {
    const { valid, settings } = readSettings(home);
    if (!valid) { throw new Error('settings.json is not valid JSON; left untouched'); }
    settings.env = Object.assign({}, settings.env || {});
    if (on) { settings.env.ENABLE_TOOL_SEARCH = 'true'; }
    else { delete settings.env.ENABLE_TOOL_SEARCH; }
    const backup = writeSettings(home, settings);
    return { on: !!on, backup };
}

class StackViewProvider {
    constructor(context) { this.context = context; this.view = undefined; this.timer = undefined; }
    resolveWebviewView(view) {
        this.view = view;
        view.webview.options = dashboardOptions(this.context);
        view.webview.html = dashboardHtml(this.context, view.webview, {
            app: 'stack', heading: 'StyxStack',
            tabs: [{ id: 'main', label: 'Stack' }, { id: 'tokens', label: 'Tokens' },
                   { id: 'learning', label: 'Learning' },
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
            } else if (m.command === 'optimize-cache') {
                try {
                    const manifest = bundledManifest(this.context.extensionPath);
                    const result = applyCacheOptimization(os.homedir(),
                        manifest.skills.map((x) => x.name));
                    vscode.window.showInformationMessage(vscode.l10n.t(
                        result.alreadyOptimal
                            ? 'Skill listing is already name-only outside the core set.'
                            : 'Skill listing optimized: {0} skills now name-only, about {1} tokens saved every turn. Restart Claude to apply.',
                        result.applied.length, result.savedTokens));
                } catch (e) {
                    vscode.window.showErrorMessage(vscode.l10n.t(
                        'Cache optimization failed, settings kept: {0}', e.message));
                }
                this.push();
            } else if (m.command === 'tool-search-on' || m.command === 'tool-search-off') {
                try {
                    setToolSearch(os.homedir(), m.command === 'tool-search-on');
                    vscode.window.showInformationMessage(vscode.l10n.t(
                        m.command === 'tool-search-on'
                            ? 'MCP tool search enabled. Restart Claude. If requests fail with a tool_reference error, turn it off here.'
                            : 'MCP tool search disabled. Restart Claude to apply.'));
                } catch (e) {
                    vscode.window.showErrorMessage(vscode.l10n.t(
                        'Tool search change failed, settings kept: {0}', e.message));
                }
                this.push();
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
    startTimer() {
        this.stopTimer();
        this.timer = setInterval(() => this.push(), 30000);
        /* Live tokens: a 5 second signature check over transcript
           mtimes, pushing only when a turn actually landed. */
        this.tokenSig = transcriptSignature(os.homedir());
        this.tokenTimer = setInterval(() => {
            const sig = transcriptSignature(os.homedir());
            if (sig !== this.tokenSig) { this.tokenSig = sig; this.push(); }
        }, 5000);
    }
    stopTimer() {
        if (this.timer) { clearInterval(this.timer); this.timer = undefined; }
        if (this.tokenTimer) { clearInterval(this.tokenTimer); this.tokenTimer = undefined; }
    }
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
    /* Fresh bundle, fresh prefix: non-core skills list name-only from
       the first session. User overrides already set are preserved. */
    try {
        applyCacheOptimization(os.homedir(), manifest.skills.map((x) => x.name));
    } catch (e) { /* panel button retries; seeding must not fail on it */ }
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
    seedSkills(context).catch(() => { /* seeding retries next activation */ });
    const provider = new StackViewProvider(context);
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider(VIEW_TYPE, provider,
            { webviewOptions: { retainContextWhenHidden: false } }),
        vscode.commands.registerCommand('darrencode.styxStack.openHub', () =>
            vscode.commands.executeCommand('styxStack.hub.focus')),
        vscode.commands.registerCommand('darrencode.styxStack.refresh', () => provider.push()),
        vscode.commands.registerCommand('darrencode.styxStack.updateSkills', () => updateSkills(context)),
        vscode.commands.registerCommand('darrencode.styxStack.openTokens', async () => {
            await vscode.commands.executeCommand('styxStack.hub.focus');
            if (provider.view) {
                provider.view.webview.postMessage({ command: 'tab', tab: 'tokens' });
            }
            provider.push();
        })
    );
}
function deactivate() {}
module.exports = { activate, deactivate,
    _test: { installBundle, mergeRouter, skillsBundleState, localReader,
        parseTranscript, summarizeTurns, turnCost, priceFor, wasteWarnings,
        tokenUsageState, prefixAudit, applyCacheOptimization, setToolSearch } };
