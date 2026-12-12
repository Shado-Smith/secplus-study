// Screens and user actions.
import { CONFIG } from './config.js';
import * as C from './core.js';
import * as Sync from './sync.js';

const S = C.load();
let BANK = { qs: new Map(), byObj: new Map(), concepts: new Map(), missing: [] };
let D = null, sess = null, installEvt = null;
const view = document.getElementById('view');
const $ = (q, r = document) => r.querySelector(q);
const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*([^*\s][^*]*?)\*/g, '<i>$1</i>');
const LET = ['A', 'B', 'C', 'D'];
const objTitle = o => CONFIG.objectives[o] || '';
const badge = o => C.isExtra(o) ? `<span class="v8" title="New in ${esc(CONFIG.extra.exam)}. Not on ${esc(CONFIG.exam.code)}.">${esc(CONFIG.extra.exam)}</span>` : '';
const ul = a => `<ul>${(a || []).map(p => `<li>${md(p)}</li>`).join('')}</ul>`;
// The full lesson for one topic. open = show "Read more" already open (lesson page).
function lessonHTML(o, c, open) {
  const more = (c.deep && c.deep.length) || (c.tips && c.tips.length);
  return `<h2>${esc(c.title || objTitle(o))}</h2>
      ${ul(c.points)}
      ${c.example ? `<p class="ex"><b>Example:</b> ${md(c.example)}</p>` : ''}
      ${c.terms && c.terms.length ? `<dl class="terms">${c.terms.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>` : ''}
      ${more ? `<details class="more"${open ? ' open' : ''}><summary>Read more</summary>
        ${c.deep && c.deep.length ? ul(c.deep) : ''}
        ${c.tips && c.tips.length ? `<div class="tips"><h3>Exam tips</h3>${ul(c.tips)}</div>` : ''}
      </details>` : ''}`;
}
const hrs = m => { const h = m / 60; return (h < 10 ? h.toFixed(1) : Math.round(h)).toString().replace(/\.0$/, '') + ' h'; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const fmtDate = key => new Date(C.dnum(key) * 864e5).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 3800); }
function sizes(root) {
  $$('[data-w]', root).forEach(el => { el.style.width = Math.max(0, Math.min(100, +el.dataset.w || 0)) + '%'; });
  $$('[data-left]', root).forEach(el => { el.style.left = Math.max(0, Math.min(100, +el.dataset.left || 0)) + '%'; });
}
function refresh() { D = C.derive(S, BANK); renderTop(); }

// ---------- top bar and banner ----------
function syncState() {
  const y = S.sync;
  if (!Sync.configured(S)) return ['Sync off', 'off'];
  if (y.status === 'auth') return ['Sync error', 'bad'];
  if (y.status === 'error') return ['Sync problem', 'bad'];
  if (y.status === 'offline') return ['Offline', 'warn'];
  if (!y.lastSync) return ['Not synced yet', 'warn'];
  const m = Math.round((Date.now() - y.lastSync) / 60000);
  const t = m < 1 ? 'Synced now' : m < 60 ? `Synced ${m} min ago` : m < 1440 ? `Synced ${Math.round(m / 60)} h ago` : `Synced ${Math.round(m / 1440)} d ago`;
  return [t, m > 1440 ? 'warn' : 'ok'];
}
function renderTop() {
  const exam = C.get(S, 'examDate');
  const left = C.daysUntil(exam);
  $('#t-days').textContent = left >= 0 ? left : 0;
  $('#t-days-l').textContent = left >= 0 ? `days to exam (${new Date(C.dnum(exam) * 864e5).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })})` : 'exam date passed';
  $('#t-streak').textContent = D.streak.n;
  $('#t-score').textContent = D.score.n ? D.score.pct + '%' : '–';
  const [txt, cls] = syncState();
  const b = $('#t-sync'); b.textContent = txt; b.className = 'sync ' + cls;
  b.title = S.sync.lastError && S.sync.status !== 'ok' ? 'Last error: ' + S.sync.lastError : '';
  let msg = '';
  if (Sync.configured(S)) {
    if (S.sync.status === 'auth') msg = 'Sync stopped: GitHub did not accept your token. Make a new token and paste it in Settings.';
    else if (S.sync.expires) {
      const d = C.daysUntil(S.sync.expires);
      if (d < 0) msg = 'Your sync token has expired. Make a new one in Settings.';
      else if (d <= 7) msg = `Your sync token expires in ${plural(d, 'day')}. Make a new one in Settings.`;
    }
  }
  if (BANK.missing.length && !msg) msg = 'Some question files did not load. Check your internet and open the app again.';
  const el = $('#banner');
  el.hidden = !msg;
  el.innerHTML = msg ? esc(msg) + ' <a href="#settings">Open Settings</a>' : '';
  const h0 = (location.hash.slice(1) || 'today'), h = h0.startsWith('lesson/') ? 'progress' : h0;
  $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === h));
}

// ---------- Today ----------
function vToday() {
  const plan = C.planToday(S, D, BANK);
  const goal = +C.get(S, 'dailyGoalMin');
  const floor = CONFIG.plan.floorMin;
  const todayMin = Math.round(D.todayMin);
  const lvl = D.levels.get(D.today) || 0;
  const pool = C.quizPool(S, D, BANK);
  const quizOpen = pool.length > 0 && !D.quizThisWeek;
  const weak = C.weakObj(S, D, BANK);
  const gC = +C.get(S, 'gCourse'), gM = +C.get(S, 'gModule');
  const status = lvl >= 3 ? 'Daily goal met' : lvl === 2 ? 'Full study day' : lvl === 1 ? 'Check-in day (streak safe)' : `${floor} min makes a full study day`;
  const step2 = plan.newCount
    ? (plan.newObjs.length > 1 ? `New: finish ${esc(plan.newObjs.slice(0, -1).join(', '))}, then start ` : 'New: ') + `${esc(plan.newObj)} ${esc(objTitle(plan.newObj))}${plan.needsConcept ? ' (60-second lesson first)' : ''}`
    : plan.drill ? `Practice your weakest topic (${plan.count} questions)` : 'All loaded questions started. More topics come soon.';
  view.innerHTML = `
  <section class="wrap today">
    <div class="main">
      <p class="date">${esc(new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
      <h1>${lvl >= 2 ? 'Good work. One more round?' : 'Today'}</h1>
      <div class="goal">
        <div class="goal-t"><span>${todayMin} of ${goal} min today</span><span>${status}</span></div>
        <div class="trk"><div data-w="${todayMin / goal * 100}"></div></div>
      </div>
      <button class="go" id="go" ${plan.count ? '' : 'disabled'}><span>${lvl >= 2 ? 'Start another round' : "Start today's session"}</span><span>about ${plan.est} min &rarr;</span></button>
      <ol class="plan">
        <li class="${plan.reviews ? '' : 'dim'}"><i>1</i><span>${plan.reviews ? `Review ${plural(plan.reviews, 'question')} that ${plan.reviews === 1 ? 'is' : 'are'} due` : 'No reviews due today'}</span><small>${plan.reviews ? Math.max(1, Math.round(plan.reviews * 0.6)) + ' min' : ''}</small></li>
        <li class="${plan.newCount || plan.drill ? '' : 'dim'}"><i>2</i><span>${step2}</span><small>${plan.newCount ? Math.round(plan.newCount * 0.9 + (plan.needsConcept ? 1 : 0)) + ' min' : ''}</small></li>
        <li><i>3</i><span>Google cert: Course ${gC}, Module ${gM}. Log it below when you finish.</span><small>outside</small></li>
      </ol>
      ${quizOpen ? `<div class="quizcard"><div><b>Weekly fresh check</b><span>${Math.min(10, pool.length)} questions you have never seen. This sets your practice score.</span></div><button class="btn" id="quiz">Start the check</button></div>` : ''}
      <div class="alt">
        <button class="btn ghost" id="checkin" title="3 questions. Keeps your streak on a bad day.">Just 2 minutes</button>
        ${weak ? `<button class="btn ghost" id="drill">Weak spot drill: ${esc(weak)}</button>` : ''}
      </div>
      <div class="ext">
        <span>Studied outside the app?</span>
        <select id="ext-tag" aria-label="What you studied"><option value="google">Google cert</option><option value="video">Video</option><option value="lab">Lab</option><option value="reading">Reading</option></select>
        <button class="btn small" data-ext="15">+15 min</button>
        <button class="btn small" data-ext="30">+30 min</button>
      </div>
    </div>
    <aside class="side">${paceHTML()}${gridHTML()}${scoreHTML()}${pathHTML(gC, gM)}</aside>
  </section>`;
  sizes(view);
  $('#go').onclick = () => startSession('full');
  $('#checkin').onclick = () => startSession('checkin');
  if ($('#quiz')) $('#quiz').onclick = () => startSession('quiz');
  if ($('#drill')) $('#drill').onclick = () => startSession('drill');
  bindExt(view, () => $('#ext-tag').value);
  bindPath();
}

function bindExt(root, tagFn) {
  $$('[data-ext]', root).forEach(b => {
    b.onclick = () => {
      const min = +b.dataset.ext, tag = b.dataset.tag || tagFn();
      C.addEvent(S, { k: 'x', min, tag });
      refresh(); syncSoon();
      toast(`Logged ${min} min of ${{ google: 'Google cert', video: 'video', lab: 'lab', reading: 'reading' }[tag] || tag}.`);
      if (!sess) route();
    };
  });
}
function bindPath() {
  const n = $('#g-next'), c = $('#g-course');
  if (n) n.onclick = () => { C.set(S, 'gModule', +C.get(S, 'gModule') + 1); refresh(); syncSoon(); route(); };
  if (c) c.onclick = () => { C.set(S, 'gCourse', Math.min(9, +C.get(S, 'gCourse') + 1)); C.set(S, 'gModule', 1); refresh(); syncSoon(); route(); };
}

function paceHTML() {
  const p = C.pace(S, D);
  const behind = p.behindMin > 60;
  return `<div class="panel"><h3>Pace</h3>
    <div class="kv"><span>This week</span><b>${hrs(p.weekMin)} of ${hrs(p.weekTarget)}</b></div>
    <div class="pacebox"><div class="trk or"><div data-w="${p.weekMin / p.weekTarget * 100}"></div></div></div>
    <div class="kv"><span>Total</span><b>${hrs(p.totalMin)} of ${p.target} h</b></div>
    <div class="pacebox"><div class="trk"><div data-w="${p.totalMin / (p.target * 60) * 100}"></div></div><div class="mark" data-left="${p.expectedPct}" title="Where you should be today"></div></div>
    <p class="note ${behind ? 'bad' : 'ok'}">${behind ? `${hrs(p.behindMin)} behind the plan. Add a round, or log study you did outside the app.` : 'On pace for your exam date.'}</p></div>`;
}
function gridHTML() {
  const start = C.weekStart(D.today) - 16 * 7;
  let cells = '';
  for (let d = start; d < start + 17 * 7; d++) {
    const cls = d > D.today ? 'fut' : 'l' + (D.levels.get(d) || 0) + (d === D.today ? ' now' : '');
    cells += `<span class="${cls}" title="${C.keyOf(d)}"></span>`;
  }
  return `<div class="panel"><h3>Last 17 weeks</h3><div class="grid">${cells}</div>
    <div class="legend"><span><i class="l1"></i>Check-in</span><span><i class="l2"></i>Study day</span><span><i class="l3"></i>Goal met</span></div>
    <p class="note">Streak freeze this week: ${D.streak.freezeLeft ? 'ready. It covers 1 missed day.' : 'used.'}</p></div>`;
}
function scoreHTML() {
  const rows = CONFIG.domains.map(d => {
    const x = D.score.dom[d.n];
    const pct = x && x.n ? Math.round(x.r / x.n * 100) : null;
    return `<div class="drow"><div>${d.n}. ${esc(d.name)} <small>(${d.w}% of exam)</small><div class="trk"><div data-w="${pct ?? 0}"></div></div></div><b>${pct === null ? '–' : pct + '%'}</b></div>`;
  }).join('');
  return `<div class="panel"><h3>Practice score</h3><div class="dom">${rows}</div>
    <p class="note">From fresh questions only (${plural(D.score.n, 'answer')} so far). Book the exam when it is 80% or more on 2 weekly checks in a row.</p>
    ${D.score.ready ? '<p class="note ok"><b>Your last 2 weekly checks were 80% or more. You can book the exam.</b></p>' : ''}</div>`;
}
function pathHTML(gC, gM) {
  const main = C.mainObjs(), nMain = main.length;
  const started = main.filter(o => D.concepts.has(o)).length;
  const loaded = main.filter(o => BANK.byObj.has(o)).length;
  return `<div class="panel"><h3>Your path</h3>
    <div class="path"><div class="${gC <= 9 ? 'on' : ''}">Google cert<br>${gC} of 9</div><div class="${started ? 'on' : ''}">Security+<br>${started} of ${nMain} topics</div><div class="${D.quizzes.length ? 'on' : ''}">Weekly checks<br>${D.quizzes.length} done</div><div>Exam<br>${esc(new Date(C.dnum(C.get(S, 'examDate')) * 864e5).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' }))}</div></div>
    <div class="gc"><span>Course ${gC}: ${esc(CONFIG.google.courses[gC - 1] || '')}, Module ${gM}</span><span><button class="btn small ghost" id="g-next">Module done</button> <button class="btn small ghost" id="g-course">Course done</button></span></div>
    ${loaded < nMain ? `<p class="note">${loaded} of ${nMain} topics have questions now. The rest are added in batches.</p>` : ''}</div>`;
}

// ---------- Session ----------
function startSession(kind) {
  refresh();
  const items = C.buildSession(kind, S, D, BANK);
  if (!items.length) { toast('Nothing to practise here yet.'); return; }
  sess = { kind, items, i: 0, startMs: Date.now(), objs: new Set(), shownAt: 0, answered: false };
  if (location.hash !== '#session') location.hash = 'session'; else renderSession();
}
function head() {
  const total = sess.items.length;
  return `<div class="shead"><button class="btn ghost small" id="exit">Exit</button><div class="trk"><div data-w="${sess.i / total * 100}"></div></div><span class="count">${sess.i + 1} / ${total}</span></div>`;
}
function renderSession() {
  if (!sess) { location.hash = 'today'; return; }
  const it = sess.items[sess.i];
  if (!it) return renderSummary();
  sess.answered = false; sess.shownAt = Date.now();
  if (it.t === 'c') {
    const c = BANK.concepts.get(it.obj) || {};
    view.innerHTML = `<section class="wrap narrow sess">${head()}<article class="concept">
      <p class="tag"><span class="mode">New topic</span>${badge(it.obj)}${esc(it.obj)} ${esc(objTitle(it.obj))}</p>
      ${lessonHTML(it.obj, c, false)}
      <button class="go" id="next"><span>Got it. Start the questions</span><span>Enter &rarr;</span></button>
    </article></section>`;
    sizes(view); bindExit();
    $('#next').onclick = () => { C.addEvent(S, { k: 'c', o: it.obj, ms: Date.now() - sess.shownAt }); sess.i++; renderSession(); };
    $('#next').focus();
    return;
  }
  const q = BANK.qs.get(it.id);
  if (!q) { sess.i++; return renderSession(); }
  it.perm = C.shuffle([0, 1, 2, 3]);
  const label = { review: 'Review', new: 'New', quiz: 'Weekly check', drill: 'Drill', retry: 'Try again' }[it.m] || '';
  view.innerHTML = `<section class="wrap narrow sess">${head()}<article class="qcard">
    <p class="tag"><span class="mode m-${esc(it.m)}">${label}</span>${badge(q.obj)}${esc(q.obj)} ${esc(objTitle(q.obj))}</p>
    <h2 class="qt">${esc(q.q)}</h2>
    <div class="opts">${it.perm.map((o, k) => `<button class="opt" data-o="${o}"><kbd>${k + 1}</kbd><span>${esc(q.options[o])}</span><span class="why" hidden></span></button>`).join('')}</div>
    <div class="after" hidden>
      <button class="go" id="next"><span>Next</span><span>Enter &rarr;</span></button>
      <div class="tools">
        <button class="btn ghost small" id="ask">Ask Claude to explain</button>
        <button class="btn ghost small" id="rep">Report this question</button>
        <a class="btn ghost small" href="${esc(q.source && q.source.url)}" target="_blank" rel="noopener noreferrer">Source: ${esc(q.source && q.source.title)}</a>
      </div>
      <form class="report" id="repf" hidden><label for="rep-note">What is wrong with this question?</label><textarea id="rep-note"></textarea><span><button class="btn small" type="submit">Save report</button></span></form>
    </div>
  </article></section>`;
  sizes(view); bindExit();
  $$('.opt').forEach(b => { b.onclick = () => answer(b); });
  $('#next').onclick = () => { sess.i++; renderSession(); };
  $('#ask').onclick = () => askClaude(q, it);
  $('#rep').onclick = () => { $('#repf').hidden = false; $('#rep-note').focus(); };
  $('#repf').onsubmit = e => {
    e.preventDefault();
    const note = $('#rep-note').value.trim().slice(0, 1000);
    C.addEvent(S, { k: 'r', q: q.id, note });
    $('#repf').hidden = true; toast('Thanks. The report is saved in Settings.');
  };
}
function answer(btn) {
  if (sess.answered) return;
  sess.answered = true;
  const it = sess.items[sess.i], q = BANK.qs.get(it.id), o = +btn.dataset.o, ok = o === q.answer;
  C.addEvent(S, { k: 'a', q: q.id, c: ok ? 1 : 0, ms: Math.min(Date.now() - sess.shownAt, 180000), m: it.m });
  it.ok = ok; it.pick = o; sess.objs.add(q.obj);
  if (!ok && it.m !== 'quiz' && it.m !== 'retry') sess.items.push({ t: 'q', id: q.id, m: 'retry' });
  $$('.opt').forEach(b => {
    const k = +b.dataset.o;
    b.disabled = true;
    b.classList.add(k === q.answer ? 'right' : k === o ? 'wrong' : 'other');
    const w = $('.why', b);
    const why = String(q.why[k] || '').replace(/^(correct|incorrect|wrong|right)[.!:,]\s+/i, '');
    w.innerHTML = `<b>${k === q.answer ? (ok ? 'Correct.' : 'Correct answer.') : k === o ? 'Your answer: wrong.' : 'Wrong.'}</b> ${esc(why)}`;
    w.hidden = false;
  });
  $('.after').hidden = false;
  $('#next span').textContent = sess.i + 1 < sess.items.length ? 'Next' : 'Finish';
  $('#next').focus();
}
function askClaude(q, it) {
  const p = `I am studying for the CompTIA Security+ ${C.isExtra(q.obj) ? CONFIG.extra.exam : CONFIG.exam.code} exam. Explain this question in simple English. Use a real-world example, and give me one easy way to remember it.\n\nObjective ${q.obj}: ${objTitle(q.obj)}\nQuestion: ${q.q}\n${q.options.map((o, k) => `${LET[k]}) ${o}`).join('\n')}\nCorrect answer: ${LET[q.answer]}) ${q.options[q.answer]}` +
    (it.pick !== undefined && it.pick !== q.answer ? `\nMy answer was: ${LET[it.pick]}) ${q.options[it.pick]}` : '');
  let copied;
  try { copied = navigator.clipboard.writeText(p); } catch { copied = Promise.reject(); }
  window.open('https://claude.ai/new', '_blank', 'noopener');
  copied.then(() => toast('Prompt copied. Paste it in Claude (Ctrl+V or Cmd+V).'), () => toast('Could not copy the prompt. Your browser blocked it.'));
}
function bindExit() { $('#exit').onclick = () => { sess = null; location.hash = 'today'; }; }

function renderSummary() {
  const real = sess.items.filter(x => x.t === 'q' && x.m !== 'retry' && x.ok !== undefined);
  const n = real.length, r = real.filter(x => x.ok).length;
  const min = Math.max(1, Math.round((Date.now() - sess.startMs) / 60000));
  C.addEvent(S, { k: 's', kind: sess.kind, n, r, min });
  refresh(); syncSoon(0);
  const goal = +C.get(S, 'dailyGoalMin');
  const objs = [...sess.objs].sort();
  const missed = n - r;
  const msg = sess.kind === 'quiz'
    ? `This check counts in your practice score: ${n ? Math.round(r / n * 100) : 0}% this week.`
    : missed ? `You missed ${plural(missed, 'question')}. ${missed === 1 ? 'It comes' : 'They come'} back tomorrow.` : 'No mistakes. These questions come back later, with longer gaps.';
  view.innerHTML = `<section class="wrap narrow sess"><article class="summary">
    <b class="big">${r}/${n}</b>
    <h2>${sess.kind === 'quiz' ? 'Weekly check done' : 'Session done'}</h2>
    <p>${esc(msg)}</p>
    <p>Streak: <b>${plural(D.streak.n, 'day')}</b>. Today: <b>${Math.round(D.todayMin)} of ${goal} min</b>.</p>
    <div class="alt"><button class="go" id="again"><span>Keep going: one more round</span><span>Enter &rarr;</span></button><button class="btn ghost" id="home">Back to Today</button></div>
    <div class="ext"><span>Did a Google cert step?</span><button class="btn small" data-ext="15" data-tag="google">+15 min Google</button><button class="btn small" data-ext="30" data-tag="google">+30 min Google</button></div>
    ${objs.length ? `<p class="note">Optional, after your questions: watch a free video on ${esc(objs.join(', '))} in the <a href="${esc(CONFIG.video.url)}" target="_blank" rel="noopener noreferrer">${esc(CONFIG.video.title)}</a>. Then come back and log it.</p>` : ''}
  </article></section>`;
  sess = null;
  $('#again').onclick = () => startSession('full');
  $('#home').onclick = () => { location.hash = 'today'; };
  bindExt(view, () => 'google');
  $('#again').focus();
}

// ---------- Progress ----------
function vProgress() {
  const head = `<thead><tr><th>Obj.</th><th>Topic</th><th>Status</th><th class="n">Seen</th><th class="n">Right</th><th class="n">Due</th><th class="n">Fresh left</th></tr></thead>`;
  const rowsFor = objs => objs.map(o => {
      const st = C.objStatus(o, D, BANK);
      return `<tr><td>${esc(o)}</td><td><a href="#lesson/${esc(o)}" title="Open the lesson">${esc(objTitle(o))}</a></td><td><span class="pill ${st.key}">${st.label}</span></td><td class="n">${st.total ? `${st.seen}/${st.total}` : '–'}</td><td class="n">${st.acc === null || st.acc === undefined ? '–' : st.acc + '%'}</td><td class="n">${st.total ? st.due : '–'}</td><td class="n">${st.vaultTotal ? `${st.vaultLeft}/${st.vaultTotal}` : '–'}</td></tr>`;
    }).join('');
  const main = C.mainObjs();
  const doms = CONFIG.domains.map(d => {
    const objs = main.filter(o => +o[0] === d.n);
    return `<div class="panel"><h2>${d.n}. ${esc(d.name)} <small class="note">(${d.w}% of the exam)</small></h2><div class="scroll"><table class="stack">
      ${head}<tbody>${rowsFor(objs)}</tbody></table></div></div>`;
  }).join('');
  const ex = (CONFIG.extra && CONFIG.extra.ids) || [];
  const extra = ex.length ? `<div class="panel"><h2>Extra: new in ${esc(CONFIG.extra.exam)}</h2>
    <p class="note">These are not on your ${esc(CONFIG.exam.code)} exam. They come after the ${main.length} ${esc(CONFIG.exam.code)} topics and do not count in your practice score.</p>
    <div class="scroll"><table class="stack">${head}<tbody>${rowsFor(ex)}</tbody></table></div></div>` : '';
  const qz = D.quizzes.slice().reverse().map(x => `<tr><td>${esc(C.keyOf(x.dn))}</td><td class="n">${x.r}/${x.n}</td><td class="n">${Math.round(x.r / x.n * 100)}%</td></tr>`).join('');
  const p = C.pace(S, D);
  view.innerHTML = `<section class="wrap page">
    <h1>Progress</h1>
    <div class="panel"><h2>Totals</h2>
      <div class="kv"><span>Study time so far</span><b>${hrs(p.totalMin)} of ${p.target} h</b></div>
      <div class="kv"><span>Practice questions answered</span><b>${[...D.cards.values()].reduce((a, c) => a + c.n, 0)}</b></div>
      <div class="kv"><span>Fresh questions answered</span><b>${D.vault.size}</b></div>
      <div class="kv"><span>Current streak</span><b>${plural(D.streak.n, 'day')}</b></div>
      <p class="note">"Right" is your accuracy in practice. "Fresh left" is how many unseen questions remain for weekly checks. Click a topic to read its lesson.</p></div>
    ${doms}
    ${extra}
    <div class="panel"><h2>Weekly checks</h2>${qz ? `<div class="scroll"><table><thead><tr><th>Date</th><th class="n">Score</th><th class="n">%</th></tr></thead><tbody>${qz}</tbody></table></div>` : '<p class="note">No weekly check yet. It shows on Today after you start your first topic.</p>'}</div>
  </section>`;
}

// ---------- Lesson (read only, logs nothing) ----------
function vLesson(o) {
  const c = BANK.concepts.get(o);
  if (!c || !CONFIG.objectives[o]) { location.hash = 'progress'; return; }
  view.innerHTML = `<section class="wrap narrow page lesson"><p><a class="btn ghost small" href="#progress">&larr; Back to Progress</a></p>
    <article class="concept"><p class="tag"><span class="mode">Lesson</span>${badge(o)}${esc(o)} ${esc(objTitle(o))}</p>
    ${lessonHTML(o, c, true)}</article></section>`;
}

// ---------- Settings ----------
function vSettings() {
  const y = S.sync, conf = Sync.configured(S);
  const exp = y.expires ? C.daysUntil(y.expires) : null;
  const def90 = C.keyOf(C.todayNum() + 90);
  const reports = D.reports;
  view.innerHTML = `<section class="wrap page narrow">
    <h1>Settings</h1>

    <div class="panel"><h2>Exam and goals</h2>
      <form id="goals" class="form">
        <div class="field"><label for="s-exam">Exam date</label><input id="s-exam" type="date" value="${esc(C.get(S, 'examDate'))}" required><small>${esc(CONFIG.exam.code)} English retires on ${esc(fmtDate(CONFIG.exam.retires))}.</small></div>
        <div class="field"><label for="s-hours">Target study hours</label><input id="s-hours" type="number" min="20" max="600" value="${esc(C.get(S, 'targetHours'))}" required><small>Total, from ${esc(fmtDate(C.get(S, 'startDate')))} to the exam.</small></div>
        <div class="field"><label for="s-goal">Daily goal (minutes)</label><input id="s-goal" type="number" min="15" max="300" value="${esc(C.get(S, 'dailyGoalMin'))}" required><small>${CONFIG.plan.floorMin} min is always a full study day.</small></div>
        <div class="field"><label for="s-gc">Google cert course</label><select id="s-gc">${CONFIG.google.courses.map((c, i) => `<option value="${i + 1}" ${+C.get(S, 'gCourse') === i + 1 ? 'selected' : ''}>${i + 1}. ${esc(c)}</option>`).join('')}</select></div>
        <div class="field"><label for="s-gm">Google cert module</label><input id="s-gm" type="number" min="1" max="20" value="${esc(C.get(S, 'gModule'))}" required></div>
        <div class="field"><button class="btn" type="submit">Save</button></div>
      </form></div>

    <div class="panel"><h2>Sync between your computers</h2>
      <p class="statusline">${conf ? `Status: ${esc(syncState()[0])}${exp !== null ? `. Token expires in ${plural(Math.max(0, exp), 'day')} (${esc(fmtDate(y.expires))}).` : '.'}` : 'Sync is off. Your progress is saved on this computer only.'}</p>
      ${y.lastError && y.status !== 'ok' ? `<p class="note bad">Last problem: ${esc(y.lastError)}</p>` : ''}
      <p>Do this once on each computer. You can use the same token on both.</p>
      <ol class="steps">
        <li>Open <a href="${esc(CONFIG.tokenUrl)}" target="_blank" rel="noopener noreferrer">GitHub: new fine-grained token</a>.</li>
        <li>Token name: <b>secplus sync</b>. Expiration: <b>90 days</b>.</li>
        <li>Repository access: <b>Only select repositories</b>, then pick <b>secplus-progress</b>.</li>
        <li>Permissions: Repository permissions, <b>Contents: Read and write</b>. Nothing else.</li>
        <li>Click <b>Generate token</b>, copy it, and paste it below.</li>
      </ol>
      <form id="syncf" class="form">
        <div class="field"><label for="y-owner">GitHub username</label><input id="y-owner" autocomplete="username" value="${esc(y.owner || '')}" placeholder="your-username" required></div>
        <div class="field"><label for="y-repo">Progress repo</label><input id="y-repo" value="${esc(y.repo || 'secplus-progress')}" required></div>
        <div class="field"><label for="y-token">Token</label><input id="y-token" type="password" autocomplete="off" placeholder="${conf ? 'Saved. Paste a new one to replace it.' : 'github_pat_…'}" ${conf ? '' : 'required'}></div>
        <div class="field"><label for="y-exp">Token expires on</label><input id="y-exp" type="date" value="${esc(y.expires || def90)}" required></div>
        <div class="field"><button class="btn" type="submit">Test and save</button></div>
      </form>
      <div class="row">${conf ? '<button class="btn ghost" id="y-now">Sync now</button><button class="btn danger" id="y-remove">Remove token from this computer</button>' : ''}</div>
      <p class="note">The token stays in this browser on this computer only. It is never in the app's code. This page can only send data to api.github.com.</p></div>

    <div class="panel"><h2>Backup</h2>
      <p>Save all your progress to a file, or load a file. Loading adds to your progress. It never deletes anything.</p>
      <div class="row"><button class="btn ghost" id="b-export">Save backup file</button><label class="btn ghost" for="b-import">Load backup file</label><input id="b-import" type="file" accept="application/json,.json" hidden></div></div>

    <div class="panel"><h2>Install as an app</h2>
      <p>Then it opens from your Dock (Mac) or Start menu and taskbar (Windows), like a normal app.</p>
      ${installEvt ? '<button class="btn" id="install">Install Security+ Coach</button>' : '<p class="note">In Chrome or Edge: click the install icon at the right end of the address bar. Or open the browser menu and choose "Install Security+ Coach" (Chrome: Cast, save, and share). If the app is already installed, you are done.</p>'}</div>

    <div class="panel"><h2>Question reports (${reports.length})</h2>
      ${reports.length ? `<ul>${reports.slice(-20).reverse().map(r => `<li><b>${esc(r.q)}</b>: ${esc(r.note || '(no note)')}</li>`).join('')}</ul><button class="btn ghost" id="r-copy">Copy all reports</button><p class="note">Paste them to Claude so the questions get fixed.</p>` : '<p class="note">No reports. Use "Report this question" after any answer.</p>'}</div>

    <div class="panel"><h2>Remove data</h2>
      <p>This deletes all progress on this computer. Progress in your sync repo stays.</p>
      <button class="btn danger" id="wipe">Delete progress on this computer</button></div>
  </section>`;

  $('#goals').onsubmit = e => {
    e.preventDefault();
    C.set(S, 'examDate', $('#s-exam').value);
    C.set(S, 'targetHours', Math.round(+$('#s-hours').value));
    C.set(S, 'dailyGoalMin', Math.round(+$('#s-goal').value));
    C.set(S, 'gCourse', +$('#s-gc').value);
    C.set(S, 'gModule', Math.round(+$('#s-gm').value));
    refresh(); syncSoon(); toast('Saved.');
  };
  $('#syncf').onsubmit = async e => {
    e.preventDefault();
    const btn = $('#syncf button'); btn.disabled = true; btn.textContent = 'Testing…';
    const old = { ...S.sync };
    const tok = $('#y-token').value.trim();
    S.sync.owner = $('#y-owner').value.trim();
    S.sync.repo = $('#y-repo').value.trim();
    if (tok) S.sync.token = tok;
    S.sync.expires = $('#y-exp').value;
    try {
      const res = await Sync.testAccess(S);
      S.sync.status = ''; C.save(S);
      const r = await Sync.syncNow(S);
      refresh();
      toast(r.error ? 'Saved, but the first sync failed. See the status line.' : 'Sync is on.' + (res.warn ? ' ' + res.warn : ''));
      vSettings();
    } catch (err) {
      Object.assign(S.sync, old); if (!old.token) delete S.sync.token; C.save(S);
      btn.disabled = false; btn.textContent = 'Test and save';
      toast(err.message || 'That did not work.');
    }
  };
  if ($('#y-now')) $('#y-now').onclick = async () => { const r = await Sync.syncNow(S); refresh(); vSettings(); toast(r.error ? 'Sync failed. See the status line.' : 'Synced.'); };
  if ($('#y-remove')) $('#y-remove').onclick = () => { delete S.sync.token; S.sync.status = ''; C.save(S); refresh(); vSettings(); toast('Token removed from this computer.'); };
  $('#b-export').onclick = () => {
    const blob = new Blob([JSON.stringify({ app: 'secplus-coach', exported: Date.now(), events: S.events, settings: S.settings }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `secplus-backup-${C.dkey(Date.now())}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  $('#b-import').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const n = C.merge(S, JSON.parse(await f.text())); S.sync.dirty = true; C.save(S); refresh(); syncSoon(); toast(`Loaded. ${plural(n, 'new item')} added.`); vSettings(); }
    catch { toast('That file is not a Security+ Coach backup.'); }
  };
  if ($('#install')) $('#install').onclick = async () => { installEvt.prompt(); await installEvt.userChoice.catch(() => null); installEvt = null; vSettings(); };
  if ($('#r-copy')) $('#r-copy').onclick = () => {
    const txt = 'Security+ Coach question reports:\n' + reports.map(r => `- ${r.q}: ${r.note || '(no note)'}`).join('\n');
    navigator.clipboard.writeText(txt).then(() => toast('Copied.'), () => toast('Could not copy.'));
  };
  const wipe = $('#wipe');
  wipe.onclick = () => {
    if (!wipe.dataset.armed) { wipe.dataset.armed = '1'; wipe.textContent = 'Click again to delete'; setTimeout(() => { if (wipe.isConnected) { delete wipe.dataset.armed; wipe.textContent = 'Delete progress on this computer'; } }, 4000); return; }
    const keepSync = { owner: S.sync.owner, repo: S.sync.repo };
    S.events = []; S.settings = {}; S.sync = keepSync; C.save(S); refresh(); toast('Progress on this computer deleted.'); location.hash = 'today';
  };
}

// ---------- routing, sync timing, keys ----------
function route() {
  const h = location.hash.slice(1) || 'today';
  if (h === 'session') { if (sess) renderSession(); else location.hash = 'today'; return; }
  if (sess) sess = null;
  if (h.startsWith('lesson/')) { vLesson(decodeURIComponent(h.slice(7))); renderTop(); window.scrollTo(0, 0); return; }
  ({ today: vToday, progress: vProgress, settings: vSettings }[h] || vToday)();
  renderTop();
  window.scrollTo(0, 0);
}
let syncTimer = null;
function syncSoon(delay = 4000) {
  if (!Sync.configured(S)) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => Sync.syncNow(S).then(afterSync), delay);
}
function afterSync(res) {
  refresh();
  if (res && res.added && !sess && location.hash !== '#settings') route();
}

document.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input, textarea, select')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (location.hash === '#session' && sess) {
    const n = +e.key;
    if (n >= 1 && n <= 4 && !sess.answered) { const b = $$('.opt')[n - 1]; if (b) { e.preventDefault(); b.click(); } return; }
  }
  if (e.key === 'Enter' && $('#next') && !$('.after[hidden]') && document.activeElement !== $('#next')) { e.preventDefault(); $('#next').click(); }
});
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (location.hash === '#settings') vSettings(); });

async function boot() {
  BANK = await C.loadBank(CONFIG.banks);
  refresh();
  window.addEventListener('hashchange', route);
  route();
  if (Sync.configured(S)) Sync.syncNow(S).then(afterSync);
  setInterval(() => {
    renderTop();
    if (S.sync.dirty && Sync.configured(S) && document.visibilityState === 'visible') Sync.syncNow(S).then(afterSync);
  }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      const before = D.today; refresh();
      if (D.today !== before && !sess) route();
      if (Sync.configured(S)) Sync.syncNow(S).then(afterSync);
    } else if (S.sync.dirty && Sync.configured(S)) Sync.syncNow(S);
  });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
