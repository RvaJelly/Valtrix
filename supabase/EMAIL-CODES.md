# Email codes: sign-up, a new password and a new email with an 8-digit code

Built in release B+1 and **off**. Until the owner moves one switch, every screen and every email is exactly as
it is today.

## What is built

- **Sign-up** (Voltrix Coach and Voltrix): after "Create account", the app asks for the 8-digit code from the
  email instead of showing "Check your email".
- **Forgot password** (both apps): the app asks for the code, then shows the usual New password screen.
- **Change email** (both apps, Settings, Account and password, the Email row): a code goes to the new address
  and, because Supabase's "Secure email change" is on, one to the current address too. Both are asked for, the
  new one first. With the switch on Link the Email row stays as it is today, with nothing to tap.
- **Sign in** with an email that was never confirmed: "Send a code" instead of "Send it again".
- The code field: 8 boxes in two groups of four, filled in by the phone from the email (iPhone and Android
  suggest the code above the keyboard), a Paste button, "Send a new code" after 60 seconds with the time left
  showing, and plain words for a wrong code, an expired code and too many tries.
- **Owner centre, Controls**: "Email mode" (Link, Both, Code) and "Early access".
- **The database**: `migrations/20261016210000_email_codes.sql`. Two settings on `private.app_controls`
  (`email_mode`, default `link`; `early_access`, default off), both answered by `service_status()`, which the
  apps already read before anyone signs in; `owner_set_email_mode()` and `owner_set_early_access()`, for the
  owner only and written to the owner log; and the early-access trigger on new trainer profiles.
- **`functions/send-email/`**: Voltrix's own sender for these emails (Supabase's Send Email Hook). Built for
  release C, in English, and **not switched on** (see "Later" below).

## The switch: Link, Both, Code

Owner centre, Controls, Emails, **Email mode**. The apps read it just before an email goes out, so the screen
after it matches what the email carries.

| Email mode     | The email (Supabase's templates write it)                                            | New versions of the apps           | Older versions                        |
| -------------- | ------------------------------------------------------------------------------------ | ---------------------------------- | ------------------------------------- |
| **Link** (now) | The link only                                                                        | Today's "Check your email" screens | As today                              |
| **Both**       | The code first, then "Using an older version of the app? Confirm here" with the link | Ask for the code                   | Use the link                          |
| **Code**       | The code only                                                                        | Ask for the code                   | Can't confirm: they must update first |

- A database without this migration counts as **Link** in the apps. When Voltrix can't be reached, the apps use
  the mode they heard last.
- The switch does not write the emails: **Supabase's templates do**, so the templates must match the switch.
  - **Going on (Link to Both, Both to Code): paste the templates first, then move the switch.**
  - **Going back to Link: move the switch first, then paste the link templates.** From Code, first paste the
    "Both" templates and move the switch to Both, so no email goes out without a link; then go to Link.
- Order: **Link, then Both** on the day the code builds are out, **then Code about a month later**, when
  Controls, App versions shows almost nobody on an older version. Set the minimum version there first, so the
  rest are asked to update before their emails lose the link.
- In Both, a mail scanner that opens the link uses up the same token, and the code then fails once. "Send a new
  code" is one tap away. This is why Both is for the move only.

## Supabase dashboard settings (do these before Both)

| Setting                | Where                                      | Value                                                                            |
| ---------------------- | ------------------------------------------ | -------------------------------------------------------------------------------- |
| Confirm email          | Authentication, Sign In / Providers, Email | **On** (as today)                                                                |
| Email OTP Length       | same                                       | **8**. The apps ask for exactly 8 digits: with 6, nobody could finish.           |
| Email OTP Expiration   | same                                       | **600** seconds (10 minutes). It applies to links too.                           |
| Secure email change    | same                                       | **On** (as today): a change of email needs a code from both addresses            |
| Secure password change | same                                       | **Off** (as today)                                                               |
| Templates              | Authentication, Emails, Templates          | Below                                                                            |
| Custom SMTP            | Authentication, Emails, SMTP Settings      | Resend (below). Supabase's own sender only reaches the project team.             |
| Emails per hour        | Authentication, Rate Limits                | **100** once on Resend Pro                                                       |
| Token verifications    | same                                       | 30 per 5 minutes per IP (the default; keep it)                                   |
| CAPTCHA                | Authentication, Attack Protection          | **Off**. Turning it on before the apps have CAPTCHA screens stops every sign-up. |

Why 8 digits and 10 minutes: a code for a new password signs the person in. Supabase allows 30 checks per 5
minutes from one address and has no limit per code, so a short code that lasts long is guessable from many
addresses at once. 8 digits for 10 minutes puts that chance near 0.06%, and phones fill the code in anyway.

## The templates

Authentication, Emails, Templates. Each has a **Subject** and a **Body** (HTML). Paste, then **Save** each one.
"Magic link", "Invite user" and the security notices stay as they are: Voltrix doesn't send them.

Every subject names Voltrix and stays under 78 characters. English only, until the Send Email Hook writes each
person's language (release C).

### Set "Both"

**Confirm sign up.** Subject: `Your Voltrix code: {{ .Token }}`

```html
<h2>Your Voltrix code</h2>
<p>Enter this code in the Voltrix app to finish signing up:</p>
<p style="font-size:32px;letter-spacing:6px;font-weight:700;font-family:monospace">{{ .Token }}</p>
<p>It works for 10 minutes.</p>
<p>Using an older version of the app? <a href="{{ .ConfirmationURL }}">Confirm your email here</a> instead.</p>
<p>If you didn't sign up for Voltrix, you can ignore this email.</p>
```

**Reset password.** Subject: `Your Voltrix code: {{ .Token }}`

```html
<h2>Your Voltrix code</h2>
<p>Enter this code in the Voltrix app to choose a new password:</p>
<p style="font-size:32px;letter-spacing:6px;font-weight:700;font-family:monospace">{{ .Token }}</p>
<p>It works for 10 minutes.</p>
<p>Using an older version of the app? <a href="{{ .ConfirmationURL }}">Choose a new password here</a> instead.</p>
<p>If you didn't ask for it, your password hasn't changed and you can ignore this email.</p>
```

**Change email address** (both addresses get it, each with its own code). Subject: `Your Voltrix code: {{ .Token }}`

```html
<h2>Your Voltrix code</h2>
<p>Enter this code in the Voltrix app to confirm your new email address, {{ .NewEmail }}:</p>
<p style="font-size:32px;letter-spacing:6px;font-weight:700;font-family:monospace">{{ .Token }}</p>
<p>It works for 10 minutes.</p>
<p>Using an older version of the app? <a href="{{ .ConfirmationURL }}">Confirm it here</a> instead.</p>
<p>If you didn't ask for this, sign in to Voltrix and change your password.</p>
```

**Reauthentication** (used only if "Secure password change" is ever turned on). Subject:
`Your Voltrix code: {{ .Token }}`

```html
<h2>Your Voltrix code</h2>
<p>Enter this code in the Voltrix app to confirm it's you:</p>
<p style="font-size:32px;letter-spacing:6px;font-weight:700;font-family:monospace">{{ .Token }}</p>
<p>It works for 10 minutes.</p>
```

### Set "Code"

The same four, without the "Using an older version of the app?" line. For example, **Confirm sign up**:

```html
<h2>Your Voltrix code</h2>
<p>Enter this code in the Voltrix app to finish signing up:</p>
<p style="font-size:32px;letter-spacing:6px;font-weight:700;font-family:monospace">{{ .Token }}</p>
<p>It works for 10 minutes.</p>
<p>If you didn't sign up for Voltrix, you can ignore this email.</p>
```

### Set "Link" (only to go back)

Supabase's own default templates work, or these.

**Confirm sign up.** Subject: `Confirm your email for Voltrix`

```html
<h2>Confirm your email</h2>
<p>Open this link to finish signing up for Voltrix:</p>
<p><a href="{{ .ConfirmationURL }}">Confirm your email</a></p>
<p>The link works once, for a short time.</p>
<p>If you didn't sign up for Voltrix, you can ignore this email.</p>
```

**Reset password.** Subject: `Choose a new Voltrix password`

```html
<h2>Choose a new password</h2>
<p>Open this link to choose a new password for Voltrix:</p>
<p><a href="{{ .ConfirmationURL }}">Choose a new password</a></p>
<p>The link works once, for a short time.</p>
<p>If you didn't ask for it, your password hasn't changed and you can ignore this email.</p>
```

**Change email address.** Subject: `Confirm your new email for Voltrix`

```html
<h2>Confirm your new email</h2>
<p>Open this link to confirm {{ .NewEmail }} as your new email address for Voltrix:</p>
<p><a href="{{ .ConfirmationURL }}">Confirm the change</a></p>
<p>The link works once, for a short time.</p>
<p>If you didn't ask for this, sign in to Voltrix and change your password.</p>
```

## Resend, Supabase's email sender

Supabase's own sender reaches only the project team, 2 emails an hour. So Resend comes before anyone outside the
team signs up, and before Both. It waits until the B+1 builds are out and getvoltrix.app/privacy shows the B+1
Privacy Policy: Release B's Privacy Policy names no email provider, and B+1's names Resend. Resend Pro is US$20 a
month.

1. resend.com: **Sign up** (a strong password and two-step login). Then **Settings**, **Legal**: accept Resend's
   data processing agreement. The Privacy Policy promises a written agreement with every company that handles
   information for us.
2. **Domains**, **Add domain**: `auth.getvoltrix.app`, region **Ireland (eu-west-1)**.
3. For each record Resend shows: Cloudflare, `getvoltrix.app`, **DNS**, **Records**, **Add record**, with the same
   type, name and value (proxy off), **Save**. Then in Resend, **Verify DNS records**.
4. Cloudflare, **Add record**: type TXT, name `_dmarc`, content
   `v=DMARC1; p=none; rua=mailto:dmarc@getvoltrix.app`. That address must reach you: Cloudflare, `getvoltrix.app`,
   **Email**, **Email Routing** can forward `dmarc@getvoltrix.app` to your own inbox.
5. Resend, **API Keys**, **Create API key**: name "Supabase", **Sending access**, domain `auth.getvoltrix.app`,
   **Add**, copy it. It shows once; never paste it into a chat or a file.
6. supabase.com, the Voltrix project, **Authentication**, **Emails**, **SMTP Settings**, **Enable custom SMTP**:

   | Field                     | Value                          |
   | ------------------------- | ------------------------------ |
   | Sender email              | `no-reply@auth.getvoltrix.app` |
   | Sender name               | Voltrix                        |
   | Host                      | `smtp.resend.com`              |
   | Port                      | 465                            |
   | Username                  | `resend`                       |
   | Password                  | the key from step 5            |
   | Minimum interval per user | 60 seconds (the default)       |

   **Save**.

7. Resend, **Settings**, **Billing**: **Pro**. The free plan stops at 100 emails a day. Then Supabase,
   **Authentication**, **Rate Limits**, emails per hour **100**, **Save**.
8. Check: sign up in the web app with a spare email that isn't on the Supabase team. The email arrives from
   `no-reply@auth.getvoltrix.app`.
9. After 4 weeks of clean DMARC reports, change the `_dmarc` record to `p=quarantine`; after another 4, to
   `p=reject`.

## Ryan's steps

**Before**: Release B is live (this migration checks for Release B's `service_status()` and stops, changing
nothing, if it isn't there). Before step 2: the B+1 builds are out, getvoltrix.app/privacy shows the B+1 Privacy
Policy, and Resend is set up as Supabase's email sender (Resend, above).

1. **The database** (any day; it changes nothing anyone sees). Check
   `md5sum supabase/migrations/20261016210000_email_codes.sql` gives `85700288d99d4ce2ae0b64f7cb926d2b`, then
   apply it whole, as one transaction, as connector name `email_codes`. Then Owner centre, Controls shows
   "Emails: Link" and "Early access: off".
2. **Once Resend is set up** (the code builds are the B+1 builds, already out), in this order:
   1. Authentication, Sign In / Providers, Email: **Email OTP Length** `8`, **Email OTP Expiration** `600`,
      **Save**.
   2. Authentication, Emails, Templates: paste the **"Both"** set into Confirm sign up, Reset password and
      Change email address, **Save** each.
   3. Try it with your own spare email: sign up in the new web app, the email shows a code and a link.
   4. Owner centre, Controls, Email mode, **Both**. Sign up again with another spare email: the app now asks
      for the code.
3. **About a month later**, when Controls, App versions shows almost nobody on an older version: set the
   minimum versions under App versions to the code builds, so the rest are asked to update. Then paste the
   **"Code"** set, then Email mode, **Code**.
4. **Going back** at any point:
   1. From Code: paste the **"Both"** set, then Email mode, **Both**.
   2. From Both: Email mode, **Link**, then paste the **"Link"** set (or Supabase's own templates).

## Early access (for R11)

Owner centre, Controls, **Early access**. While it is on, every trainer who signs up gets Voltrix Coach free
(`free_access`), logged in the owner log as "Early access was on when they signed up". Clients are not
affected. Turning it off takes free access from nobody; end it for one trainer on their page. Off by default,
and nothing in the apps shows it yet: R11 (store builds) uses it.

## Later: the Send Email Hook (release C)

`functions/send-email/` writes these emails itself (in English now; release C adds each person's language) and
sends them through Resend. It follows the same switch, reading `email_mode` from `service_status()`: Link, Both
or Code as above, and **Both** when the database can't be reached, which works for every version. It handles
sign-up, a new password, a change of email (one email to each address, with Supabase's reversed field names),
confirming it's you (always the code), and invites (always the link). It sends no security notices: keep those
off while the hook is on.

It is **off** and stays off until all of these are done, in this order:

1. Supabase, Edge Functions, Secrets: `RESEND_API_KEY` (a second Resend key, sending access only) and
   `SEND_EMAIL_FROM` (for example `Voltrix <no-reply@auth.getvoltrix.app>`).
2. Deploy the function: `supabase functions deploy send-email`. `config.toml` turns off the login check, which
   Supabase Auth doesn't send; the function checks the hook's signature instead.
3. Authentication, Hooks, Send Email: HTTPS, the function's address, **Generate secret**, with the hook still
   **not enabled**. Copy the secret into a third Edge Function secret, `SEND_EMAIL_HOOK_SECRET`.
4. Only then **enable** the hook. An enabled hook that fails stops every sign-in email. Without its three
   secrets the function sends nothing and answers "Email sending isn't set up yet."

To turn it off again: Authentication, Hooks, Send Email, disable. Supabase's templates write the emails again
at once.

Tests: `node --test --experimental-strip-types --no-warnings supabase/functions/send-email/handler.test.ts`, or
`deno test supabase/functions/send-email/handler.test.ts`. They use a fake database and a fake Resend; nothing
leaves the machine.
