# IV Flow website

A static, dependency-free website for IV Flow: home page, a working IV drip rate calculator, a guide, About, FAQ, Privacy Policy, Medical Disclaimer, Terms, Contact and a 404 page.

- No backend, no database, no accounts, no analytics, no cookies, no third-party requests.
- The calculator runs in the browser. Every page carries a Content Security Policy with `connect-src 'none'`, so the page *cannot* send what you type anywhere.
- Fonts (Manrope, subset) and images are self-hosted.
- Plain HTML, CSS and ES-module JavaScript (about 13 KB of JS in total (4 KB gzipped), no libraries; the home page transfers roughly 65 KB).

## Project layout

```
website/
  site.config.json      <- the settings you edit (see below)
  build.mjs             <- builds src/ + assets/ into public/ (Node 18+, no dependencies)
  src/pages/*.html      <- page content; each starts with a <!--meta {...}--> block
  assets/               <- css/, js/ (calc.js, calculator.js, site.js), img/, fonts/
  public/               <- GENERATED. This is the folder to deploy.
  test/                 <- calculator unit tests, static site checks, real-browser test
  lib/mockups.mjs       <- phone mockups of the app screens + animated drip chamber (SVG)
  tools/make-assets.py  <- regenerates icons, favicons, social images and the font subset
```

Header, footer, metadata, structured data, sitemap, robots.txt, manifest and the headers file are all produced by `build.mjs`, so a change to the navigation or footer is made once.

## Before you publish: fill in `site.config.json`

| Key | What to set |
| --- | --- |
| `siteUrl` | The final address, e.g. `https://ivflow.example` (no trailing slash). Used for canonical URLs, the sitemap and social images. |
| `playStoreUrl` | The official Google Play URL once it exists. While empty, every download button honestly says "Google Play: coming soon". |
| `supportEmail` | The real support address. Shown on Contact, Privacy and Terms. There is no contact form, only a `mailto:` link. |
| `developerName` | Your name or company, once you decide to publish it. While empty, the legal pages use neutral wording. |
| `hostingProvider` | Name of the host (e.g. "Cloudflare Pages"), for the Privacy Policy. |
| `effectiveDate`, `lastUpdated` | Dates (`YYYY-MM-DD`) shown on the legal pages and in the sitemap. Update `lastUpdated` whenever the policy changes. |
| `appVersion` | Shown in the Privacy Policy and structured data. Keep in step with `pubspec.yaml`. |
| `screenshots` | Real app screenshots (see below). |

You can also pass these as environment variables for CI: `SITE_URL`, `PLAY_STORE_URL`, `SUPPORT_EMAIL`, `DEVELOPER_NAME`, `HOSTING_PROVIDER`.

`node build.mjs` prints a `TODO:` line for every value that is still a placeholder.

## Build, test, preview

```bash
cd website
node build.mjs                 # writes public/
node --test test/calc.test.mjs # formulas, validation, guide examples
node test/check-site.mjs       # links, anchors, assets, metadata, "no network / no storage" rules
node test/browser.test.mjs     # real Chrome/Edge: calculator, a11y, layout at 5 widths, network
npx serve public               # or: python -m http.server -d public 8080
```

`npm test` runs the first three plus the build. The browser test needs Chrome, Edge or Chromium (set `CHROME=/path/to/chrome` if it is not found); pass a folder to also save screenshots: `node test/browser.test.mjs ./shots`.

## Deploying

Upload the contents of `public/` to any static host, **served from the root of a domain** (links are root-absolute, such as `/calculator/`). Each route is a folder with an `index.html`, which gives clean URLs without `.html` on every host.

- **Cloudflare Pages / Netlify:** build command `node website/build.mjs` (or none, if you commit `public/`), publish directory `website/public`. The generated `_headers` file adds the security headers and caching.
- **GitHub Pages:** `.github/workflows/pages.yml` tests, builds and deploys `public/` on every push to `main`. In the repo go to Settings > Pages and set Source to **GitHub Actions**. The workflow sets `SITE_URL` to `https://<owner>.github.io/<repo>`, and `build.mjs` prefixes every link with the path part of `siteUrl` (e.g. `/ivflowweb`), so a project page works without a custom domain. With a custom domain, set `siteUrl` in `site.config.json` and the prefix disappears.
- **Vercel:** set the output directory to `website/public`; add `"cleanUrls": true` in `vercel.json` if you want `/calculator` to work without the trailing slash.
- **Apache / nginx:** serve the folder; `404.html` is the error page (`ErrorDocument 404 /404.html` / `error_page 404 /404.html;`). Copy the headers from `public/_headers` into the server config. Redirect HTTP to HTTPS.

After deploying, submit `https://your-domain/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

## Google Play button

Set `playStoreUrl` and rebuild: the header Download button, the hero button, the app section, the final call to action and the footer all switch to the real link at once. The button is a text button; if you prefer Google's official "Get it on Google Play" badge, download it from Google's brand guidelines page and replace the markup in `playButton()` in `build.mjs` (you may not alter the badge).

## Adding real screenshots

The repository has no app screenshots yet, so the hero and the "Inside IV Flow" section show phone mockups of the real screens (calculator, drip simulation with the animated drip chamber, digital timer, Infusion Manager). They are drawn in HTML/SVG by `lib/mockups.mjs` from the app's own layout and colours (`lib/ui/` in the Flutter project); the CSS source is `tools/app-mockup.src.css` and `python tools/build-mockup-css.py` writes it into `assets/css/site.css`. If you change the app's UI, update the mockups to match. To show real screenshots instead:

1. Take them on a device (portrait), export as WebP or PNG, and put them in `assets/img/screenshots/`.
2. List them in `site.config.json`:

```json
"screenshots": [
  { "file": "calculator.webp", "alt": "The IV Flow calculator showing 500 ml, 4 hours and 20 drops/ml", "caption": "Enter volume, duration and drop factor", "width": 540, "height": 1170 }
]
```

3. Rebuild. Images are lazy-loaded and have fixed dimensions to avoid layout shift.

## Things worth knowing

- **Interval between drops.** The calculator and the Android app both compute `60 ÷ unrounded drops/min`. For 500 ml, 4 h, 20 drops/ml that is 60 ÷ 41.67 = **1.44 s**, not 1.43 s (which is 60 ÷ the rounded 42). The tests pin this.
- **Input rules** match the app: volume up to 10000 ml with at most 2 decimals (`.` or `,`, and `1,000` is rejected), 0–168 h and 0–59 min, drop factor a whole number 1–100.
- **FAQ structured data is intentionally not used.** Google limits FAQ rich results to well-known government and health sites, so the markup would add nothing. Structured data present: `WebSite`, `WebPage`, `BreadcrumbList`, `SoftwareApplication` (home), `WebApplication` (calculator), `Article` (guide). There are no ratings, reviews, prices or addresses.
- **The Content Security Policy** is in a `<meta>` tag on every page (so it works on any host) and in `_headers`. It forbids inline styles and all network connections. If you add features, extend it deliberately.
- **Privacy Policy accuracy.** It describes what the code actually does: the release manifest requests only `VIBRATE`, `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM` and `RECEIVE_BOOT_COMPLETED`, has no `INTERNET` permission, and the app has no analytics, ads or crash-reporting packages. **Re-read it if the app adds a dependency, permission or network feature.**
- **Regulatory review.** The app's own README notes that software supporting infusion calculations may be regulated as a medical device depending on where it is offered and how it is described. The site mirrors the app's wording ("calculation aid and educational simulation", "not a medical device"). Have the wording and the calculations reviewed by a qualified clinician and, if needed, a regulatory adviser, before wide distribution.
- **Icons and images** are regenerated from `assets/icon/app_icon.png` with `python website/tools/make-assets.py` (needs Pillow, fonttools, brotli).
