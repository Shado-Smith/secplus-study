// Browser smoke test through Chrome DevTools. Start: python3 -m http.server 8123 and
// google-chrome --headless=new --remote-debugging-port=9333, then: node tools/smoke-browser.mjs
// Minimal Chrome DevTools Protocol driver for a smoke test of the app.
import { writeFileSync } from 'node:fs';
const base = process.argv[2] || 'http://127.0.0.1:8123/';
const tgt = await (await fetch('http://127.0.0.1:9333/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(tgt.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pend = new Map(); const errors = [];
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errors.push('CONSOLE ' + m.params.args.map(a => a.value ?? a.description).join(' '));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push('LOG ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
});
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(expr + ' => ' + JSON.stringify(r.result.exceptionDetails)); return r.result?.result?.value; };
const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); writeFileSync('/tmp/shots/' + name + '.png', Buffer.from(r.result.data, 'base64')); };
const click = async sel => { const ok = await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return false; e.click(); return true})()`); if (!ok) throw new Error('missing ' + sel); await sleep(250); };
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: base }); await sleep(1200);
await ev("Promise.all([caches.keys().then(k=>Promise.all(k.map(x=>caches.delete(x)))), navigator.serviceWorker.getRegistrations().then(r=>Promise.all(r.map(x=>x.unregister())))]).then(()=>{localStorage.clear(); return true})");
await send('Page.reload', { ignoreCache: true }); await sleep(1500);
await shot('01-today-empty');
console.log('title:', await ev('document.title'), '| days:', await ev("document.querySelector('#t-days').textContent"));
// full session: answer each question with option 1, record count
await click('#go');
await shot('02-concept');
let steps = 0;
for (; steps < 80; steps++) {
  const state = await ev(`document.querySelector('.summary')?'summary':document.querySelector('.concept')?'concept':document.querySelector('.opt:not([disabled])')?'q':document.querySelector('.after:not([hidden])')?'answered':'other'`);
  if (state === 'summary') break;
  if (state === 'concept') { await click('#next'); continue; }
  if (state === 'q') { if (steps === 1) await shot('03-question'); await ev(`document.querySelectorAll('.opt')[${steps % 4}].click()`); await sleep(150); if (steps === 1) await shot('04-answered'); continue; }
  if (state === 'answered') { await click('#next'); continue; }
  throw new Error('unknown state at step ' + steps);
}
await shot('05-summary');
console.log('summary:', await ev("document.querySelector('.summary .big').textContent"), '| streak:', await ev("document.querySelector('#t-streak').textContent"));
await click('#home'); await sleep(300);
await shot('06-today-after');
console.log('quiz card:', await ev("!!document.querySelector('#quiz')"), '| plan:', await ev("[...document.querySelectorAll('.plan li span')].map(x=>x.textContent).join(' | ')"));
await click('#quiz');
for (let i = 0; i < 40; i++) {
  const st = await ev(`document.querySelector('.summary')?'summary':document.querySelector('.opt:not([disabled])')?'q':'answered'`);
  if (st === 'summary') break;
  if (st === 'q') { await ev(`document.querySelector('.opt').click()`); await sleep(100); } else await click('#next');
}
console.log('quiz done:', await ev("document.querySelector('.summary h2').textContent"), '| score:', await ev("document.querySelector('#t-score').textContent"));
// log outside study
await click('#home'); await ev(`document.querySelector('[data-ext="30"]').click()`); await sleep(300);
console.log('after +30:', await ev("document.querySelector('.goal-t span').textContent"));
await shot('07-today-after-quiz');
// keyboard: start check-in, press 1 then Enter
await click('#checkin');
for (let i = 0; i < 20; i++) {
  const st = await ev(`document.querySelector('.summary')?'summary':document.querySelector('.concept')?'concept':document.querySelector('.opt:not([disabled])')?'q':'answered'`);
  if (st === 'summary') break;
  if (st === 'q') { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: '2', text: '2' }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: '2' }); await sleep(150); }
  else { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(200); }
}
console.log('check-in via keyboard:', await ev("document.querySelector('.summary .big')?.textContent"));
await ev("location.hash='progress'"); await sleep(400); await shot('08-progress');
await ev("location.hash='settings'"); await sleep(400); await shot('09-settings');
// export works (creates a blob link) and a fake sync setup fails cleanly
await ev(`(()=>{document.querySelector('#y-owner').value='nobody-x';document.querySelector('#y-token').value='github_pat_fake';document.querySelector('#syncf').requestSubmit();})()`);
await sleep(4000);
console.log('fake token toast:', await ev("document.querySelector('#toast').textContent"), '| sync badge:', await ev("document.querySelector('#t-sync').textContent"));
// reload keeps progress
await send('Page.reload'); await sleep(1500);
console.log('after reload streak:', await ev("document.querySelector('#t-streak').textContent"), '| events:', await ev("JSON.parse(localStorage.getItem('secplus.v1')).events.length"));
// phone + dark
await ev("location.hash='today'"); await sleep(300);
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await sleep(400); await shot('10-phone-today');
console.log('phone overflow:', await ev('document.documentElement.scrollWidth > window.innerWidth'));
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
await sleep(300); await shot('11-dark-today');
await ev("location.hash='settings'"); await sleep(300);
console.log('sw:', await ev("navigator.serviceWorker.getRegistrations().then(r=>r.length)"));
console.log('ERRORS:', errors.length ? '\n' + errors.join('\n') : 'none');
ws.close(); process.exit(0);
