// Renders the quote card for the waitlist confirmation email:
// the quote over hero-01, sepia-toned and darkened as on the app's Home
// screen. A picture renders the same in every mail app, dark mode included,
// where text laid over a background image often doesn't show at all.
//
//   node landing/email-image.mjs     (needs ImageMagick's `magick`)
//
// Writes landing/src/public/email-quote.jpg, served beside the page and
// shown by landing/waitlist-email.gs at 496 x 320.
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const font = (file) => join(root, 'assets/fonts', file);

const QUOTE = '“We speak to Him when we pray; we hear Him when we read the divine saying.”';
const SOURCE = 'Dei Verbum 25, quoting St. Ambrose';
const [W, H] = [992, 640]; // twice the displayed size, for sharp text on high-density screens

execFileSync('magick', [
  // The artwork: Christ with the chalice, cropped wide, sepia, under a dark scrim.
  join(root, 'assets/images/hero/hero-01.jpg'),
  '-crop',
  '462x298+0+90',
  '+repage',
  '-resize',
  `${W}x${H}!`,
  '-sepia-tone',
  '80%',
  '(',
  '-size',
  `${W}x${H}`,
  'xc:rgba(28,18,8,0.62)',
  ')',
  '-composite',
  // The quote in Caslon italic, the source in gilt beneath it.
  '(',
  '(',
  '-background',
  'none',
  '-fill',
  '#EDE3CB',
  '-font',
  font('LibreCaslonText_400Regular_Italic.ttf'),
  '-pointsize',
  '42',
  '-interline-spacing',
  '10',
  '-size',
  '900x',
  '-gravity',
  'center',
  `caption:${QUOTE}`,
  ')',
  '(',
  '-size',
  '1x30',
  'xc:none',
  ')',
  '(',
  '+size',
  '-background',
  'none',
  '-fill',
  '#D9BB6E',
  '-font',
  font('LibreCaslonText_400Regular.ttf'),
  '-pointsize',
  '26',
  `label:${SOURCE}`,
  ')',
  '-background',
  'none',
  '-gravity',
  'center',
  '-append',
  ')',
  '-gravity',
  'center',
  '-composite',
  '-strip',
  '-quality',
  '82',
  join(here, 'src/public/email-quote.jpg'),
]);
console.log('email: landing/src/public/email-quote.jpg');
