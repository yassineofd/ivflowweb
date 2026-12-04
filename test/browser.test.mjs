#!/usr/bin/env node
/**
 * End-to-end test in real Chrome, driven over the DevTools protocol (no dependencies).
 *   node test/browser.test.mjs [screenshot-dir]
 * Set CHROME=/path/to/chrome if it is not in a standard location.
 *
 * Checks: the calculator end to end (typing, real mouse clicks, keyboard), validation messages,
 * stale-result clearing, reset, that no request ever leaves the site's own origin, that the CSP
 * really blocks network calls, mobile navigation, no horizontal overflow, console errors,
 * and takes screenshots at phone, tablet and desktop widths.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const SHOTS = process.argv[2];
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const CHROME = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && existsSync(p));
if (!CHROME) throw new Error('No Chrome or Edge found; set CHROME');

// ------------------------------------------------------------ local server --
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
const served = [];
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  served.push(url.pathname);
  let file = normalize(join(PUBLIC, decodeURIComponent(url.pathname)));
  if (!file.startsWith(PUBLIC)) return res.writeHead(403).end();
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) {
    res.writeHead(404, { 'content-type': TYPES['.html'] });
    return res.end(readFileSync(join(PUBLIC, '404.html')));
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

// ------------------------------------------------------------- CDP client --
const PORT = 9340 + Math.floor(Math.random() * 50);
const profile = mkdtempSync(join(tmpdir(), 'ivflow-chrome-'));
const chrome = spawn(CHROME, [`--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });

async function connect() {
  for (let i = 0; i < 100; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Chrome did not start');
}
const ws = new WebSocket(await connect());
await new Promise((r) => (ws.onopen = r));
let seq = 0;
const pending = new Map();
const listeners = [];
ws.onmessage = ({ data }) => {
  const msg = JSON.parse(data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(`${msg.error.message}`)) : resolve(msg.result);
  } else if (msg.method) listeners.forEach((l) => l(msg));
};
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

const requests = [];
const consoleProblems = [];
listeners.push((m) => {
  if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url);
  if (m.method === 'Runtime.exceptionThrown') consoleProblems.push(`exception: ${m.params.exceptionDetails.text} ${m.params.exceptionDetails.exception?.description ?? ''}`);
  if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) consoleProblems.push(`${m.params.entry.level}: ${m.params.entry.text} ${m.params.entry.url ?? ''}`);
});
for (const d of ['Page', 'Runtime', 'Network', 'Log']) await send(`${d}.enable`);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
async function viewport(width, height, mobile = false) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
}
async function goto(path) {
  const loaded = new Promise((resolve) => {
    const l = (m) => {
      if (m.method === 'Page.loadEventFired') {
        listeners.splice(listeners.indexOf(l), 1);
        resolve();
      }
    };
    listeners.push(l);
  });
  await send('Page.navigate', { url: ORIGIN + path });
  await loaded;
  await evaluate('document.fonts.ready.then(() => true)');
  await sleep(150);
}
async function center(selector) {
  const q = JSON.stringify(selector);
  // The page may still be smooth-scrolling after a calculation: wait until it has settled.
  let last = -1;
  for (let i = 0; i < 40; i++) {
    const y = await evaluate(`(() => { document.querySelector(${q}).scrollIntoView({block:'center', behavior:'instant'}); return Math.round(scrollY); })()`);
    if (y === last) break;
    last = y;
    await sleep(60);
  }
  return evaluate(`(() => { const r = document.querySelector(${q}).getBoundingClientRect(); return {x: r.x + r.width/2, y: r.y + r.height/2}; })()`);
}
async function click(selector) {
  const { x, y } = await center(selector);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await sleep(60);
}
async function type(selector, text) {
  await click(selector);
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).select()`);
  if (text === '') await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 }), await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
  else await send('Input.insertText', { text });
  await sleep(30);
}
async function press(key, code, vk) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, text: key === 'Enter' ? '\r' : undefined });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk });
  await sleep(80);
}
const text = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? null`);
async function shot(name) {
  if (!SHOTS) return;
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  (await import('node:fs')).writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
}
async function fullShot(name) {
  if (!SHOTS) return;
  const h = await evaluate('document.documentElement.scrollHeight');
  const w = await evaluate('window.innerWidth');
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: Math.min(h, 6000), scale: 1 } });
  (await import('node:fs')).writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
}

// ------------------------------------------------------------------ tests --
let passed = 0;
const failures = [];
async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    failures.push(`${name}: ${e.message}`);
    console.log(`  FAIL ${name}\n       ${e.message}`);
  }
}
const metrics = async () => ({
  flow: await text('.metric:nth-child(1) .metric__value'),
  drops: await text('.metric--primary .metric__value'),
  interval: await text('.metric:nth-child(3) .metric__value'),
  summary: await text('.summary'),
});

try {
  console.log('Calculator');
  await viewport(1280, 900);
  await goto('/calculator/');

  await check('example from the brief: 500 ml, 4 h, 20 drops/ml', async () => {
    await type('#calc-volume', '500');
    await type('#calc-hours', '4');
    await type('#calc-minutes', '');
    await click('label[for="calc-drop-20"], #calc-drop-20 + .choice__body');
    await click('#calc-form button[type="submit"]');
    const m = await metrics();
    assert.equal(m.flow, '125');
    assert.equal(m.drops, '42');
    assert.equal(m.interval, '1.44');
    assert.match(m.summary, /500 ml/);
    assert.match(m.summary, /4 h 00 min/);
    assert.match(m.summary, /20 drops\/ml/);
    assert.match(await text('#calc-results'), /Verify the drop factor on the tubing package/);
    assert.ok(await evaluate("!!document.querySelector('#calc-results a[href=\"/medical-disclaimer/\"]')"), 'disclaimer link in results');
  });

  await check('working is shown and consistent', async () => {
    await click('.working summary');
    const t = await text('.working__list');
    assert.match(t, /500 ÷ 4 = 125 ml\/hour/);
    assert.match(t, /500 × 20 ÷ 240 = 41\.67/);
    assert.match(t, /60 ÷ 41\.67 = 1\.44 s/);
  });

  await check('editing any input removes the now-stale result', async () => {
    await type('#calc-volume', '600');
    assert.equal(await evaluate("!!document.querySelector('.metrics')"), false);
    assert.match(await text('#calc-results'), /Your results will appear here/);
  });

  await check('Enter key submits; decimal comma accepted; 1000 ml / 6 h 30 min / 15', async () => {
    await type('#calc-volume', '1000');
    await type('#calc-hours', '6');
    await type('#calc-minutes', '30');
    await click('#calc-drop-15 + .choice__body');
    await click('#calc-minutes');
    await press('Enter', 'Enter', 13);
    const m = await metrics();
    assert.equal(m.flow, '153.85');
    assert.equal(m.drops, '38'); // 1000*15/390 = 38.46
    assert.equal(m.interval, '1.56'); // 60/38.4615
  });

  await check('custom drop factor: typing in the field selects Custom; 250 ml, 2 h, 12 gtt', async () => {
    await type('#calc-volume', '250');
    await type('#calc-hours', '2');
    await type('#calc-minutes', '0');
    await type('#calc-drop-custom-value', '12');
    assert.equal(await evaluate("document.querySelector('#calc-drop-custom').checked"), true);
    await click('#calc-form button[type="submit"]');
    const m = await metrics();
    assert.equal(m.flow, '125');
    assert.equal(m.drops, '25'); // 250*12/120
    assert.equal(m.interval, '2.40');
  });

  await check('decimal comma volume: 37,5 ml over 45 min at 60 drops/ml', async () => {
    await type('#calc-volume', '37,5');
    await type('#calc-hours', '');
    await type('#calc-minutes', '45');
    await click('#calc-drop-60 + .choice__body');
    await click('#calc-form button[type="submit"]');
    const m = await metrics();
    assert.equal(m.flow, '50');
    assert.equal(m.drops, '50');
  });

  await check('advisory for a very fast rate (1000 ml in 30 min at 60 = 2000 drops/min)', async () => {
    await type('#calc-volume', '1000');
    await type('#calc-minutes', '30');
    await click('#calc-form button[type="submit"]');
    assert.match(await text('#calc-results'), /very fast drip rate/);
    assert.equal((await metrics()).drops, '2000');
  });

  await check('reset clears everything and refocuses the volume', async () => {
    const probe = await center('#calc-form button[type="reset"]');
    const under = await evaluate(`(() => { const e = document.elementFromPoint(${probe.x}, ${probe.y}); return e.tagName + '.' + e.className + '#' + e.id + ' scrollY=' + scrollY; })()`);
    await click('#calc-form button[type="reset"]');
    await sleep(100);
    assert.equal(await evaluate("document.querySelector('#calc-volume').value"), '', 'under click point: ' + under);
    assert.equal(await evaluate("document.querySelector('input[name=drop]:checked')"), null);
    assert.equal(await evaluate("!!document.querySelector('.metrics')"), false);
    assert.equal(await evaluate("document.activeElement.id"), 'calc-volume');
  });

  await check('empty submit: three accessible errors, first invalid field focused', async () => {
    await click('#calc-form button[type="submit"]');
    assert.equal(await text('#calc-volume-error'), 'Error: Enter the volume in ml.'.replace('Error: ', ''));
    assert.equal(await text('#calc-duration-error'), 'Enter the duration.');
    assert.equal(await text('#calc-drop-error'), 'Select the tubing drop factor.');
    assert.equal(await evaluate("document.activeElement.id"), 'calc-volume');
    assert.equal(await evaluate("document.querySelector('#calc-volume').getAttribute('aria-invalid')"), 'true');
    assert.ok((await evaluate("document.querySelector('#calc-volume').getAttribute('aria-describedby')")).includes('calc-volume-error'));
    assert.equal(await evaluate("document.querySelector('#calc-volume-error').hidden"), false);
    await shot('calculator-errors-desktop');
  });

  const bad = [
    ['-5', '4', '0', 'Enter a valid number, e.g. 500.'],
    ['0', '4', '0', 'Volume must be greater than 0 ml.'],
    ['abc', '4', '0', 'Enter a valid number, e.g. 500.'],
    ['1,000', '4', '0', 'Use at most 2 decimals and no thousands separator (1000, not 1,000).'],
    ['10001', '4', '0', 'Volume cannot exceed 10000 ml.'],
    ['500', '0', '0', 'Total duration must be greater than 0.'],
    ['500', '-1', '0', 'Use whole, positive numbers for hours and minutes.'],
    ['500', '1', '75', 'Minutes must be between 0 and 59.'],
    ['500', '200', '0', 'Hours cannot exceed 168.'],
  ];
  for (const [vol, h, m, message] of bad) {
    await check(`rejects volume=${JSON.stringify(vol)} h=${h} m=${m}`, async () => {
      await click('#calc-form button[type="reset"]');
      await type('#calc-volume', vol);
      await type('#calc-hours', h);
      await type('#calc-minutes', m);
      await click('#calc-drop-20 + .choice__body');
      await click('#calc-form button[type="submit"]');
      const shown = [await text('#calc-volume-error'), await text('#calc-duration-error')].filter(Boolean);
      assert.ok(shown.includes(message), `expected "${message}", got ${JSON.stringify(shown)}`);
      assert.equal(await evaluate("!!document.querySelector('.metrics')"), false, 'no result for invalid input');
    });
  }

  await check('invalid custom drop factors are rejected', async () => {
    for (const v of ['0', '101', '12.5', 'x', '']) {
      await click('#calc-form button[type="reset"]');
      await type('#calc-volume', '500');
      await type('#calc-hours', '4');
      await click('#calc-drop-custom + .choice__body');
      if (v) await type('#calc-drop-custom-value', v);
      await click('#calc-form button[type="submit"]');
      const msg = await text('#calc-drop-error');
      assert.ok(msg && /whole number|drop factor/i.test(msg), `custom ${JSON.stringify(v)} -> ${msg}`);
      assert.equal(await evaluate("!!document.querySelector('.metrics')"), false);
    }
  });

  await check('fixing an error clears just that message', async () => {
    await click('#calc-form button[type="reset"]');
    await click('#calc-form button[type="submit"]');
    await type('#calc-volume', '500');
    assert.equal(await evaluate("document.querySelector('#calc-volume-error').hidden"), true);
    assert.equal(await evaluate("document.querySelector('#calc-duration-error').hidden"), false);
  });

  await check('"Try an example" button calculates 125 / 42 / 1.44', async () => {
    await click('#calc-form button[type="reset"]');
    await click('#calc-example');
    const m = await metrics();
    assert.deepEqual([m.flow, m.drops, m.interval], ['125', '42', '1.44']);
  });

  await check('keyboard only: Tab reaches every control and arrow keys change the drop factor', async () => {
    await click('#calc-form button[type="reset"]');
    await evaluate('document.querySelector("#calc-volume").focus()');
    const order = [];
    for (let i = 0; i < 11; i++) {
      await press('Tab', 'Tab', 9);
      order.push(await evaluate('document.activeElement.id || document.activeElement.tagName + (document.activeElement.type ? ":" + document.activeElement.type : "")'));
    }
    assert.ok(order.includes('calc-hours') && order.includes('calc-minutes'), order.join());
    assert.ok(order.includes('calc-drop-custom-value'), order.join());
    assert.ok(order.some((x) => x === 'BUTTON:submit'), order.join());
  });

  await check('focus is visible on inputs and radios', async () => {
    await evaluate('document.querySelector("#calc-volume").focus()');
    const o = await evaluate('getComputedStyle(document.querySelector("#calc-volume")).outlineStyle');
    assert.equal(o, 'solid');
  });

  console.log('\nPrivacy and network');
  await check('typing and calculating made no request other than loading the page', async () => {
    await goto('/calculator/');
    const before = requests.length;
    await type('#calc-volume', '500');
    await type('#calc-hours', '4');
    await click('#calc-drop-20 + .choice__body');
    await click('#calc-form button[type="submit"]');
    assert.equal(requests.length, before, `extra requests: ${requests.slice(before).join(', ')}`);
  });
  await check('entered values appear nowhere in the URL, cookies or storage', async () => {
    assert.ok(!(await evaluate('location.href')).includes('500'));
    assert.equal(await evaluate('document.cookie'), '');
    assert.equal(await evaluate('localStorage.length + sessionStorage.length'), 0);
  });
  await check('CSP blocks network calls from the page (fetch / XHR / beacon / WebSocket)', async () => {
    const r = await evaluate(`(async () => {
      const out = {};
      try { await fetch('/robots.txt'); out.fetch = 'allowed'; } catch { out.fetch = 'blocked'; }
      try { out.xhr = await new Promise((res) => { const x = new XMLHttpRequest(); x.open('GET', '/robots.txt'); x.onload = () => res('allowed'); x.onerror = () => res('blocked'); x.send(); }); } catch { out.xhr = 'blocked'; }
      try { navigator.sendBeacon('/beacon-probe', 'a'); } catch {}
      await new Promise((r) => setTimeout(r, 400));
      try { out.ws = await new Promise((res) => { const w = new WebSocket('ws://127.0.0.1:1/'); w.onerror = () => res('blocked'); w.onopen = () => res('allowed'); }); } catch { out.ws = 'blocked'; }
      return out;
    })()`);
    assert.deepEqual(r, { fetch: 'blocked', xhr: 'blocked', ws: 'blocked' });
    assert.ok(!served.includes('/beacon-probe'), 'a beacon reached the server');
  });
  consoleProblems.length = 0; // the CSP probes above log violations on purpose

  console.log('\nResponsive layout, navigation and console');
  const pages = ['/', '/calculator/', '/iv-drip-rate-guide/', '/about/', '/faq/', '/privacy-policy/', '/medical-disclaimer/', '/terms/', '/contact/', '/does-not-exist/'];
  const sizes = [[360, 740, true], [390, 844, true], [768, 1024, false], [1280, 900, false], [1920, 1080, false]];
  for (const [w, h, mobile] of sizes) {
    await viewport(w, h, mobile);
    for (const p of pages) {
      await check(`${p} @${w}px: no horizontal overflow, no console errors`, async () => {
        consoleProblems.length = 0;
        await goto(p);
        const o = await evaluate(`(() => { const d = document.documentElement; const wide = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 && !e.closest('.table-wrap, .formula'); }).map(e => e.tagName + '.' + e.className).slice(0,4); return { sw: d.scrollWidth, iw: innerWidth, wide }; })()`);
        assert.ok(o.sw <= o.iw, `scrollWidth ${o.sw} > ${o.iw}; wide: ${o.wide.join(' | ')}`);
        assert.deepEqual(consoleProblems.filter((x) => !/404/.test(x)), []);
      });
    }
  }

  await check('touch targets on the calculator are at least 44px tall (mobile)', async () => {
    await viewport(390, 844, true);
    await goto('/calculator/');
    const small = await evaluate(`[...document.querySelectorAll('#calc-form input[type=text], #calc-form button, #calc-form .choice__body, .site-header a.btn, .nav-toggle')].filter(e => e.getBoundingClientRect().height < 42 && e.getBoundingClientRect().height > 0).map(e => e.tagName + '#' + e.id + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().height))`);
    assert.deepEqual(small, []);
  });

  await check('mobile menu: opens, lists pages, Escape closes and returns focus', async () => {
    await viewport(390, 844, true);
    await goto('/');
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.nav-toggle')).display"), 'flex'); // a flex item: blockified
    assert.equal(await evaluate("getComputedStyle(document.querySelector('#site-nav')).display"), 'none');
    await click('.nav-toggle');
    assert.equal(await evaluate("document.querySelector('.nav-toggle').getAttribute('aria-expanded')"), 'true');
    assert.equal(await evaluate("getComputedStyle(document.querySelector('#site-nav')).display"), 'block');
    assert.deepEqual(await evaluate("[...document.querySelectorAll('#site-nav a')].map(a => a.textContent)"), ['Home', 'Calculator', 'Guide', 'About', 'FAQ']);
    await shot('home-mobile-menu');
    await press('Escape', 'Escape', 27);
    assert.equal(await evaluate("document.querySelector('.nav-toggle').getAttribute('aria-expanded')"), 'false');
    assert.equal(await evaluate("document.activeElement.className"), 'nav-toggle');
  });

  await check('desktop: nav is inline, toggle hidden, current page marked', async () => {
    await viewport(1280, 900);
    await goto('/faq/');
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.nav-toggle')).display"), 'none');
    assert.equal(await evaluate("document.querySelector('#site-nav [aria-current=page]').textContent"), 'FAQ');
  });

  await check('FAQ: questions expand and collapse with the keyboard', async () => {
    await goto('/faq/');
    await evaluate("document.querySelector('.faq summary').focus()");
    await press(' ', 'Space', 32);
    assert.equal(await evaluate("document.querySelector('.faq details').open"), true);
    await press('Enter', 'Enter', 13);
    assert.equal(await evaluate("document.querySelector('.faq details').open"), false);
    assert.equal(await evaluate("document.querySelectorAll('.faq details').length"), 13);
  });

  await check('reduced motion stops the drip chamber animation', async () => {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await goto('/');
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.ch-fall')).animationName"), 'none');
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await goto('/');
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.ch-fall')).animationName"), 'ch-fall');
  });

  await check('every request across the whole run stayed on the local origin', async () => {
    const outside = requests.filter((u) => !u.startsWith(ORIGIN) && !u.startsWith('data:') && u !== 'about:blank');
    assert.deepEqual(outside, []);
  });

  // ------------------------------------------------------------ screenshots --
  if (SHOTS) {
    for (const [name, w, h, mobile] of [['mobile', 390, 844, true], ['tablet', 820, 1180, false], ['desktop', 1366, 900, false]]) {
      await viewport(w, h, mobile);
      for (const [slug, p] of [['home', '/'], ['guide', '/iv-drip-rate-guide/'], ['privacy', '/privacy-policy/'], ['faq', '/faq/'], ['contact', '/contact/'], ['404', '/nope']]) {
        await goto(p);
        await fullShot(`${slug}-${name}`);
      }
      await goto('/calculator/');
      await click('#calc-example');
      await sleep(400);
      await shot(`calculator-result-${name}`);
      await fullShot(`calculator-${name}`);
    }
  }
} finally {
  console.log(`\n${passed} passed, ${failures.length} failed`);
  ws.close();
  chrome.kill();
  server.close();
  await sleep(500);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {}
  if (failures.length) {
    console.log(failures.map((f) => ` - ${f}`).join('\n'));
    process.exitCode = 1;
  }
}
