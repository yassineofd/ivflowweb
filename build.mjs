#!/usr/bin/env node
/**
 * IV Flow website builder. No dependencies: `node website/build.mjs`.
 *
 * Reads    site.config.json, src/pages/*.html, assets/
 * Writes   public/  (the folder to deploy; every route is a folder with an index.html)
 *
 * Settings can also come from the environment, which is handy in CI:
 *   SITE_URL, PLAY_STORE_URL, SUPPORT_EMAIL, DEVELOPER_NAME, HOSTING_PROVIDER
 */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { logo, phone, showcaseHtml } from './lib/mockups.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, 'public');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

// ------------------------------------------------------------- settings --
const cfg = JSON.parse(read('site.config.json'));
const env = process.env;
if (env.SITE_URL) cfg.siteUrl = env.SITE_URL;
if (env.PLAY_STORE_URL) cfg.playStoreUrl = env.PLAY_STORE_URL;
if (env.SUPPORT_EMAIL) cfg.supportEmail = env.SUPPORT_EMAIL;
if (env.DEVELOPER_NAME) cfg.developerName = env.DEVELOPER_NAME;
if (env.HOSTING_PROVIDER) cfg.hostingProvider = env.HOSTING_PROVIDER;
cfg.siteUrl = cfg.siteUrl.replace(/\/+$/, '');
// A site served from a sub-path (e.g. https://user.github.io/repo) needs every
// root-absolute link prefixed with that path. It is derived from siteUrl.
const BASE = new URL(cfg.siteUrl).pathname.replace(/\/+$/, '');
const withBase = (path) => BASE + path;

const SITE = cfg.siteName;
const hasPlay = Boolean(cfg.playStoreUrl);
const downloadHref = hasPlay ? cfg.playStoreUrl : '/#download'; // rebased with the page links below
const developer = cfg.developerName || 'the developer of IV Flow';

const warnings = [];
if (cfg.siteUrl.includes('example.com')) warnings.push('siteUrl is a placeholder: canonical URLs, sitemap and social images point to it.');
if (cfg.supportEmail.includes('example.com')) warnings.push('supportEmail is a placeholder: contact, privacy and terms pages show it.');
if (!hasPlay) warnings.push('playStoreUrl is empty: download buttons show "coming soon".');
if (!cfg.developerName) warnings.push('developerName is empty: legal pages use a neutral description.');
if (!cfg.hostingProvider) warnings.push('hostingProvider is empty: the privacy policy describes the host generically.');

// ----------------------------------------------------------- utilities --
const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const longDate = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

const ICONS = {
  calc: '<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M8.5 7h7"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01M8.5 15h.01M12 15h.01M15.5 15h.01M8.5 18.2h.01M12 18.2h.01"/>',
  drop: '<path d="M12 3s6.5 6.4 6.5 11A6.5 6.5 0 0 1 5.5 14C5.5 9.4 12 3 12 3z"/>',
  factor: '<circle cx="7" cy="8" r="2.2"/><circle cx="16.5" cy="7" r="3.4"/><circle cx="10" cy="17" r="4"/>',
  vibrate: '<rect x="8" y="3.5" width="8" height="17" rx="2"/><path d="M4.5 8v8M2 10.5v3M19.5 8v8M22 10.5v3"/>',
  sound: '<path d="M11 5 6.5 9H3.5v6h3L11 19z"/><path d="M15 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6.5 2.5 8 2.5 8h-17S6 15.5 6 9z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5M12 8v4.5l3 1.8"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  alert: '<path d="M10.3 4 2.3 18a2 2 0 0 0 1.7 3h16a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.2M12 17.2h.01"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  play: '<path d="M7 4.5v15l12.5-7.5z"/>',
  theme: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
};
const icon = (name, cls = '') =>
  `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

// ----------------------------------------------------------- navigation --
const NAV = [
  ['/', 'Home', 'home'],
  ['/calculator/', 'Calculator', 'calculator'],
  ['/iv-drip-rate-guide/', 'Guide', 'guide'],
  ['/about/', 'About', 'about'],
  ['/faq/', 'FAQ', 'faq'],
];
const FOOTER = {
  Tools: [
    ['/calculator/', 'IV drip rate calculator'],
    ['/iv-drip-rate-guide/', 'IV drip rate guide'],
  ],
  IV_Flow: [
    ['/about/', 'About IV Flow'],
    ['/faq/', 'FAQ'],
    ['/contact/', 'Contact'],
  ],
  Legal: [
    ['/privacy-policy/', 'Privacy Policy'],
    ['/medical-disclaimer/', 'Medical Disclaimer'],
    ['/terms/', 'Terms of Use'],
  ],
};

// ----------------------------------------------------------- components --
function playButton({ variant = 'primary', small = false } = {}) {
  const size = small ? ' btn--small' : '';
  if (hasPlay) {
    return `<a class="btn btn--${variant}${size}" href="${esc(cfg.playStoreUrl)}" rel="noopener">${icon('play')} Get it on Google Play</a>`;
  }
  return `<span class="btn btn--pending${size}">${icon('play')} Google Play: coming soon</span>`;
}

function pendingNote() {
  return hasPlay
    ? ''
    : '<p class="pending-note">IV Flow is an Android app. The Google Play link will appear here once the listing is live. The online calculator works in the meantime.</p>';
}

function calculator() {
  const choice = (value, label, text) => `
        <div class="choice">
          <label class="choice__pick">
            <input type="radio" name="drop" id="calc-drop-${value}" value="${value}">
            <span class="choice__body"><strong>${value} <span>drops/ml</span></strong><small>${label} ${text}</small></span>
          </label>
        </div>`;
  return `
<div class="calc-layout">
  <section class="card" aria-labelledby="calc-heading">
    <h2 id="calc-heading" class="visually-hidden">Enter the infusion details</h2>
    <form id="calc-form" novalidate autocomplete="off">
      <div class="field" data-field="volume">
        <label for="calc-volume">Total volume</label>
        <div class="input-wrap">
          <input id="calc-volume" name="volume" type="text" inputmode="decimal" enterkeyhint="next" placeholder="500" aria-describedby="calc-volume-hint calc-volume-error">
          <span class="unit" aria-hidden="true">ml</span>
        </div>
        <p class="hint" id="calc-volume-hint">Up to 10000 ml, with at most 2 decimals.</p>
        <p class="field-error" id="calc-volume-error" hidden></p>
      </div>

      <fieldset class="field" data-field="duration">
        <legend>Infusion duration</legend>
        <div class="input-row">
          <div class="input-wrap">
            <label for="calc-hours">Hours</label>
            <input id="calc-hours" name="hours" type="text" inputmode="numeric" enterkeyhint="next" placeholder="4" aria-describedby="calc-duration-hint calc-duration-error">
            <span class="unit" aria-hidden="true">h</span>
          </div>
          <div class="input-wrap">
            <label for="calc-minutes">Minutes</label>
            <input id="calc-minutes" name="minutes" type="text" inputmode="numeric" enterkeyhint="done" placeholder="0" aria-describedby="calc-duration-hint calc-duration-error">
            <span class="unit" aria-hidden="true">min</span>
          </div>
        </div>
        <p class="hint" id="calc-duration-hint">Up to 168 hours. Minutes from 0 to 59. A blank field counts as 0.</p>
        <p class="field-error" id="calc-duration-error" hidden></p>
      </fieldset>

      <fieldset class="field" data-field="drop">
        <legend>Tubing drop factor</legend>
        <div class="choices">
          ${choice(10, 'Macrodrip.', 'Large drops: 10 make 1 ml.')}
          ${choice(15, 'Macrodrip.', '15 drops make 1 ml.')}
          ${choice(20, 'Macrodrip.', '20 drops make 1 ml.')}
          ${choice(60, 'Microdrip.', 'Very small drops: 60 make 1 ml.')}
          <div class="choice choice--custom">
            <label class="choice__pick">
              <input type="radio" name="drop" id="calc-drop-custom" value="custom">
              <span class="choice__body"><strong>Custom</strong><small>Use the number printed on your set, from 1 to 100.</small></span>
            </label>
            <div class="choice__extra">
              <div class="input-wrap">
                <label class="visually-hidden" for="calc-drop-custom-value">Custom drop factor, in drops per ml</label>
                <input id="calc-drop-custom-value" name="custom" type="text" inputmode="numeric" placeholder="e.g. 12" aria-describedby="calc-drop-error">
                <span class="unit" aria-hidden="true">drops/ml</span>
              </div>
            </div>
          </div>
        </div>
        <p class="hint">The drop factor belongs to the administration set, not to the fluid. Always use the value printed on the tubing package in use.</p>
        <p class="field-error" id="calc-drop-error" hidden></p>
      </fieldset>

      <div class="form-actions">
        <button class="btn btn--primary" type="submit">Calculate</button>
        <button class="btn btn--secondary" type="reset">Reset</button>
      </div>
      <p class="example-link"><button class="btn btn--ghost" type="button" id="calc-example">Try an example: 500 ml over 4 h at 20 drops/ml</button></p>
    </form>
    <noscript><p class="notice notice--warn">The calculator needs JavaScript, which is turned off in this browser. The formulas are on the <a href="/iv-drip-rate-guide/">guide page</a>, so you can work a rate out by hand.</p></noscript>
  </section>

  <section class="card results" aria-label="Results">
    <div id="calc-results" aria-live="polite">
      <div class="results__empty">
        <strong>Your results will appear here</strong>
        <p>Enter the volume, the duration and the tubing drop factor, then press Calculate.</p>
        <p>Everything is calculated in this page. Nothing you type is sent, saved or shared.</p>
      </div>
    </div>
  </section>
</div>`;
}

function showcase() {
  const shots = (cfg.screenshots || []).filter((s) => existsSync(join(ROOT, 'assets/img/screenshots', s.file)));
  if (shots.length) {
    return `<div class="screens">${shots
      .map(
        (s) => `
  <figure>
    <img src="/assets/img/screenshots/${esc(s.file)}" alt="${esc(s.alt)}" width="${s.width}" height="${s.height}" loading="lazy" decoding="async">
    <figcaption>${esc(s.caption)}</figcaption>
  </figure>`,
      )
      .join('')}</div>`;
  }
  return showcaseHtml();
}

function breadcrumb(meta) {
  if (meta.route === '/') return '';
  return `<nav class="breadcrumb" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">${esc(meta.crumb || meta.h1 || meta.title)}</li></ol></nav>`;
}

const COMPONENTS = {
  calculator,
  showcase,
  heroPhone: () => phone('simulation', 'hero'),
  playButton: () => playButton(),
  playButtonSecondary: () => playButton({ variant: 'secondary' }),
  pendingNote,
  breadcrumb: (meta) => breadcrumb(meta),
};
const ICON_TOKEN = /^icon:(\w+)$/;

const TOKENS = {
  siteUrl: cfg.siteUrl,
  email: cfg.supportEmail,
  developer,
  developerName: cfg.developerName || SITE,
  hostingProvider: cfg.hostingProvider || 'the web hosting provider that serves this site',
  effectiveDate: longDate(cfg.effectiveDate),
  lastUpdated: longDate(cfg.lastUpdated),
  appVersion: cfg.appVersion,
  downloadHref,
  year: String(new Date().getUTCFullYear()),
};

function fill(html, meta) {
  return html.replace(/\{\{\s*([\w:.-]+)\s*\}\}/g, (_, key) => {
    if (key in TOKENS) return TOKENS[key];
    if (key in COMPONENTS) return COMPONENTS[key](meta);
    const m = ICON_TOKEN.exec(key);
    if (m && ICONS[m[1]]) return icon(m[1]);
    throw new Error(`Unknown token {{${key}}} in ${meta.src}`);
  });
}

// --------------------------------------------------------------- layout --
const THEME_COLOR = '#071426';
const JS_CLASS_SCRIPT = "document.documentElement.classList.add('js')";
const JS_CLASS_HASH = `sha256-${createHash('sha256').update(JS_CLASS_SCRIPT).digest('base64')}`;

// connect-src 'none' makes the promise in the privacy policy enforceable: this
// page cannot send a request anywhere, whatever a script tries to do.
const CSP_META = [
  "default-src 'self'",
  `script-src 'self' '${JS_CLASS_HASH}'`,
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

function schemaGraph(meta) {
  const url = cfg.siteUrl + meta.route;
  const image = `${cfg.siteUrl}/assets/img/${meta.og || 'og-home.png'}`;
  const graph = [
    {
      '@type': 'WebSite',
      '@id': `${cfg.siteUrl}/#website`,
      url: `${cfg.siteUrl}/`,
      name: SITE,
      inLanguage: 'en',
    },
  ];
  const page = {
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: meta.title,
    description: meta.description,
    isPartOf: { '@id': `${cfg.siteUrl}/#website` },
    inLanguage: 'en',
    dateModified: meta.modified || cfg.lastUpdated,
  };
  graph.push(page);

  for (const kind of meta.schema || []) {
    if (kind === 'software') {
      graph.push({
        '@type': 'SoftwareApplication',
        '@id': `${cfg.siteUrl}/#app`,
        name: SITE,
        description:
          'An IV drip rate calculator with a visual drip simulation, a digital timer and planned-infusion reminders. A calculation aid and educational simulation.',
        applicationCategory: 'HealthApplication',
        operatingSystem: 'Android',
        image: `${cfg.siteUrl}/assets/img/icon-512.png`,
        softwareVersion: cfg.appVersion,
        url: `${cfg.siteUrl}/`,
        ...(hasPlay ? { downloadUrl: cfg.playStoreUrl, installUrl: cfg.playStoreUrl } : {}),
      });
    }
    if (kind === 'webapp') {
      graph.push({
        '@type': 'WebApplication',
        '@id': `${url}#app`,
        name: 'IV Drip Rate Calculator',
        description:
          'Calculates flow rate in ml/hour, drip rate in drops per minute and the interval between drops, in the browser.',
        url,
        applicationCategory: 'HealthApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        isAccessibleForFree: true,
      });
    }
    if (kind === 'article') {
      graph.push({
        '@type': 'Article',
        '@id': `${url}#article`,
        headline: meta.h1 || meta.title,
        description: meta.description,
        image,
        inLanguage: 'en',
        datePublished: meta.published || cfg.lastUpdated,
        dateModified: meta.modified || cfg.lastUpdated,
        mainEntityOfPage: { '@id': `${url}#webpage` },
        author: { '@type': 'Organization', name: SITE },
        publisher: { '@type': 'Organization', name: SITE },
      });
    }
  }

  if (meta.route !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${cfg.siteUrl}/` },
        { '@type': 'ListItem', position: 2, name: meta.crumb || meta.h1 || meta.title, item: url },
      ],
    });
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
}

function renderPage(meta, body) {
  const url = cfg.siteUrl + meta.route;
  const image = `${cfg.siteUrl}/assets/img/${meta.og || 'og-home.png'}`;
  const title = esc(meta.title);
  const description = esc(meta.description);
  const robots = meta.noindex ? '<meta name="robots" content="noindex">\n' : '';
  const canonical = meta.noindex ? '' : `<link rel="canonical" href="${esc(url)}">\n`;
  const nav = NAV.map(
    ([href, label, key]) =>
      `<li><a href="${href}"${meta.nav === key ? ' aria-current="page"' : ''}>${label}</a></li>`,
  ).join('');
  const footerCols = Object.entries(FOOTER)
    .map(
      ([heading, links]) =>
        `<div><h2>${heading.replace('_', ' ')}</h2><ul>${links.map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join('')}</ul></div>`,
    )
    .join('');
  const calcScript = meta.calculator
    ? '\n<script type="module" src="/assets/js/calculator.js"></script>'
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
${robots}${canonical}<meta http-equiv="Content-Security-Policy" content="${esc(CSP_META)}">
<meta name="theme-color" content="${THEME_COLOR}">
<meta name="color-scheme" content="dark">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/img/favicon-32.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta property="og:site_name" content="${esc(SITE)}">
<meta property="og:type" content="${meta.schema?.includes('article') ? 'article' : 'website'}">
<meta property="og:title" content="${esc(meta.ogTitle || meta.title)}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(meta.ogAlt || 'IV Flow app icon beside the headline: Calculate IV drip rates with confidence')}">
<meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(meta.ogTitle || meta.title)}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${esc(image)}">
<link rel="preload" href="/assets/fonts/manrope-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/css/site.css">
<script>${JS_CLASS_SCRIPT}</script>
${meta.noindex ? '' : `<script type="application/ld+json">${schemaGraph(meta)}</script>
`}
</head>
<body>
<a class="skip-link" href="#main">Skip to main content</a>
<header class="site-header">
  <div class="wrap site-header__bar">
    <a class="brand" href="/" aria-label="${esc(SITE)}, home">${logo(38)}<span class="brand__text"><b>IV</b> Flow</span></a>
    <nav class="site-nav" id="site-nav" aria-label="Main"><ul>${nav}</ul></nav>
    <a class="btn btn--primary btn--small" href="${esc(downloadHref)}"${hasPlay ? ' rel="noopener"' : ''}>Download</a>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Open menu">${icon('menu', 'icon--open')}${icon('close', 'icon--close')}</button>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div class="footer-brand">
        <a class="brand" href="/">${logo(38, 'is-foot')}<span class="brand__text"><b>IV</b> Flow</span></a>
        <p>An IV drip rate calculator and visual drip simulation for Android.</p>
        ${playButton({ variant: 'secondary', small: true })}
      </div>
      ${footerCols}
    </div>
    <div class="footer-bottom">
      <p><strong>IV Flow is a calculation aid and educational simulation.</strong> It does not measure, monitor or control a real infusion and cannot replace an infusion pump or a clinical assessment. Verify the tubing drop factor and have every result checked by a qualified healthcare professional. <a href="/medical-disclaimer/">Medical disclaimer</a></p>
      <p>&copy; ${TOKENS.year} ${esc(cfg.developerName || SITE)}. All rights reserved.</p>
    </div>
  </div>
</footer>
<script src="/assets/js/site.js" defer></script>${calcScript}
</body>
</html>
`;
}

// ---------------------------------------------------------------- build --
function parsePage(file) {
  const raw = read(`src/pages/${file}`);
  const m = /^<!--meta\s*([\s\S]*?)-->\s*/.exec(raw);
  if (!m) throw new Error(`${file}: missing <!--meta {...}--> header`);
  const meta = { ...JSON.parse(m[1]), src: file };
  return { meta, body: raw.slice(m[0].length) };
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(join(ROOT, 'assets'), join(OUT, 'assets'), { recursive: true });
cpSync(join(ROOT, 'assets/favicon.ico'), join(OUT, 'favicon.ico'));
cpSync(join(ROOT, 'assets/img/apple-touch-icon.png'), join(OUT, 'apple-touch-icon.png'));
rmSync(join(OUT, 'assets/favicon.ico'));

const pages = readdirSync(join(ROOT, 'src/pages'))
  .filter((f) => f.endsWith('.html'))
  .map(parsePage);

const seen = new Set();
const sitemap = [];
for (const { meta, body } of pages) {
  if (seen.has(meta.route)) throw new Error(`Duplicate route ${meta.route}`);
  seen.add(meta.route);
  const html = renderPage(meta, fill(body, meta));
  const target = meta.route === '/404' ? join(OUT, '404.html') : join(OUT, meta.route, 'index.html');
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, html);
  if (!meta.noindex) sitemap.push(meta);
}

// Prefix root-absolute links in the generated html, css and js when the site is served from a sub-path.
if (BASE) {
  const rebase = (text) =>
    text
      .replace(/(\s(?:href|src|action)=")\/(?!\/)/g, `$1${BASE}/`)
      .replace(/url\((["']?)\/(?!\/)/g, `url($1${BASE}/`);
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const f = join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (/\.(html|css|js)$/.test(e.name)) writeFileSync(f, rebase(readFileSync(f, 'utf8')));
    }
  };
  walk(OUT);
}

const urlset = sitemap
  .sort((a, b) => (b.priority ?? 0.5) - (a.priority ?? 0.5))
  .map(
    (m) => `  <url>
    <loc>${esc(cfg.siteUrl + m.route)}</loc>
    <lastmod>${m.modified || cfg.lastUpdated}</lastmod>
    <priority>${(m.priority ?? 0.5).toFixed(1)}</priority>
  </url>`,
  )
  .join('\n');
writeFileSync(
  join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlset}\n</urlset>\n`,
);
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${cfg.siteUrl}/sitemap.xml\n`);
writeFileSync(
  join(OUT, 'site.webmanifest'),
  JSON.stringify(
    {
      name: SITE,
      short_name: SITE,
      description: 'IV drip rate calculator and visual drip simulation.',
      start_url: withBase('/calculator/'),
      display: 'browser',
      background_color: THEME_COLOR,
      theme_color: THEME_COLOR,
      icons: [
        { src: withBase('/assets/img/icon-192.png'), sizes: '192x192', type: 'image/png' },
        { src: withBase('/assets/img/icon-512.png'), sizes: '512x512', type: 'image/png' },
      ],
    },
    null,
    2,
  ) + '\n',
);

// Security and caching headers for Netlify and Cloudflare Pages. (Other hosts: see README.)
const CSP_HEADER = `${CSP_META}; frame-ancestors 'none'`;
writeFileSync(
  join(OUT, '_headers'),
  `/*
  Content-Security-Policy: ${CSP_HEADER}
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cache-Control: public, max-age=0, must-revalidate

/assets/*
  Cache-Control: public, max-age=86400

/assets/fonts/*
  Cache-Control: public, max-age=31536000, immutable
`,
);

console.log(`Built ${pages.length} pages into ${OUT}`);
for (const w of warnings) console.log(`  TODO: ${w}`);
