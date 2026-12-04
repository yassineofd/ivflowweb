#!/usr/bin/env node
/**
 * Static checks on the built site (website/public). Run `node build.mjs` first.
 *   node test/check-site.mjs
 * Exits with 1 if anything is wrong.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const problems = [];
const fail = (page, msg) => problems.push(`${page}: ${msg}`);

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const pages = walk(PUBLIC).filter((f) => f.endsWith('.html'));
const rel = (f) => '/' + relative(PUBLIC, f).replaceAll('\\', '/');
const routeOf = (f) => rel(f).replace(/index\.html$/, '').replace(/\.html$/, '');

const cfg = JSON.parse(readFileSync(join(PUBLIC, '..', 'site.config.json'), 'utf8'));
const idsByRoute = new Map();
const docs = pages.map((file) => {
  const html = readFileSync(file, 'utf8');
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  idsByRoute.set(routeOf(file), new Set(ids));
  return { file, route: routeOf(file), html, ids };
});

const titles = new Map();
const descriptions = new Map();

function resolve(href, fromRoute) {
  const [path, hash] = href.split('#');
  let target = path === '' ? fromRoute : path;
  if (!target.startsWith('/')) target = new URL(target, `http://x${fromRoute}`).pathname;
  return { target, hash };
}
function targetExists(target) {
  if (target.endsWith('/')) return existsSync(join(PUBLIC, target, 'index.html'));
  return (
    existsSync(join(PUBLIC, target)) ||
    existsSync(join(PUBLIC, target, 'index.html')) ||
    existsSync(join(PUBLIC, `${target}.html`))
  );
}

for (const { route, html, ids } of docs) {
  const page = route || '/';
  const body = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<link rel="canonical"[^>]*>/, '');

  // ---- metadata
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1];
  const desc = /<meta name="description" content="([^"]*)"/.exec(html)?.[1];
  if (!title) fail(page, 'missing <title>');
  else {
    if (title.length > 65) fail(page, `title is ${title.length} chars: ${title}`);
    if (titles.has(title)) fail(page, `duplicate title with ${titles.get(title)}`);
    titles.set(title, page);
  }
  if (!desc) fail(page, 'missing meta description');
  else {
    if (desc.length < 70 || desc.length > 165) fail(page, `description is ${desc.length} chars`);
    if (descriptions.has(desc)) fail(page, `duplicate description with ${descriptions.get(desc)}`);
    descriptions.set(desc, page);
  }
  const noindex = /<meta name="robots" content="noindex">/.test(html);
  if (!noindex) {
    if (!/<link rel="canonical" href="https?:\/\/[^"]+">/.test(html)) fail(page, 'missing canonical');
    for (const p of ['og:title', 'og:description', 'og:url', 'og:image', 'og:type']) {
      if (!html.includes(`property="${p}"`)) fail(page, `missing ${p}`);
    }
    if (!html.includes('name="twitter:card"')) fail(page, 'missing twitter:card');
  }
  if (!/<html lang="en">/.test(html)) fail(page, 'missing html lang');
  if (!/name="viewport"/.test(html)) fail(page, 'missing viewport');
  if ((body.match(/<h1[\s>]/g) || []).length !== 1) fail(page, 'must have exactly one <h1>');
  if ((body.match(/<main[\s>]/g) || []).length !== 1) fail(page, 'must have exactly one <main>');

  // heading levels never skip downwards
  let last = 0;
  for (const m of body.matchAll(/<h([1-6])[\s>]/g)) {
    const level = Number(m[1]);
    if (last && level > last + 1) fail(page, `heading jumps from h${last} to h${level}`);
    last = level;
  }

  // ---- structured data
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(m[1]);
    } catch (e) {
      fail(page, `invalid JSON-LD: ${e.message}`);
    }
  }
  if (/FAQPage/.test(html)) fail(page, 'FAQPage markup present (not eligible for rich results, so not used)');
  if (/aggregateRating|"review"|ratingValue/.test(html)) fail(page, 'rating/review markup must not be invented');

  // ---- ids and ARIA references
  if (new Set(ids).size !== ids.length) {
    fail(page, `duplicate ids: ${ids.filter((x, i) => ids.indexOf(x) !== i).join(', ')}`);
  }
  for (const m of body.matchAll(/\s(?:for|aria-labelledby|aria-controls|aria-describedby)="([^"]+)"/g)) {
    for (const id of m[1].split(/\s+/)) if (!ids.includes(id)) fail(page, `references missing id "${id}"`);
  }

  // ---- links and assets
  const refs = [...body.matchAll(/\s(href|src)="([^"]*)"/g)].map((m) => ({ attr: m[1], value: m[2] }));
  for (const m of html.matchAll(/<link rel="preload" href="([^"]+)"/g)) refs.push({ attr: 'href', value: m[1] });
  for (const { attr, value } of refs) {
    if (value.startsWith('mailto:')) {
      if (!/^mailto:[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) fail(page, `bad mailto ${value}`);
      continue;
    }
    if (/^https?:\/\//.test(value)) {
      // Only the Google Play listing may point off-site, and only as a link (never a loaded resource).
      if (attr === 'src' || value !== cfg.playStoreUrl) fail(page, `external ${attr} ${value}`);
      continue;
    }
    if (value.startsWith('tel:') || value.startsWith('javascript:')) {
      fail(page, `disallowed link ${value}`);
      continue;
    }
    const { target, hash } = resolve(value, route);
    if (!targetExists(target)) fail(page, `broken ${attr} ${value}`);
    if (hash) {
      const tRoute = target.endsWith('/') || target === '' ? target : target;
      const ids2 = idsByRoute.get(tRoute) ?? idsByRoute.get(tRoute.replace(/\/?$/, '/'));
      if (!ids2 || !ids2.has(hash)) fail(page, `broken anchor ${value}`);
    }
    if (/\.html(#|$)/.test(value)) fail(page, `link with .html extension: ${value}`);
  }
  // ---- images
  for (const m of body.matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0];
    if (!/\salt="/.test(tag)) fail(page, `img without alt: ${tag.slice(0, 80)}`);
    if (!/\swidth="\d+"/.test(tag) || !/\sheight="\d+"/.test(tag)) fail(page, `img without width/height (layout shift): ${tag.slice(0, 80)}`);
  }
  // ---- things that must not exist
  if (/\sstyle="/.test(body)) fail(page, 'inline style attribute (blocked by the CSP)');
  if (/<iframe|<embed|<object/.test(body)) fail(page, 'embedded content');
  const forms = [...body.matchAll(/<form\b[^>]*>/g)].map((m) => m[0]);
  for (const f of forms) {
    if (!/id="calc-form"/.test(f)) fail(page, `unexpected form: ${f}`);
    if (/\saction=|\smethod=/.test(f)) fail(page, `calculator form must not have action/method: ${f}`);
  }
  if (/<form\b[^>]*id="calc-form"/.test(body) && !/connect-src 'none'/.test(html)) fail(page, 'CSP must forbid connections');
  if (/localStorage|sessionStorage|document\.cookie|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(html)) {
    fail(page, 'page uses storage or network APIs');
  }
  if (/google-analytics|googletagmanager|gtag\(|fbq\(|hotjar|plausible|matomo/i.test(html)) fail(page, 'analytics code found');
}

// ---- scripts: no network or storage anywhere in the site's own JavaScript
for (const f of walk(join(PUBLIC, 'assets/js'))) {
  const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  if (/\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|cookie)\b/.test(code)) {
    fail(rel(f), 'uses a network or storage API');
  }
  if (/https?:\/\//.test(code)) fail(rel(f), 'contains a URL');
}
const css = readFileSync(join(PUBLIC, 'assets/css/site.css'), 'utf8');
if (/url\(\s*["']?(https?:)?\/\//.test(css) || /@import/.test(css)) fail('site.css', 'loads an external resource');

// ---- sitemap, robots, 404
const routes = docs.filter((d) => !/noindex/.test(d.html)).map((d) => d.route);
const sitemap = readFileSync(join(PUBLIC, 'sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
for (const r of routes) if (!locs.includes(r)) fail('sitemap.xml', `missing ${r}`);
for (const l of locs) if (!routes.includes(l)) fail('sitemap.xml', `lists unknown or noindex page ${l}`);
const robots = readFileSync(join(PUBLIC, 'robots.txt'), 'utf8');
if (/Disallow:\s*\//.test(robots)) fail('robots.txt', 'blocks crawling');
if (!/Sitemap:/.test(robots)) fail('robots.txt', 'no Sitemap line');
if (!existsSync(join(PUBLIC, '404.html'))) fail('/', 'missing 404.html');
for (const f of ['favicon.ico', 'apple-touch-icon.png', 'site.webmanifest', 'assets/img/og-home.png']) {
  if (!existsSync(join(PUBLIC, f))) fail('/', `missing ${f}`);
}

// ---- the required routes
for (const r of ['/', '/calculator/', '/iv-drip-rate-guide/', '/about/', '/faq/', '/privacy-policy/', '/medical-disclaimer/', '/terms/', '/contact/']) {
  if (!routes.includes(r)) fail(r, 'required page missing');
}

if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n` + problems.map((p) => ` - ${p}`).join('\n'));
  process.exit(1);
}
console.log(`OK: ${docs.length} pages, ${titles.size} unique titles, all internal links, anchors and assets resolve.`);
