'use strict';
/* Regression tests for the child-service guard in assets/server.js:
   the EADDRINUSE crash loop (27 Dec 2026) where a second Styx Router
   spawned into port 20128 already held by the bundled instance.
   Extracts the real guard block and runs it against real local ports. */
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const net = require('net');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { EventEmitter } = require('events');

const serverJs = fs.readFileSync(path.join(__dirname, '..',
    'android/app/src/main/assets/server.js'), 'utf8');
const begin = serverJs.indexOf('// BEGIN child-service-guard');
const end = serverJs.indexOf('// END child-service-guard');
assert.ok(begin > 0 && end > begin, 'guard block markers missing');
const block = serverJs.slice(begin, end);
assert.ok(block.includes('ensureChildRunning'), 'wrong block extracted');

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'child-guard-'));
const fakeOs = Object.assign({}, os, { homedir: () => home });
const sandbox = {
    require: (m) => (m === 'os' ? fakeOs : require(m)),
    console, process, setTimeout, clearTimeout, setInterval, clearInterval,
    fs, path,
    os: fakeOs,
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(
    'const CHILD_CONTROL_DIR = require("path").join(require("os").homedir(), ".darrencode", "child-control");\n' +
    'const CHILD_WATCH_INTERVAL_MS = 2000;\nconst CHILD_RESTART_BASE_MS = 1000;\n' +
    'const CHILD_RESTART_MAX_MS = 30000;\nconst CHILD_FAST_EXIT_MS = 10000;\n' +
    'const CHILD_LOCK_STALE_MS = 30000;\n' + block +
    '\nglobalThis.__guard = { childRegistry, ensureChildRunning, registerChildSpawn,' +
    ' probeChildHealth, acquireChildLock, restartDelayMs, childControlTick, readChildState };',
    sandbox);
const G = sandbox.__guard;

function freePort() {
    return new Promise((resolve) => {
        const s = net.createServer();
        s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
    });
}
function fakeChild(pid) {
    const c = new EventEmitter();
    c.pid = pid || 999999;
    return c;
}
function entryFor(key, port) {
    const e = G.childRegistry[key];
    e.port = port;
    e.child = null; e.adopted = false; e.ownerPid = null; e.restarts = 0;
    e.fastExits = 0; e.lastError = ''; e.spawnInFlight = false; e.tickCount = 0;
    if (e.restartTimer) { clearTimeout(e.restartTimer); e.restartTimer = null; }
    return e;
}

(async () => {
    // 1. Healthy occupied port: adopt, never spawn.
    {
        const port = await freePort();
        const srv = http.createServer((req, res) => { res.writeHead(200); res.end('{"data":[]}'); });
        await new Promise((r) => srv.listen(port, '127.0.0.1', r));
        const e = entryFor('nineRouter', port);
        let spawns = 0;
        const result = await G.ensureChildRunning(e, () => { spawns++; });
        assert.strictEqual(result, 'adopted');
        assert.strictEqual(spawns, 0, 'spawned into a healthy occupied port');
        assert.strictEqual(e.adopted, true);
        const state = G.readChildState('styxrouter');
        assert.strictEqual(state.adopted, true);
        assert.strictEqual(state.running, true);
        srv.close();
        console.log('ok healthy occupied port adopted, no spawn');
    }
    // 2. Unhealthy occupied port (accepts TCP, never answers HTTP):
    //    no spawn, error surfaced, retry scheduled with backoff.
    {
        const port = await freePort();
        const srv = net.createServer((sock) => { sock.on('error', () => {}); });
        await new Promise((r) => srv.listen(port, '127.0.0.1', r));
        const e = entryFor('nineRouter', port);
        let spawns = 0;
        const result = await G.ensureChildRunning(e, () => { spawns++; });
        assert.strictEqual(result, 'unhealthy');
        assert.strictEqual(spawns, 0, 'spawned into an unhealthy occupied port');
        assert.ok(e.lastError.includes('does not answer'), 'unhealthy reason not surfaced');
        assert.ok(e.restartTimer, 'no retry scheduled');
        clearTimeout(e.restartTimer); e.restartTimer = null;
        srv.close();
        console.log('ok unhealthy occupied port: no spawn, reason + backoff retry');
    }
    // 3. Free port: spawn exactly once; second ensure is already/busy.
    {
        const port = await freePort();
        const e = entryFor('nineRouter', port);
        let spawns = 0;
        const spawnFn = () => { spawns++; G.registerChildSpawn(e, fakeChild(process.pid), spawnFn); };
        const [a, b] = await Promise.all([
            G.ensureChildRunning(e, spawnFn), G.ensureChildRunning(e, spawnFn)]);
        assert.strictEqual(spawns, 1, 'spawn race produced ' + spawns + ' spawns');
        assert.ok([a, b].includes('spawned'));
        const again = await G.ensureChildRunning(e, spawnFn);
        assert.strictEqual(again, 'already');
        assert.strictEqual(spawns, 1);
        console.log('ok free port spawn race: one winner');
    }
    // 4. Stale lock (dead owner) is cleaned and spawn proceeds;
    //    live-owner lock blocks a duplicate spawn.
    {
        const port = await freePort();
        const e = entryFor('superhive', port);
        const lockPath = path.join(home, '.darrencode', 'child-control', 'styxroom.lock');
        fs.mkdirSync(path.dirname(lockPath), { recursive: true });
        fs.writeFileSync(lockPath, JSON.stringify({ pid: 999999, at: Date.now() - 999999 }));
        let spawns = 0;
        const spawnFn = () => { spawns++; G.registerChildSpawn(e, fakeChild(process.pid), spawnFn); };
        assert.strictEqual(await G.ensureChildRunning(e, spawnFn), 'spawned');
        assert.strictEqual(spawns, 1);
        // Lock now handed to the (live) child pid: a second instance
        // probing a still-binding port must not spawn.
        const e2 = entryFor('superhive', await freePort());
        fs.writeFileSync(lockPath, JSON.stringify({ pid: process.pid, at: Date.now() }));
        let spawns2 = 0;
        const r = await G.ensureChildRunning(e2, () => { spawns2++; });
        assert.strictEqual(spawns2, 0, 'live lock did not block duplicate');
        assert.strictEqual(r, 'busy');
        if (e2.restartTimer) clearTimeout(e2.restartTimer);
        console.log('ok stale lock cleaned, live lock blocks duplicate');
    }
    // 5. Child exits while port answers healthy (EADDRINUSE winner):
    //    adopt, no restart timer.
    {
        const port = await freePort();
        const srv = http.createServer((req, res) => { res.writeHead(200); res.end('{}'); });
        await new Promise((r) => srv.listen(port, '127.0.0.1', r));
        const e = entryFor('nineRouter', port);
        const child = fakeChild(999998);
        G.registerChildSpawn(e, child, () => { throw new Error('must not respawn'); });
        child.emit('exit');
        await new Promise((r) => setTimeout(r, 300));
        assert.strictEqual(e.adopted, true, 'did not adopt the healthy winner');
        assert.strictEqual(e.restartTimer, null, 'restart scheduled into occupied port');
        srv.close();
        console.log('ok exit with healthy port adopts, no crash loop');
    }
    // 6. Backoff: fast exits cap at a minute, normal backoff caps 30s.
    {
        const e = entryFor('nineRouter', 1);
        e.restarts = 10; e.fastExits = 0;
        assert.strictEqual(G.restartDelayMs(e), 30000);
        e.fastExits = 6;
        assert.strictEqual(G.restartDelayMs(e), 60000);
        console.log('ok restart backoff capped');
    }
    // 7. Adopted owner death: tick recovers by spawning once.
    {
        const port = await freePort();
        const e = entryFor('nineRouter', port);
        e.adopted = true; e.tickCount = 14;
        try { fs.unlinkSync(path.join(home, '.darrencode', 'child-control', 'styxrouter.lock')); } catch (_) {}
        let spawns = 0;
        const spawnFn = () => { spawns++; G.registerChildSpawn(e, fakeChild(process.pid), spawnFn); };
        await G.childControlTick({ 'styxrouter': spawnFn, 'styxroom': () => {} });
        assert.strictEqual(spawns, 1, 'adopted death did not recover');
        assert.strictEqual(e.adopted, false);
        console.log('ok adopted owner death recovers');
    }
    // 8. Naming regression (30 Dec): bundle dir + data dir candidates.
    assert.ok(serverJs.includes("'usr', 'share', '9router'"), 'bundle fallback lost');
    assert.ok(serverJs.includes("['.styx-router', '.styxrouter', '.9router']"), 'data dir candidates lost');
    console.log('ok router bundle/data-dir naming regression');
    console.log('child-service-guard: all pass');
})().catch((e) => { console.error(e); process.exit(1); });
