/**
 * Tolle Lege waitlist: sends a confirmation email to each new sign-up.
 *
 * Runs in Google Apps Script, attached to the waitlist Google Form, and
 * sends from the Google account that owns the form. Setup steps are in
 * landing/README.md ("Confirmation email").
 */

/** The landing page; the email's Chi-Rho image is served from it. */
const SITE = 'https://tolle-lege-pi.vercel.app';
/** The sender name people see in their inbox. */
const SENDER_NAME = 'Tolle Lege';
/** Where replies go; leave empty to use the form owner's address. */
const REPLY_TO = '';
/** How the email is signed. */
const SIGN_OFF = 'The Tolle Lege team';

/** Runs on every form submission (an "On form submit" trigger). */
function onWaitlistSignup(e) {
  const answers = {};
  e.response.getItemResponses().forEach((r) => {
    answers[r.getItem().getTitle().toLowerCase()] = String(r.getResponse() || '').trim();
  });
  // Questions are found by a word in their title, so their wording can change.
  const answer = (word) => {
    const title = Object.keys(answers).find((t) => t.includes(word));
    return title ? answers[title] : '';
  };
  sendConfirmation({
    email: answer('mail'),
    name: answer('name'),
    device: answer('phone'),
    reading: answer('reading'),
  });
}

/** Sends a sample to yourself: choose it in the toolbar and press Run. */
function sendTestEmail() {
  sendConfirmation({
    email: Session.getActiveUser().getEmail(),
    name: 'Augustine',
    device: 'iPhone',
    reading: 'The Confessions',
  });
}

function sendConfirmation({ email, name, device, reading }) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return;
  const options = {
    to: email,
    subject: "You're on the Tolle Lege waitlist",
    htmlBody: htmlEmail({ name, device, reading }),
    body: textEmail({ name, device, reading }),
    name: SENDER_NAME,
  };
  if (REPLY_TO) options.replyTo = REPLY_TO;
  MailApp.sendEmail(options);
}

/** Text from the form, made safe to place in the email's HTML. */
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function lines({ name, device, reading }) {
  const iphone = /iphone/i.test(device);
  return {
    greeting: name ? `Dear ${name},` : 'Dear reader,',
    intro:
      'Thank you for joining the waitlist. Tolle Lege is a daily reading companion for Catholic formation: Scripture, the Fathers, the Councils and Aquinas, a little each day.',
    next: 'We will write when it launches, and early readers will be invited to try it before then.',
    reading: reading ? `You told us you are reading ${reading} at the moment. May it bear fruit.` : '',
    iphone: iphone
      ? 'Tolle Lege comes to Android first. We have noted that you use an iPhone, and will let you know when it reaches the App Store.'
      : '',
  };
}

function textEmail(fields) {
  const l = lines(fields);
  return [
    l.greeting,
    l.intro,
    l.reading,
    l.next,
    l.iphone,
    '"We speak to Him when we pray; we hear Him when we read the divine saying." (Dei Verbum 25)',
    `Take up and read,\n${SIGN_OFF}`,
    `You are receiving this because you joined the waitlist at ${SITE}. Reply to this email to be removed.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

function htmlEmail(fields) {
  const l = lines({
    name: escapeHtml(fields.name),
    device: fields.device,
    reading: fields.reading ? `<em>${escapeHtml(fields.reading)}</em>` : '',
  });
  const p = (text) =>
    text ? `<p style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:1.65;color:#E8DCC0;">${text}</p>` : '';
  // Dark, in the app's night palette; mail apps that honour these tags leave it as designed.
  return `<!doctype html>
<html><head>
<meta name="color-scheme" content="dark only">
<meta name="supported-color-schemes" content="dark only">
<style>:root { color-scheme: dark only; supported-color-schemes: dark only; }</style>
</head><body style="margin:0;padding:0;background:#221B13;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#221B13;">
<tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#2B2217;border:1px solid #D9BB6E;border-radius:6px;">
    <tr><td align="center" style="padding:32px 32px 8px;">
      <img src="${SITE}/email-chirho.png" width="72" height="72" alt="" style="display:block;border:0;">
      <p style="margin:14px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.1;color:#E8DCC0;">Tolle Lege</p>
      <p style="margin:6px 0 0;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:18px;color:#DD9280;">Take up and read.</p>
      <div style="width:64px;height:1px;background:#D9BB6E;margin:20px auto 4px;line-height:1px;font-size:1px;">&nbsp;</div>
    </td></tr>
    <tr><td style="padding:20px 32px 8px;">
      ${p(l.greeting)}
      ${p(l.intro)}
      ${p(l.reading)}
      ${p(l.next)}
      ${p(l.iphone)}
      <!-- The quote over the artwork, as on the app's Home screen (made by landing/email-image.mjs). -->
      <img src="${SITE}/email-quote.jpg" width="496" alt="&ldquo;We speak to Him when we pray; we hear Him when we read the divine saying.&rdquo; Dei Verbum 25, quoting St. Ambrose" style="display:block;width:100%;max-width:496px;height:auto;border:1px solid #D9BB6E;border-radius:6px;margin:8px 0 22px;">
      ${p(`Take up and read,<br>${escapeHtml(SIGN_OFF)}`)}
    </td></tr>
    <tr><td style="padding:8px 32px 28px;">
      <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:12px;line-height:1.5;color:#B7A886;">You are receiving this because you joined the waitlist at <a href="${SITE}" style="color:#DD9280;">${SITE.replace('https://', '')}</a>. Reply to this email to be removed.</p>
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>`;
}
