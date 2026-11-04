# Tolle Lege landing page

The waitlist page: one self-contained HTML file with the app's parchment look, Caslon Antique, and the
Chi-Rho, plus scroll-driven motion (the drawn Chi-Rho, the bookmark ribbon, the Scripture card and
highlight demos). Animations follow the visitor's Reduce motion setting.

## Build

```bash
node landing/build.mjs
```

It reads `landing/src/page.html`, inlines the font, the Chi-Rho drawing (from `src/components/icons.tsx`)
and the artwork, and writes:

- `landing/dist/index.html`: the page to host.
- `landing/dist/page.html`: the same page without the document shell, for the Claude artifact preview.

Without a waitlist endpoint the form runs in preview mode: it thanks the visitor and says nothing was saved.

## Where sign-ups go

Set the endpoint when building. The form sends four fields: `name` (optional), `email`, `device`
(Android or iPhone) and `reading` (optional).

**A form service that accepts posted forms** (for example Formspree):

```bash
WAITLIST_ENDPOINT=https://formspree.io/f/<your-form-id> node landing/build.mjs
```

**A Google Form** (free; responses land in a Google Sheet): make a form with the four questions, find
each question's `entry.<number>` name from the form's pre-filled link, then:

```bash
WAITLIST_ENDPOINT=https://docs.google.com/forms/d/e/<form-id>/formResponse \
WAITLIST_MODE=no-cors \
WAITLIST_FIELDS='{"name":"entry.111","email":"entry.222","device":"entry.333","reading":"entry.444"}' \
node landing/build.mjs
```

In `no-cors` mode the page can't read the reply, so it thanks the visitor once the request is sent.

Check the service's free-tier limit against your target before choosing: the launch goal needs a few
thousand sign-ups. At launch, export the list into whichever email tool you use to send the invitation.

## Confirmation email

`landing/waitlist-email.gs` sends each new sign-up a confirmation email in the page's style, from the
Google account that owns the waitlist form. It runs in Google Apps Script, attached to the form:

1. Open the waitlist form in Google Forms (the editing view), then **⋮ → Apps Script**.
2. Replace the starter code with the contents of `waitlist-email.gs`, check the settings at the top
   (`SITE`, `SENDER_NAME`, `REPLY_TO`, `SIGN_OFF`), and save.
3. Choose `sendTestEmail` in the toolbar and press **Run**. Google asks you to authorise the script; it is
   your own, so continue past the "unverified app" warning. Check your inbox for the sample.
4. Open **Triggers** (the clock icon) → **Add Trigger**: function `onWaitlistSignup`, event source
   **From form**, event type **On form submit**. Save.

The email's quote card is an image, `src/public/email-quote.jpg`, served by the site (so push before
updating the script). To change the quote, edit and run `node landing/email-image.mjs` (needs ImageMagick).

Each sign-up now gets the email. **Executions** in the Apps Script sidebar lists every run and any error.
Gmail limits how many emails a script can send each day (lower for a personal account than for Google
Workspace); if sign-ups outgrow it, move the list to a mailing service.

## Host on Vercel

`vercel.json` at the repository root tells Vercel to run `node landing/build.mjs` and serve `landing/dist`,
and skips installing the app's packages (the page build needs none). `.vercelignore` uploads only the
files the build reads.

From the repository root:

```bash
npx vercel@latest login        # once
npx vercel@latest              # first time: links a new project, then makes a preview deployment
npx vercel@latest --prod       # publishes to the production address
```

To collect sign-ups, add `WAITLIST_ENDPOINT` (and `WAITLIST_MODE` / `WAITLIST_FIELDS` for a Google Form)
in the project's Settings → Environment Variables, then deploy again so the build picks them up. A custom
domain goes under Settings → Domains.

Any other static host works too: upload `landing/dist/index.html` after running the build.
