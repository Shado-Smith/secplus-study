// Sync through a private GitHub repo. Each computer writes only its own file
// (devices/<id>.json) and reads all files, so two computers never overwrite
// each other. Events are merged by id, so a streak can never be lost.
// The token is typed by the user on their own computer and stays in that
// browser. It is never in the code. The page's Content-Security-Policy only
// allows network requests to api.github.com.
import { save, merge } from './core.js';

const API = 'https://api.github.com/repos/';

export function configured(s) { return !!(s.sync && s.sync.token && s.sync.owner && s.sync.repo); }
export function deviceName() {
  const ua = navigator.userAgent;
  return /Mac/i.test(ua) ? 'Mac' : /Win/i.test(ua) ? 'Windows' : /Linux|Android/i.test(ua) ? 'Linux' : 'Device';
}

function gh(s, path, opt = {}) {
  const headers = {
    Authorization: 'Bearer ' + s.sync.token,
    Accept: opt.accept || 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  };
  if (opt.body) headers['Content-Type'] = 'application/json';
  return fetch(API + encodeURIComponent(s.sync.owner) + '/' + encodeURIComponent(s.sync.repo) + path, {
    method: opt.method || 'GET', cache: 'no-store', headers, body: opt.body ? JSON.stringify(opt.body) : undefined
  });
}

function b64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

class SyncError extends Error {}

// Check the token and repo. Returns {ok, warn} or throws SyncError with a plain message.
export async function testAccess(s) {
  let r;
  try { r = await gh(s, ''); } catch { throw new SyncError('Could not reach GitHub. Check your internet.'); }
  if (r.status === 401) throw new SyncError('GitHub did not accept this token. Copy it again, or make a new one.');
  if (r.status === 403 || r.status === 404) throw new SyncError('This token cannot see that repo. Check the repo name, and give the token access to it.');
  if (!r.ok) throw new SyncError('GitHub answered with error ' + r.status + '.');
  const j = await r.json();
  if (j.permissions && j.permissions.push === false) throw new SyncError('This token can read but not write. Set "Contents" to "Read and write".');
  return { ok: true, warn: j.private === false ? 'This repo is public. Make it private, because your progress is in it.' : '' };
}

let running = null;
export function syncNow(s) {
  if (!configured(s)) return Promise.resolve({ skipped: true });
  if (!running) running = doSync(s).finally(() => { running = null; });
  return running;
}

async function doSync(s) {
  const mine = 'devices/' + s.deviceId + '.json';
  try {
    const list = await gh(s, '/contents/devices');
    let files = [];
    if (list.status === 401) throw new SyncError('auth');
    if (list.ok) files = await list.json();
    else if (list.status !== 404) throw new SyncError('http' + list.status);
    if (!Array.isArray(files)) files = [];

    let added = 0, mySha = null;
    for (const f of files) {
      if (f.type !== 'file' || !/\.json$/.test(f.name)) continue;
      if (f.path === mine) mySha = f.sha;
      const r = await gh(s, '/contents/' + f.path.split('/').map(encodeURIComponent).join('/'), { accept: 'application/vnd.github.raw+json' });
      if (r.status === 401) throw new SyncError('auth');
      if (!r.ok) continue;
      try { added += merge(s, await r.json()); } catch { /* skip a bad file */ }
    }

    if (s.sync.dirty || !mySha) {
      const body = { device: s.deviceId, name: deviceName(), updated: Date.now(), events: s.events, settings: s.settings };
      const put = sha => gh(s, '/contents/' + mine, {
        method: 'PUT',
        body: { message: 'sync from ' + deviceName(), content: b64(JSON.stringify(body)), ...(sha ? { sha } : {}) }
      });
      let r = await put(mySha);
      if (r.status === 409 || r.status === 422) { // file changed since we looked: get the new sha, try once more
        const g = await gh(s, '/contents/' + mine);
        const j = g.ok ? await g.json() : null;
        r = await put(j && j.sha);
      }
      if (r.status === 401) throw new SyncError('auth');
      if (!r.ok) throw new SyncError('http' + r.status);
      s.sync.dirty = false;
    }
    s.sync.lastSync = Date.now(); s.sync.status = 'ok'; s.sync.lastError = '';
    save(s);
    return { added };
  } catch (e) {
    s.sync.status = e.message === 'auth' ? 'auth' : (e instanceof SyncError ? 'error' : 'offline');
    s.sync.lastError = e.message;
    save(s);
    return { error: s.sync.status };
  }
}
