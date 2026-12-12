// Unit tests for js/core.js. Run: node tools/test-core.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); } };
const C = await import('../js/core.js');
const { CONFIG } = await import('../js/config.js');

const bank = { qs: new Map(), byObj: new Map(), concepts: new Map(), missing: [] };
for (const f of CONFIG.banks) {
  const u = new URL('../' + f, import.meta.url);
  if (existsSync(u)) C.addToBank(bank, JSON.parse(readFileSync(u)));
  else console.log('note - missing bank file', f);
}
const EXTRA = new Set(CONFIG.extra.ids);
let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('ok -', name); };

const NOW = new Date(2026, 11, 10, 20, 0).getTime(); // Thu 10 Dec 2026, 20:00 local
const DAY = 864e5;
const at = (daysAgo, h = 12) => new Date(2026, 11, 10 - daysAgo, h, 0).getTime();
const fresh = () => ({ v: 1, deviceId: 'dev1abc', events: [], settings: {}, sync: {} });
const p = bank.byObj.get('2.1').practice;

t('bank: all 28 SY0-701 objectives (8+ practice, 8 vault); extra SY0-801 topics are practice only', () => {
  const main = C.mainObjs();
  assert.equal(main.length, 28);
  for (const o of main) { const b = bank.byObj.get(o); assert.ok(b, 'questions for ' + o); assert.ok(b.practice.length >= 8, o); assert.equal(b.vault.length, 8, o); }
  for (const o of EXTRA) { assert.ok(CONFIG.objectives[o], 'title for ' + o); const b = bank.byObj.get(o); if (b) assert.equal(b.vault.length, 0, o); }
  for (const o of bank.byObj.keys()) { assert.ok(bank.concepts.has(o), 'concept for ' + o); assert.ok(CONFIG.objectives[o], 'known obj ' + o); }
  assert.deepEqual(CONFIG.order.slice(0, 28).sort(), [...main].sort(), 'SY0-701 topics come first');
  assert.deepEqual(CONFIG.order.slice(28), CONFIG.extra.ids, 'extras come last');
});

t('weekly check and practice score never use extra SY0-801 topics', () => {
  const s = fresh();
  for (const o of CONFIG.order) s.events.push({ id: 'cx' + o, k: 'c', t: at(3), o, ms: 1000 });
  // a fake vault question on an extra topic must still be skipped
  const fake = { id: '2.6-v99', obj: '2.6', set: 'vault', q: 'x', options: ['a', 'b', 'c', 'd'], answer: 0, why: [], source: {} };
  const b2 = { ...bank, qs: new Map(bank.qs), byObj: new Map(bank.byObj) };
  b2.qs.set(fake.id, fake);
  const old = b2.byObj.get('2.6') || { practice: [], vault: [] };
  b2.byObj.set('2.6', { practice: old.practice, vault: [...old.vault, fake] });
  if (!b2.concepts.has('2.6')) { b2.concepts = new Map(bank.concepts); b2.concepts.set('2.6', { obj: '2.6', title: 't', points: [] }); }
  let D = C.derive(s, b2, NOW);
  const pool = C.quizPool(s, D, b2);
  assert.ok(pool.length > 0);
  assert.ok(pool.every(q => !EXTRA.has(q.obj)), 'no extra topic in the weekly check');
  s.events.push({ id: 'vx', k: 'a', t: at(1), q: fake.id, c: 0, ms: 5000, m: 'quiz' });
  D = C.derive(s, b2, NOW);
  assert.equal(D.score.n, 0, 'extra answers do not count in the score');
  assert.equal(C.mainObjs().filter(o => D.concepts.has(o)).length, 28, 'path counts 28 SY0-701 topics');
});

t('first session: lesson card first, then 6 new questions from 2.1', () => {
  const s = fresh(); const D = C.derive(s, bank, NOW);
  const items = C.buildSession('full', s, D, bank);
  assert.deepEqual(items[0], { t: 'c', obj: '2.1' });
  assert.equal(items.filter(x => x.m === 'new').length, 6);
  assert.ok(items.slice(1).every(x => bank.qs.get(x.id).obj === '2.1'));
});

t('spaced repetition: right on first try = 7 days, wrong = 1 day, then 3, 7, 14', () => {
  const s = fresh();
  s.events.push({ id: 'a1', k: 'a', t: at(0), q: p[0].id, c: 1, ms: 20000, m: 'new' });
  s.events.push({ id: 'a2', k: 'a', t: at(0), q: p[1].id, c: 0, ms: 20000, m: 'new' });
  s.events.push({ id: 'a3', k: 'a', t: at(0, 13), q: p[1].id, c: 1, ms: 9000, m: 'retry' }); // retry does not count
  let D = C.derive(s, bank, NOW);
  assert.equal(D.cards.get(p[0].id).due - D.today, 7);
  assert.equal(D.cards.get(p[1].id).due - D.today, 1);
  const seq = [[1, 3], [4, 7], [11, 14]];
  let n = 0;
  for (const [ago, gap] of seq) { // answer correctly on the due day, from the past toward now
    s.events.push({ id: 'b' + n++, k: 'a', t: at(-ago), q: p[1].id, c: 1, ms: 9000, m: 'review' });
    D = C.derive(s, bank, at(-ago, 20));
    assert.equal(D.cards.get(p[1].id).due - D.today, gap);
  }
});

t('due questions come first in the next session', () => {
  const s = fresh();
  s.events.push({ id: 'c0', k: 'c', t: at(2), o: '2.1', ms: 50000 });
  s.events.push({ id: 'w1', k: 'a', t: at(1), q: p[2].id, c: 0, ms: 20000, m: 'new' });
  const D = C.derive(s, bank, NOW);
  const items = C.buildSession('full', s, D, bank);
  assert.deepEqual(items[0], { t: 'q', id: p[2].id, m: 'review' });
  assert.ok(!items.some(x => x.t === 'c'), 'no lesson card for a started topic');
});

t('day levels: 3 answers = check-in, 15 min = study day, goal = goal met', () => {
  const s = fresh();
  for (let i = 0; i < 3; i++) s.events.push({ id: 'x' + i, k: 'a', t: at(3), q: p[i].id, c: 1, ms: 10000, m: 'new' });
  s.events.push({ id: 'e1', k: 'x', t: at(2), min: 15, tag: 'google' });
  s.events.push({ id: 'e2', k: 'x', t: at(1), min: 75, tag: 'video' });
  const D = C.derive(s, bank, NOW);
  assert.equal(D.levels.get(D.today - 3), 1);
  assert.equal(D.levels.get(D.today - 2), 2);
  assert.equal(D.levels.get(D.today - 1), 3);
  assert.equal(Math.round(D.totalMin), 90 + 1);
});

t('streak: today pending does not break it; one missed day per week is frozen', () => {
  const lv = new Map(); const today = 1000 * 7 + 3; // a Thursday-like index is not needed; use weekStart
  const ws = C.weekStart(today);
  // studied Mon..Wed of this week, today not yet
  for (let d = ws; d < today; d++) lv.set(d, 2);
  let st = C.streak(lv, today);
  assert.equal(st.n, today - ws);
  // miss yesterday: freeze covers it
  lv.delete(today - 1);
  st = C.streak(lv, today);
  assert.equal(st.n, today - ws - 1);
  assert.equal(st.freezeLeft, false);
  // miss two days in the same week: streak breaks
  lv.delete(today - 2);
  st = C.streak(lv, today);
  assert.equal(st.n, 0);
});

t('merge: union by id, idempotent, newest setting wins', () => {
  const a = fresh(), b = fresh(); b.deviceId = 'dev2xyz';
  C.addEvent(a, { k: 'x', min: 15, tag: 'lab' });
  C.addEvent(b, { k: 'x', min: 30, tag: 'lab' });
  a.settings.dailyGoalMin = { v: 60, t: 1 };
  b.settings.dailyGoalMin = { v: 90, t: 2 };
  assert.equal(C.merge(a, b), 1);
  assert.equal(C.merge(a, b), 0);
  assert.equal(a.events.length, 2);
  assert.equal(C.get(a, 'dailyGoalMin'), 90);
  assert.equal(C.merge(a, { events: [{ id: 'bad' }, null, 5] }), 0, 'bad events are skipped');
});

t('weekly check uses only fresh questions from started topics, max 10, once a week', () => {
  const s = fresh();
  let D = C.derive(s, bank, NOW);
  assert.equal(C.quizPool(s, D, bank).length, 0, 'nothing started yet');
  s.events.push({ id: 'c1', k: 'c', t: at(5), o: '2.1', ms: 40000 });
  D = C.derive(s, bank, NOW);
  const pool = C.quizPool(s, D, bank);
  assert.equal(pool.length, 8);
  assert.ok(pool.every(q => q.set === 'vault' && q.obj === '2.1'));
  const items = C.buildSession('quiz', s, D, bank);
  assert.equal(items.length, 8);
  items.forEach((x, i) => s.events.push({ id: 'v' + i, k: 'a', t: at(0), q: x.id, c: i < 6 ? 1 : 0, ms: 9000, m: 'quiz' }));
  s.events.push({ id: 's1', k: 's', t: at(0, 13), kind: 'quiz', n: 8, r: 6, min: 6 });
  D = C.derive(s, bank, NOW);
  assert.equal(C.quizPool(s, D, bank).length, 0);
  assert.equal(D.quizThisWeek, true);
  assert.equal(D.score.n, 8);
  assert.equal(D.score.pct, 75);
  assert.equal(D.cards.size, 0, 'vault answers never enter daily review');
});

t('practice score is weighted by exam domain weights', () => {
  const s = fresh();
  const v2 = bank.byObj.get('2.1').vault, v4 = bank.byObj.get('4.8').vault;
  s.events.push({ id: 'q1', k: 'a', t: at(1), q: v2[0].id, c: 1, ms: 1, m: 'quiz' }); // domain 2: 100%
  s.events.push({ id: 'q2', k: 'a', t: at(1), q: v4[0].id, c: 0, ms: 1, m: 'quiz' }); // domain 4: 0%
  s.events.push({ id: 'q3', k: 'a', t: at(0), q: v2[0].id, c: 0, ms: 1, m: 'quiz' }); // second try ignored
  const D = C.derive(s, bank, NOW);
  assert.equal(D.score.pct, Math.round(22 / (22 + 28) * 100));
});

t('pace: 150 h over the plan, weekly target about 7.3 h', () => {
  const s = fresh();
  const D = C.derive(s, bank, NOW);
  const pc = C.pace(s, D);
  assert.equal(pc.target, 150);
  assert.ok(Math.abs(pc.weekTarget / 60 - 150 / (144 / 7)) < 0.01);
  assert.ok(pc.behindMin > 0);
});

t('drill picks the weakest started topic', () => {
  const s = fresh();
  s.events.push({ id: 'c1', k: 'c', t: at(5), o: '2.1', ms: 1 });
  s.events.push({ id: 'c2', k: 'c', t: at(5), o: '2.2', ms: 1 });
  const p2 = bank.byObj.get('2.2').practice;
  for (let i = 0; i < 4; i++) {
    s.events.push({ id: 'g' + i, k: 'a', t: at(4), q: p[i].id, c: 1, ms: 1, m: 'new' });
    s.events.push({ id: 'h' + i, k: 'a', t: at(4), q: p2[i].id, c: i === 0 ? 1 : 0, ms: 1, m: 'new' });
  }
  const D = C.derive(s, bank, NOW);
  assert.equal(C.weakObj(s, D, bank), '2.2');
  const items = C.buildSession('drill', s, D, bank);
  assert.ok(items.length > 0 && items.every(x => bank.qs.get(x.id).obj === '2.2'));
});

t('check-in session has exactly 3 questions', () => {
  const s = fresh(); s.events.push({ id: 'c1', k: 'c', t: at(5), o: '2.1', ms: 1 });
  const D = C.derive(s, bank, NOW);
  assert.equal(C.buildSession('checkin', s, D, bank).filter(x => x.t === 'q').length, 3);
});

console.log(`\n${pass} tests passed`);
