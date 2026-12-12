// Data, dates, spaced repetition and session building. No DOM code here.
import { CONFIG } from './config.js';

const KEY = 'secplus.v1';
const MAXMS = 180000;                 // one answer counts at most 3 minutes
export const INT = [1, 3, 7, 14, 30, 60]; // review gaps in days, by box
// Extra SY0-801 topics: practice only, never in the practice score.
const EXTRA = new Set((CONFIG.extra && CONFIG.extra.ids) || []);
export const isExtra = o => EXTRA.has(o);
// The 28 SY0-701 objectives (the exam the learner takes).
export const mainObjs = () => Object.keys(CONFIG.objectives).filter(o => !EXTRA.has(o));

const DEF = {
  examDate: CONFIG.exam.date, startDate: CONFIG.plan.start, targetHours: CONFIG.plan.targetHours,
  dailyGoalMin: CONFIG.plan.dailyGoalMin, gCourse: CONFIG.google.at.course, gModule: CONFIG.google.at.module
};

export function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

export function load() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { s = null; }
  if (!s || !Array.isArray(s.events)) s = { v: 1, deviceId: uid(), events: [], settings: {}, sync: {} };
  s.settings = s.settings || {}; s.sync = s.sync || {};
  return s;
}
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }

export function addEvent(s, e) {
  e.id = s.deviceId.slice(0, 4) + uid();
  e.t = e.t || Date.now();
  s.events.push(e); s.sync.dirty = true; save(s);
  return e;
}
export function get(s, k) { const x = s.settings[k]; return x ? x.v : DEF[k]; }
export function set(s, k, v) { s.settings[k] = { v, t: Date.now() }; s.sync.dirty = true; save(s); }

// Union of events by id; settings: newest wins. Safe to run many times.
export function merge(s, other) {
  if (!other || !Array.isArray(other.events)) return 0;
  const ids = new Set(s.events.map(e => e.id));
  let added = 0;
  for (const e of other.events) {
    if (e && typeof e.id === 'string' && typeof e.t === 'number' && typeof e.k === 'string' && !ids.has(e.id)) {
      s.events.push(e); ids.add(e.id); added++;
    }
  }
  for (const [k, x] of Object.entries(other.settings || {})) {
    if (x && typeof x.t === 'number' && (!s.settings[k] || s.settings[k].t < x.t)) { s.settings[k] = x; }
  }
  save(s);
  return added;
}

// ---- dates (local calendar days as integers) ----
const pad = n => String(n).padStart(2, '0');
export function dkey(t) { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
export function dnum(key) { const [y, m, d] = String(key).split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); }
export function keyOf(n) { const d = new Date(n * 864e5); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
export function todayNum(now = Date.now()) { return dnum(dkey(now)); }
export function weekStart(n) { return n - ((new Date(n * 864e5).getUTCDay() + 6) % 7); } // Monday
export function daysUntil(key, now) { return dnum(key) - todayNum(now); }

export function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---- question bank ----
export async function loadBank(files) {
  const bank = { qs: new Map(), byObj: new Map(), concepts: new Map(), missing: [] };
  const res = await Promise.all(files.map(f => fetch(f).then(r => (r.ok ? r.json() : null)).catch(() => null)));
  res.forEach((d, i) => { if (d) addToBank(bank, d); else bank.missing.push(files[i]); });
  return bank;
}
export function addToBank(bank, d) {
  for (const c of d.concepts || []) bank.concepts.set(c.obj, c);
  for (const q of d.questions || []) {
    bank.qs.set(q.id, q);
    const b = bank.byObj.get(q.obj) || { practice: [], vault: [] };
    b[q.set === 'vault' ? 'vault' : 'practice'].push(q);
    bank.byObj.set(q.obj, b);
  }
}

// ---- everything the screens show, rebuilt from the event log ----
export function derive(s, bank, now = Date.now()) {
  const goal = +get(s, 'dailyGoalMin') || DEF.dailyGoalMin, floor = CONFIG.plan.floorMin;
  const today = todayNum(now);
  const ev = [...s.events].sort((a, b) => a.t - b.t);
  const days = new Map();
  const day = n => { let x = days.get(n); if (!x) { x = { ms: 0, n: 0, ext: 0 }; days.set(n, x); } return x; };
  const cards = new Map(), vault = new Map(), concepts = new Set(), objStats = new Map(), reports = [], sessions = [];

  for (const e of ev) {
    const dn = dnum(dkey(e.t)), d = day(dn);
    if (e.k === 'a') {
      d.ms += Math.max(0, Math.min(+e.ms || 0, MAXMS)); d.n++;
      const q = bank.qs.get(e.q);
      if (!q || e.m === 'retry') continue;
      if (q.set === 'vault') { if (!vault.has(e.q)) vault.set(e.q, { c: !!e.c, dn, obj: q.obj }); continue; }
      const st = objStats.get(q.obj) || { n: 0, r: 0, recent: [] };
      st.n++; if (e.c) st.r++; st.recent.push(e.c ? 1 : 0); if (st.recent.length > 20) st.recent.shift();
      objStats.set(q.obj, st);
      const c = cards.get(e.q) || { box: 0, due: 0, n: 0, r: 0, w: 0, last: 0 };
      if (e.c) { c.box = c.n === 0 ? 2 : Math.min(c.box + 1, INT.length - 1); c.r++; } else { c.box = 0; c.w++; }
      c.n++; c.due = dn + INT[c.box]; c.last = dn;
      cards.set(e.q, c);
    } else if (e.k === 'c') { concepts.add(e.o); d.ms += Math.max(0, Math.min(+e.ms || 0, MAXMS)); }
    else if (e.k === 'x') { d.ext += Math.max(0, Math.min(+e.min || 0, 600)); }
    else if (e.k === 'r') { reports.push(e); }
    else if (e.k === 's') { sessions.push({ ...e, dn }); }
  }

  const levels = new Map(), ws = weekStart(today);
  let totalMin = 0, weekMin = 0;
  for (const [n, x] of days) {
    const m = x.ms / 60000 + x.ext;
    totalMin += m;
    if (n >= ws && n <= today) weekMin += m;
    levels.set(n, m >= goal ? 3 : m >= floor ? 2 : x.n >= CONFIG.plan.checkinCards ? 1 : 0);
  }
  const td = days.get(today);
  const todayMin = td ? td.ms / 60000 + td.ext : 0;

  // practice score: first answer to each vault question, weighted like the exam
  const dom = {};
  for (const v of vault.values()) { if (EXTRA.has(v.obj)) continue; const n = +v.obj[0]; dom[n] = dom[n] || { n: 0, r: 0 }; dom[n].n++; if (v.c) dom[n].r++; }
  let wsum = 0, acc = 0, sn = 0;
  for (const d of CONFIG.domains) { const x = dom[d.n]; if (x && x.n) { wsum += d.w; acc += d.w * x.r / x.n; sn += x.n; } }
  const quizzes = sessions.filter(x => x.kind === 'quiz' && x.n > 0);
  const last2 = quizzes.slice(-2);
  const score = { n: sn, pct: sn ? Math.round(acc / wsum * 100) : 0, dom, ready: last2.length === 2 && last2.every(x => x.r / x.n >= 0.8) };

  return {
    today, days, levels, cards, vault, concepts, objStats, reports, sessions, quizzes,
    totalMin, weekMin, todayMin, score, quizThisWeek: quizzes.some(x => x.dn >= ws),
    streak: streak(levels, today)
  };
}

// A day counts if it has a check-in or more. One missed day per week (Mon-Sun)
// is covered by a free "freeze". Today does not break the streak before it ends.
export function streak(levels, today) {
  const used = new Set();
  let n = 0, d = (levels.get(today) || 0) > 0 ? today : today - 1;
  for (let guard = 0; guard < 4000; guard++, d--) {
    if ((levels.get(d) || 0) > 0) { n++; continue; }
    const w = weekStart(d);
    if (!used.has(w) && (levels.get(d - 1) || 0) > 0) { used.add(w); continue; }
    break;
  }
  return { n, freezeLeft: !used.has(weekStart(today)) };
}

export function pace(s, D) {
  const target = +get(s, 'targetHours') || DEF.targetHours;
  const start = dnum(get(s, 'startDate')), end = dnum(get(s, 'examDate'));
  const total = Math.max(1, end - start);
  const elapsed = Math.max(0, Math.min(total, D.today - start));
  const expected = target * 60 * elapsed / total;
  const weekTarget = target * 60 / (total / 7);
  return { target, totalMin: D.totalMin, weekMin: D.weekMin, weekTarget, expected, behindMin: expected - D.totalMin, expectedPct: elapsed / total * 100 };
}

const unlocked = (D, bank) => CONFIG.order.filter(o => D.concepts.has(o) && bank.byObj.has(o));

export function quizPool(s, D, bank) {
  const out = [];
  for (const o of unlocked(D, bank)) if (!EXTRA.has(o)) for (const q of bank.byObj.get(o).vault) if (!D.vault.has(q.id)) out.push(q);
  return out;
}

export function weakObj(s, D, bank) {
  let best = null, bestAcc = 2;
  for (const o of unlocked(D, bank)) {
    const st = D.objStats.get(o);
    if (!st || st.recent.length < 4) continue;
    const acc = st.recent.reduce((a, b) => a + b, 0) / st.recent.length;
    if (acc < bestAcc) { bestAcc = acc; best = o; }
  }
  return best && bestAcc < 0.9 ? best : null;
}

export function objStatus(o, D, bank) {
  const b = bank.byObj.get(o);
  if (!b) return { key: 'soon', label: 'Coming soon', seen: 0, total: 0 };
  const total = b.practice.length, seen = b.practice.filter(q => D.cards.has(q.id)).length;
  const due = b.practice.filter(q => { const c = D.cards.get(q.id); return c && c.due <= D.today; }).length;
  const st = D.objStats.get(o);
  const acc = st && st.n ? Math.round(st.r / st.n * 100) : null;
  const key = !D.concepts.has(o) && !seen ? 'new' : seen < total ? 'learning' : 'covered';
  return { key, label: { new: 'Not started', learning: 'Learning', covered: 'Covered' }[key], seen, total, due, acc, vaultLeft: b.vault.filter(q => !D.vault.has(q.id)).length, vaultTotal: b.vault.length };
}

// kind: full | checkin | quiz | drill
export function buildSession(kind, s, D, bank) {
  const items = [], today = D.today;
  const due = [...D.cards].filter(([id, c]) => c.due <= today && bank.qs.has(id))
    .sort((a, b) => a[1].due - b[1].due || a[1].box - b[1].box).map(([id]) => id);
  const addNew = (need, mode) => {
    for (const o of CONFIG.order) {
      if (need <= 0) break;
      const b = bank.byObj.get(o); if (!b) continue;
      const un = b.practice.filter(q => !D.cards.has(q.id)); if (!un.length) continue;
      if (!D.concepts.has(o)) items.push({ t: 'c', obj: o });
      for (const q of un.slice(0, need)) { items.push({ t: 'q', id: q.id, m: mode }); need--; }
    }
  };
  if (kind === 'full') {
    due.slice(0, 12).forEach(id => items.push({ t: 'q', id, m: 'review' }));
    addNew(6, 'new');
    if (!items.length) return buildSession('drill', s, D, bank);
  } else if (kind === 'checkin') {
    due.slice(0, 3).forEach(id => items.push({ t: 'q', id, m: 'review' }));
    let need = 3 - items.length;
    if (need > 0) {
      const seen = shuffle([...D.cards.keys()].filter(id => !due.includes(id) && bank.qs.has(id))).slice(0, need);
      seen.forEach(id => items.push({ t: 'q', id, m: 'review' })); need -= seen.length;
    }
    if (need > 0) addNew(need, 'new');
  } else if (kind === 'quiz') {
    shuffle(quizPool(s, D, bank)).slice(0, 10).forEach(q => items.push({ t: 'q', id: q.id, m: 'quiz' }));
  } else if (kind === 'drill') {
    const o = weakObj(s, D, bank) || unlocked(D, bank)[0];
    if (o) {
      const rank = q => { const c = D.cards.get(q.id); return c ? c.box * 10 - c.w : 25; };
      [...bank.byObj.get(o).practice].sort((a, b) => rank(a) - rank(b)).slice(0, 10)
        .forEach(q => items.push({ t: 'q', id: q.id, m: 'drill' }));
    }
  }
  return items;
}

export function planToday(s, D, bank) {
  const items = buildSession('full', s, D, bank);
  const qs = items.filter(x => x.t === 'q');
  const reviews = qs.filter(x => x.m === 'review').length, fresh = qs.filter(x => x.m === 'new');
  const concept = items.find(x => x.t === 'c');
  const newObjs = [...new Set(fresh.map(x => bank.qs.get(x.id).obj))];
  const newObj = newObjs.length ? newObjs[newObjs.length - 1] : null;
  const drill = qs.length && qs[0].m === 'drill';
  const est = Math.max(3, Math.round(reviews * 0.6 + fresh.length * 0.9 + (concept ? 1 : 0) + (drill ? qs.length * 0.7 : 0)));
  return { reviews, newCount: fresh.length, newObj, newObjs, needsConcept: !!concept, drill, count: qs.length, est };
}
