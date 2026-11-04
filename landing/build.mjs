// Builds the landing page from landing/src: inlines the Caslon Antique face,
// the app's Chi-Rho and tab icons, and the artwork, and writes
//   landing/dist/page.html   the page body (for the Claude artifact preview)
//   landing/dist/index.html  a complete page to host on any static site
//
//   node landing/build.mjs
//   WAITLIST_ENDPOINT=https://… node landing/build.mjs   (see landing/README.md)
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

// The app's own drawings: the Chi-Rho and the four tab icons.
const icons = readFileSync(join(root, 'src/components/icons.tsx'), 'utf8');
const path = (name) => {
  const d = new RegExp(`const ${name} =\\s*'([^']+)'`).exec(icons)?.[1];
  if (!d) throw new Error(`${name} not found in src/components/icons.tsx`);
  return d;
};

// Where sign-ups go. Field names map the form's fields to what the service expects.
const waitlist = {
  endpoint: process.env.WAITLIST_ENDPOINT ?? '',
  mode: process.env.WAITLIST_MODE ?? 'cors',
  fields: JSON.parse(
    process.env.WAITLIST_FIELDS ?? '{"name":"name","email":"email","device":"device","reading":"reading"}',
  ),
};

const page = readFileSync(join(here, 'src/page.html'), 'utf8')
  .replaceAll('{{CHI_RHO}}', path('CHI_RHO'))
  .replace('{{HOME}}', path('HOME'))
  .replace('{{TODAY}}', path('TODAY'))
  .replace('{{LIBRARY}}', path('LIBRARY'))
  .replace('{{SETTINGS}}', path('SETTINGS'))
  .replace('{{BOOK_FONT}}', readFileSync(join(root, 'assets/fonts/BookCaslon.ttf')).toString('base64'))
  .replace('{{HERO_IMAGE}}', readFileSync(join(here, 'src/hero-chalice.jpg')).toString('base64'))
  .replace('{{WAITLIST_CONFIG}}', JSON.stringify(waitlist));

const dist = join(here, 'dist');
mkdirSync(dist, { recursive: true });
writeFileSync(join(dist, 'page.html'), page);

// Site icons and the image the confirmation email shows, served beside the page.
for (const file of readdirSync(join(here, 'src/public')))
  copyFileSync(join(here, 'src/public', file), join(dist, file));
// The browser-tab icon: the gilt Chi-Rho on a parchment tile, legible on light and dark tabs.
writeFileSync(
  join(dist, 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#EDE3CB"/><g transform="translate(7 7.6) scale(0.2118)"><path fill="#9C7A2E" fill-rule="evenodd" d="${path('CHI_RHO')}"/></g></svg>\n`,
);

// The hosted page adds the document shell the artifact viewer supplies itself.
const head = page.slice(0, page.indexOf('</style>') + '</style>'.length);
const body = page.slice(head.length);
writeFileSync(
  join(dist, 'index.html'),
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#EDE3CB">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
${head}
<style>:root { padding-top: env(safe-area-inset-top, 0px); padding-bottom: env(safe-area-inset-bottom, 0px); } body { margin: 0; } img { max-width: 100%; } [hidden] { display: none !important; }</style>
</head>
<body>
${body}
</body>
</html>
`,
);
console.log(
  `landing: ${(page.length / 1024).toFixed(0)} KB -> landing/dist/page.html, landing/dist/index.html${waitlist.endpoint ? '' : ' (no waitlist endpoint: preview mode)'}`,
);
