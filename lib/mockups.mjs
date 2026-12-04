/**
 * Phone mockups of the real IV Flow screens, drawn in HTML + inline SVG.
 *
 * Every size is in "dp" units: .app sets 1em = 1/360 of the phone width, so the
 * numbers below are the same ones used in the Flutter app (lib/ui/...), and the
 * mockup scales cleanly at any width. No inline styles (the CSP forbids them).
 * Mockups are decorative: they are aria-hidden and every one has a caption.
 */

const I = {
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5M12 8v4.5l3 1.8"/>',
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  calc: '<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M8.5 7h7"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01M8.5 15h.01M12 15h.01M15.5 15h.01M8.5 18.2h.01M12 18.2h.01"/>',
  drop: '<path d="M12 3s6.5 6.4 6.5 11A6.5 6.5 0 0 1 5.5 14C5.5 9.4 12 3 12 3z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cable: '<path d="M7 3v5a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V3M12 10v6M9 16h6v5H9z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>',
  alert: '<path d="M10.3 4 2.3 18a2 2 0 0 0 1.7 3h16a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.2M12 17.2h.01"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.3 2.4 2.4 4.6-4.9"/>',
  circle: '<circle cx="12" cy="12" r="9"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  play: '<path d="M7 4.5v15l12.5-7.5z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="1.5"/>',
  reset: '<path d="M20 12a8 8 0 1 1-2.4-5.7L20 8.5"/><path d="M20 4v4.5h-4.5"/>',
  vibrate: '<rect x="8" y="3.5" width="8" height="17" rx="2"/><path d="M4.5 8v8M2 10.5v3M19.5 8v8M22 10.5v3"/>',
  sound: '<path d="M11 5 6.5 9H3.5v6h3L11 19z"/><path d="M15 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bed: '<path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="1.6"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6.5 2.5 8 2.5 8h-17S6 15.5 6 9z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  eraser: '<path d="m7 21-4-4 11-11a2 2 0 0 1 3 0l3 3a2 2 0 0 1 0 3L11 21zM21 21H7"/>',
};
const ic = (name, cls = '') =>
  `<svg class="a-ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${I[name]}</svg>`;

/** The in-app logo (lib/ui/widgets/iv_logo.dart): navy tile, droplet, flow wave. */
export function logo(size = 44, cls = '') {
  const id = `lg${size}${cls ? 'x' : ''}`;
  return `<svg class="a-logo ${cls}" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="${id}t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16335a"/><stop offset="1" stop-color="#071426"/></linearGradient>
    <linearGradient id="${id}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6be6ff"/><stop offset=".5" stop-color="#13cbef"/><stop offset="1" stop-color="#00a6cc"/></linearGradient>
  </defs>
  <rect width="100" height="100" rx="28" fill="url(#${id}t)"/>
  <rect x="1" y="1" width="98" height="98" rx="27" fill="none" stroke="#13cbef" stroke-opacity=".35" stroke-width="2"/>
  <path d="M50 17C57 29 75 45 75 60C75 74 64 84 50 84C36 84 25 74 25 60C25 45 43 29 50 17Z" fill="url(#${id}d)"/>
  <path d="M30 62C38 52 44 54 50 61C56 68 62 70 70 60" fill="none" stroke="#071426" stroke-width="6" stroke-linecap="round"/>
</svg>`;
}

/**
 * The animated drip chamber (lib/ui/widgets/drip_chamber.dart), same 200 x 360
 * design space and the same phases as DropCycle at a 1.44 s interval
 * (500 ml in 4 h at 20 drops/ml): the drop grows, falls, lands and ripples.
 */
export function dripChamber(p) {
  const drop = (cls) => `<g class="${cls}"><path d="M100 85.5C101.4 88 108 90 108 96A8 8 0 0 1 92 96C92 90 98.6 88 100 85.5Z" fill="url(#${p}-dg)"/><circle cx="96.6" cy="94.8" r="1.6" fill="#fff" fill-opacity=".95"/></g>`;
  return `<svg class="chamber" viewBox="0 0 200 360" role="presentation" focusable="false">
  <defs>
    <radialGradient id="${p}-halo"><stop offset="0" stop-color="#13cbef" stop-opacity=".16"/><stop offset="1" stop-color="#13cbef" stop-opacity="0"/></radialGradient>
    <linearGradient id="${p}-glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#bfe9ff" stop-opacity=".14"/><stop offset=".5" stop-color="#bfe9ff" stop-opacity=".03"/><stop offset="1" stop-color="#bfe9ff" stop-opacity=".12"/></linearGradient>
    <linearGradient id="${p}-fluid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#13cbef" stop-opacity=".55"/><stop offset="1" stop-color="#00a6cc" stop-opacity=".78"/></linearGradient>
    <linearGradient id="${p}-collar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#23456b"/><stop offset=".32" stop-color="#6f8fb0"/><stop offset="1" stop-color="#23456b"/></linearGradient>
    <linearGradient id="${p}-streak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".26"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <radialGradient id="${p}-dg" cx=".32" cy=".35" r="1"><stop offset="0" stop-color="#e2fbff"/><stop offset=".45" stop-color="#13cbef"/><stop offset="1" stop-color="#00a6cc"/></radialGradient>
    <clipPath id="${p}-clip"><path d="M46 66a16 16 0 0 1 16-16h76a16 16 0 0 1 16 16v210a40 40 0 0 1-40 40H86a40 40 0 0 1-40-40z"/></clipPath>
  </defs>
  <ellipse cx="100" cy="190" rx="150" ry="150" fill="url(#${p}-halo)"/>
  <ellipse class="ch-shadow" cx="100" cy="330" rx="48" ry="6"/>
  <g class="ch-tube"><rect x="95" y="0" width="10" height="34"/><rect x="95" y="332" width="10" height="28"/></g>
  <g class="ch-collar" fill="url(#${p}-collar)"><rect x="84" y="24" width="32" height="14" rx="6"/><rect x="58" y="36" width="84" height="18" rx="6"/><rect x="76" y="312" width="48" height="14" rx="6"/><rect x="88" y="325" width="24" height="11" rx="6"/></g>
  <path d="M46 66a16 16 0 0 1 16-16h76a16 16 0 0 1 16 16v210a40 40 0 0 1-40 40H86a40 40 0 0 1-40-40z" fill="url(#${p}-glass)"/>
  <g clip-path="url(#${p}-clip)">
    <g class="ch-fluid"><path d="M46 238Q68 236.4 100 238T154 238V316H46Z" fill="url(#${p}-fluid)"/><path d="M46 238Q68 236.4 100 238T154 238" fill="none" stroke="#b8f3ff" stroke-opacity=".9" stroke-width="1.8"/></g>
    <circle class="ch-flash" cx="100" cy="238" r="26"/>
    <ellipse class="ch-ring ch-ring--a" cx="100" cy="238" rx="53" ry="9"/>
    <ellipse class="ch-ring ch-ring--b" cx="100" cy="238" rx="53" ry="9"/>
    <circle class="ch-splash s1" cx="100" cy="236" r="2.4"/><circle class="ch-splash s2" cx="100" cy="236" r="2.4"/>
    <circle class="ch-splash s3" cx="100" cy="236" r="2.4"/><circle class="ch-splash s4" cx="100" cy="236" r="2.4"/>
  </g>
  <path class="ch-nozzle" d="M89 54h22l-7.5 32h-7z"/>
  ${drop('ch-hang')}
  ${drop('ch-fall')}
  <rect x="54" y="66" width="9" height="226" rx="4.5" fill="url(#${p}-streak)"/>
  <rect x="67" y="82" width="3" height="158" rx="1.5" fill="url(#${p}-streak)" opacity=".55"/>
  <rect x="141" y="72" width="4" height="214" rx="2" fill="url(#${p}-streak)" opacity=".7"/>
  <path class="ch-edge" d="M46 66a16 16 0 0 1 16-16h76a16 16 0 0 1 16 16v210a40 40 0 0 1-40 40H86a40 40 0 0 1-40-40z"/>
</svg>`;
}

// ---------------------------------------------------------------- pieces --
const pill = (label, tone) => `<span class="a-pill a-pill--${tone}"><i></i>${label}</span>`;
const label = (icon, text) => `<div class="a-label">${icon ? ic(icon) : ''}<span>${text}</span></div>`;
const field = (value, unit, hint = false) =>
  `<div class="a-field"><b${hint ? ' class="is-hint"' : ''}>${value}</b><span>${unit}</span></div>`;
const chip = (icon, text, on = true) => `<span class="a-chip${on ? ' is-on' : ''}">${ic(icon)}${text} ${on ? 'on' : 'off'}</span>`;
const notice = (text, warn = false) =>
  `<div class="a-notice${warn ? ' a-notice--warn' : ''}">${ic(warn ? 'alert' : 'info')}<p>${text}</p></div>`;
const tile = (n, title, sel, detail = '') =>
  `<div class="a-tile${sel ? ' is-sel' : ''}"><div class="a-tile__n"><b>${n}</b><small>drops/ml</small></div><div class="a-tile__t"><b>${title}</b>${detail ? `<small>${detail}</small>` : ''}</div>${ic(sel ? 'check' : 'circle', 'a-tile__i')}</div>`;
const appbar = (title, right = '') =>
  `<div class="a-bar">${ic('back')}<b>${title}</b>${right}</div>`;
const btn = (icon, text, kind = 'fill') => `<div class="a-btn a-btn--${kind}">${ic(icon)}<span>${text}</span></div>`;

function screen(cls, body, bottom = '') {
  return `<div class="app ${cls}"><div class="a-statusbar"><span>9:41</span><i></i></div><div class="a-body">${body}</div>${bottom ? `<div class="a-bottom">${bottom}</div>` : ''}</div>`;
}

// --------------------------------------------------------------- screens --
export const SCREENS = {
  calculator() {
    return screen(
      'is-calc',
      `<div class="a-head">${logo(44)}<div class="a-head__t"><b>IV Flow</b><small>Drip rate calculator</small></div>${ic('timer', 'a-head__i')}${ic('history', 'a-head__i')}${ic('settings', 'a-head__i')}</div>
      <div class="a-sec">${label('calc', 'Drip rate calculator')}</div>
      <div class="a-card">${label('drop', 'Volume')}${field('500', 'ml')}
        <div class="a-presets"><span>100</span><span>250</span><span class="is-sel">500</span><span>1000</span></div></div>
      <div class="a-card">${label('clock', 'Duration')}<div class="a-two">${field('4', 'h')}${field('00', 'min', true)}</div></div>
      <div class="a-card">${label('cable', 'Drop factor (tubing)')}
        ${notice('Use the value printed on the tubing package. It belongs to the administration set, not to the fluid.')}
        <div class="a-tiles">${tile(10, 'Macrodrip IV tubing', false)}${tile(15, 'Macrodrip IV tubing', false)}${tile(20, 'Macrodrip IV tubing', true, 'e.g. tubing compatible with normal saline, glucose and Ringer lactate infusions.')}${tile(60, 'Microdrip IV tubing', false)}</div></div>`,
      `<p class="a-sel">Selected tubing: 20 drops/ml</p>${btn('calc', 'CALCULATE FLOW RATE')}`,
    );
  },

  simulation(p) {
    return screen(
      'is-sim',
      `${appbar('Drip simulation')}
      <div class="a-center">${pill('RUNNING', 'acc')}</div>
      <div class="a-chamber">${dripChamber(p)}</div>
      <div class="a-card a-read"><div><b class="is-acc">42</b><small>drops/min</small></div><div><b>1.44 s</b><small>between drops</small></div><div><b>20</b><small>tubing drops/ml</small></div></div>
      <p class="a-count"><b>Simulated drops: 17</b><small>On-screen count only. Not a measure of infused volume.</small></p>
      <div class="a-chips a-chips--c">${chip('vibrate', 'Vibration')}${chip('sound', 'Sound', false)}</div>`,
      `<div class="a-row">${btn('pause', 'PAUSE')}</div><div class="a-row a-row--2">${btn('stop', 'STOP', 'out')}${btn('reset', 'RESET', 'out')}</div>${notice('Simulation only. It does not measure or control a real infusion.', true)}`,
    );
  },

  timer() {
    // 270 dp dial, ring radius 126, stroke 9; 42 s of a 60 s ring is lit.
    const r = 126;
    const c = (2 * Math.PI * r).toFixed(1);
    const lit = (2 * Math.PI * r * 0.7).toFixed(1);
    return screen(
      'is-timer',
      `${appbar('Digital timer', ic('settings', 'a-bar__i'))}
      <div class="a-seg"><span class="is-sel">Stopwatch</span><span>Countdown</span></div>
      <div class="a-center">${pill('RUNNING', 'acc')}</div>
      <div class="a-dial"><svg viewBox="0 0 270 270" aria-hidden="true" focusable="false"><circle cx="135" cy="135" r="${r}" class="d-fill"/><circle cx="135" cy="135" r="${r}" class="d-track"/><circle cx="135" cy="135" r="${r}" class="d-lit" stroke-dasharray="${lit} ${c}" transform="rotate(-90 135 135)"/></svg><div><b>03:42</b><span>.18</span></div></div>
      <div class="a-chips a-chips--c">${chip('vibrate', 'Vibration', false)}${chip('sound', 'Sound', false)}${chip('timer', 'Milliseconds')}</div>
      <div class="a-laps"><div class="a-lap a-lap--h"><span>LAP</span><span>LAP TIME</span><span>TOTAL</span></div><div class="a-lap"><span>2</span><span>01:21</span><b>03:42</b></div><div class="a-lap"><span>1</span><span>02:21</span><b>02:21</b></div></div>`,
      `<div class="a-row a-row--2">${btn('pause', 'PAUSE')}${btn('timer', 'LAP', 'out')}</div>`,
    );
  },

  manager() {
    const card = (name, time, cap, pillHtml, pct, tone, rate, warn = '') =>
      `<div class="a-card a-inf${tone === 'bad' ? ' a-card--hi is-bad' : ''}"><div class="a-inf__top"><b>${name}</b>${pillHtml}</div><div class="a-inf__time"><span class="${tone === 'bad' ? 'is-bad' : ''}">${time}</span><small>${cap}</small></div><div class="a-bar8"><i class="p${pct} t-${tone}"></i></div><div class="a-inf__rate"><small>${rate}</small>${ic('chevron', 'a-inf__c')}</div>${warn ? `<p class="a-warn">${warn}</p>` : ''}</div>`;
    return screen(
      'is-mgr',
      `${appbar('Infusion Manager')}
      <p class="a-count2">3 active planned infusions</p>
      ${btn('plus', 'ADD NEW INFUSION')}
      ${card('Bed 4', '01:12:30', 'left · ends 15:40', pill('ACTIVE', 'acc'), 70, 'acc', '500 ml  ·  125 ml/h  ·  42 drops/min')}
      ${card('Bed 7', '00:03:00', 'left · ends 14:31', pill('ACTIVE', 'acc'), 95, 'acc', '1000 ml  ·  250 ml/h  ·  83 drops/min')}
      ${card('Bed 2', '00:00:00', 'planned end was 14:25', pill('PLANNED DURATION ELAPSED', 'bad'), 100, 'bad', '250 ml  ·  125 ml/h  ·  42 drops/min', 'Check the infusion and update its status.')}`,
    );
  },
};

const FRAMES = {
  calculator: { caption: 'Calculator', text: 'Volume, duration and the drop factor printed on the tubing.' },
  simulation: { caption: 'Drip simulation', text: 'An animated drip chamber that drops at the calculated interval.' },
  timer: { caption: 'Digital timer', text: 'Stopwatch with laps, and a countdown that alerts in the background.' },
  manager: { caption: 'Infusion Manager', text: 'Several planned infusions at once, with reminders before each planned end.' },
};

/** A phone around one screen. `id` keeps SVG ids unique when a screen appears twice. */
export function phone(name, id = name) {
  return `<div class="phone" aria-hidden="true"><div class="phone__screen">${SCREENS[name](id)}</div></div>`;
}

/** The "Inside IV Flow" section: four phones with captions. */
export function showcaseHtml() {
  const order = ['calculator', 'simulation', 'timer', 'manager'];
  return `<div class="showcase">${order
    .map(
      (n) =>
        `<figure class="showcase__item">${phone(n, `s-${n}`)}<figcaption><b>${FRAMES[n].caption}</b><span>${FRAMES[n].text}</span></figcaption></figure>`,
    )
    .join('')}</div>`;
}
