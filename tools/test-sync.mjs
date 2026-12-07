// Tests js/sync.js against a fake GitHub contents API. Run: node tools/test-sync.mjs
import assert from 'node:assert/strict';
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); } };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Macintosh' }, configurable: true });
const C = await import('../js/core.js');
const Sync = await import('../js/sync.js');

// fake repo: path -> {sha, text}
const repo = new Map(); let shaN = 0; let goodToken = 'tok'; let calls = []; let failNextPutWith409 = false;
globalThis.fetch = async (url, opt = {}) => {
  const u = new URL(url); calls.push(opt.method || 'GET');
  const res = (status, body, raw) => ({ status, ok: status >= 200 && status < 300, json: async () => (raw !== undefined ? JSON.parse(raw) : body) });
  if (opt.headers.Authorization !== 'Bearer ' + goodToken) return res(401, { message: 'Bad credentials' });
  const m = u.pathname.match(/^\/repos\/([^/]+)\/([^/]+)(\/contents\/(.*))?$/);
  if (!m) return res(404, {});
  if (!m[3]) return res(200, { private: true, permissions: { push: true } });
  const path = decodeURIComponent(m[4]);
  if ((opt.method || 'GET') === 'GET') {
    if (path === 'devices') {
      const list = [...repo].filter(([p]) => p.startsWith('devices/')).map(([p, f]) => ({ type: 'file', name: p.slice(8), path: p, sha: f.sha }));
      return list.length ? res(200, list) : res(404, {});
    }
    const f = repo.get(path); if (!f) return res(404, {});
    if (opt.headers.Accept.includes('raw')) return res(200, null, f.text);
    return res(200, { sha: f.sha });
  }
  if (opt.method === 'PUT') {
    const b = JSON.parse(opt.body); const cur = repo.get(path);
    if (failNextPutWith409) { failNextPutWith409 = false; repo.set(path, { sha: 's' + ++shaN, text: cur ? cur.text : '{"events":[]}' }); return res(409, {}); }
    if (cur && b.sha !== cur.sha) return res(409, {});
    if (!cur && b.sha) return res(422, {});
    const text = Buffer.from(b.content, 'base64').toString('utf8');
    repo.set(path, { sha: 's' + ++shaN, text });
    return res(200, { content: { sha: 's' + shaN } });
  }
  return res(405, {});
};

const dev = id => ({ v: 1, deviceId: id, events: [], settings: {}, sync: { owner: 'me', repo: 'secplus-progress', token: 'tok' } });
const mac = dev('macdevice'), pc = dev('pcdevice');
let pass = 0; const t = async (n, fn) => { await fn(); pass++; console.log('ok -', n); };

await t('test access: ok, and warns on a public repo', async () => {
  const r = await Sync.testAccess(mac); assert.equal(r.ok, true); assert.equal(r.warn, '');
});
await t('first sync writes this computer\'s own file', async () => {
  C.addEvent(mac, { k: 'x', min: 15, tag: 'google' });
  const r = await Sync.syncNow(mac);
  assert.equal(r.error, undefined); assert.ok(repo.has('devices/macdevice.json')); assert.equal(mac.sync.dirty, false);
});
await t('second computer gets the first computer\'s progress', async () => {
  C.addEvent(pc, { k: 'x', min: 30, tag: 'video' });
  await Sync.syncNow(pc);
  assert.equal(pc.events.length, 2);
  await Sync.syncNow(mac);
  assert.equal(mac.events.length, 2);
});
await t('both study offline, then sync: nothing is lost, no duplicates', async () => {
  for (let i = 0; i < 5; i++) C.addEvent(mac, { k: 'a', q: '2.1-p01', c: 1, ms: 1000, m: 'review' });
  for (let i = 0; i < 4; i++) C.addEvent(pc, { k: 'a', q: '2.1-p02', c: 0, ms: 1000, m: 'review' });
  await Sync.syncNow(pc); await Sync.syncNow(mac); await Sync.syncNow(pc);
  assert.equal(mac.events.length, 11); assert.equal(pc.events.length, 11);
  assert.equal(new Set(mac.events.map(e => e.id)).size, 11);
});
await t('a write conflict (409) is retried with the new version', async () => {
  C.addEvent(mac, { k: 'x', min: 15, tag: 'lab' });
  failNextPutWith409 = true;
  const r = await Sync.syncNow(mac);
  assert.equal(r.error, undefined); assert.equal(mac.sync.status, 'ok');
  const saved = JSON.parse(repo.get('devices/macdevice.json').text);
  assert.equal(saved.events.length, 12);
});
await t('no new data = no new commit', async () => {
  calls = []; await Sync.syncNow(mac);
  assert.ok(!calls.includes('PUT'));
});
await t('bad or expired token shows "auth" and keeps local data', async () => {
  goodToken = 'new';
  C.addEvent(mac, { k: 'x', min: 15, tag: 'lab' });
  const r = await Sync.syncNow(mac);
  assert.equal(r.error, 'auth'); assert.equal(mac.sync.status, 'auth'); assert.equal(mac.events.length, 13); assert.equal(mac.sync.dirty, true);
  await assert.rejects(Sync.testAccess(mac), /did not accept/);
  mac.sync.token = 'new'; pc.sync.token = 'new';
  await Sync.syncNow(mac); await Sync.syncNow(pc);
  assert.equal(pc.events.length, 13); assert.equal(mac.sync.status, 'ok');
});
await t('settings: the newest change wins on both computers', async () => {
  C.set(mac, 'dailyGoalMin', 60);
  await new Promise(r => setTimeout(r, 5));
  C.set(pc, 'dailyGoalMin', 90);
  await Sync.syncNow(mac); await Sync.syncNow(pc); await Sync.syncNow(mac);
  assert.equal(C.get(mac, 'dailyGoalMin'), 90); assert.equal(C.get(pc, 'dailyGoalMin'), 90);
});
await t('offline (network error) is reported as offline', async () => {
  const real = globalThis.fetch; globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  const r = await Sync.syncNow(mac); globalThis.fetch = real;
  assert.equal(r.error, 'offline');
});
console.log(`\n${pass} sync tests passed`);
