# Acceptance screen and subscription summary

> **Final text for attorney review.** Version 2026-10-13 (13 October 2026). Generated from the same source as legal-content.json and legal-content.ts, so the wording is exactly what the apps show.
>
> Blocks marked **IMPORTANT** are shown in a highlighted box in the app: the terms the Consumer Protection Act s49 says must be drawn to the reader's attention (limits on liability or risk, risks the user accepts, indemnities, facts the user confirms). *Legal basis* lines and **Ryan / build** notes appear only here, not in the app. **SHIPS WITH** means the sentence is true only if that item is in the same release.


## How it works (build spec)

The order and behaviour below are part of the legal design: they are what makes the acceptance provable (CPA s49(2)-(5); ECTA s11(3), s13, s15, s20; *Tourvest v Murti* [2026] ZASCA 8 paras 23, 33-34, 62-66).

1. **Welcome first.** A new install opens on the Welcome screen. "Create your account" (in Voltrix Coach, "Start your 14-day free trial") leads to this screen, then the sign-up form. "Sign in" goes straight to the sign-in form. Nobody can reach the rest of the app, or create an account through the app, without accepting.
2. **Only the person signing up.** A tick made while signed out is kept in memory only, for the sign-up that follows in the same flow, for at most 15 minutes (after that the sign-up form shows this screen again, with a line under the heading: "It’s been more than 15 minutes, so please tick the boxes again."). It is never credited to an existing account at sign-in. After sign-in, any account whose `profiles.terms_version` is older than the current version sees this screen with empty boxes.
3. **Current version from the server.** `public.current_terms_version()` (anon and authenticated) reads the `private.settings` row `terms_version`. A build that knows only an older version shows "Please update {app} to continue" (Android: a link to the latest APK; web: Reload; signed in: Sign out too). If the function is missing (an older database) or the server can't be reached, the app uses the version it was built with, so nobody is locked out. Publishing a new version: add it to `private.terms_versions` when the builds that carry it ship (from then on, sign-ups on those builds are recorded), give the notice, then set the settings row on the day it takes effect. A build whose version the server hasn't published yet still lets people in: `accept_terms` answers VT001, and the phone keeps the record and sends it once the version is published. Recommended: the server refuses posting, commenting, training requests, health-form saves and booking while the version is out of date.
4. **Boxes start unticked.** The button stays disabled until all three are ticked; under it the app shows "x of 3 ticked", and the decline note sits under the boxes. Until the Health and Safety Notice has been opened, tapping the health box opens it (hint: "Tap to read the Notice. Closing it ticks this box."), and closing the Notice ticks the box: that tap is the assent. After that the box toggles normally. No forced scrolling.
5. **The box is always visible.** The `important` lines sit in the highlighted box above the ticks, never behind a tap (CPA s49(4)(a)). The box heading in the code stays "Read this before you accept".
6. **Read in full:** Terms of Service, Health and Safety Notice, Community Rules, Privacy Policy. Each opens the full text in the app, with its version date at the top.
7. **Signed-in people can leave from here:** "Not your account? Sign out", **Delete my account** (same confirm flow as Settings), and in Voltrix Coach, once billing exists, **Manage subscription** (CPA reg 44(4)(c)(vi): free to dissolve immediately; POPIA s24).
8. **Header:** "Version 13 October 2026" on this screen and at the top of every document; Help says "You accepted the version of 13 October 2026 on <date>".
9. **What is recorded** (server function, server time): version, app, platform, the three boxes, the phone's time. Only a published version is recorded (one listed in `private.terms_versions`, or the current one); any other is refused (VT001), so the records hold real versions only. `hold_terms_proof()` (owner only) keeps a record past the 3-year tidy-up while a complaint, dispute or claim is open. Recommended additions: app version, the documents opened, and the SHA-256 and full text of what was shown, kept with each version's `private.terms_versions` row.
10. **Offline:** an acceptance made offline is kept on the phone and sent when the connection returns (on start, on sign-in and when the app comes back to the front). If the server record has not arrived within 24 hours, this screen shows again until it is sent, with a line under the heading saying why ("You agreed on this phone more than a day ago, but it hasn’t reached us yet. Connect to the internet, then tick the boxes and tap Agree and continue."); if sending fails again, a line above the button says so. At sign-up the server records the acceptance with the new account, and the phone also sends its copy as soon as the account is signed in. Against an older database without `accept_terms`, the phone's record stands.
11. **What's changed** (built in Release B): `WHATS_CHANGED` holds a title, 1 to 4 plain lines and `from`, the version it compares with. Someone signed in whose last accepted version is `from` or later, and older than this one, sees it at the top of this screen, under the heading, with the day this version takes effect. A new sign-up never sees it. Each new version writes its own (or leaves `points` empty to show none).

## Copy (384 words, about 97 seconds to read in full; the bold titles scan in about 15)

**Title:** Before you start

**Lead:** The key points of our terms, in plain words. Tap a document to read it in full.

**Key points**

- **Software, not medical advice.** Nothing Voltrix itself provides is medical or dietary advice. Training and nutrition advice comes from the trainer.
- **Trainers run their own businesses.** They’re responsible for their own sessions, advice and insurance. Unless you see a Verified badge, we haven’t checked them. Clients pay them directly.
- **You choose what you share.** Stories and reels are seen by everyone on Voltrix. In the apps, what a client logs is seen only by them, and by their trainers while they train together.
- **Rules that keep everyone safe.** We may remove anything that breaks our rules, and warn, suspend or close accounts. We can block the phones, email addresses and numbers a suspended account used.

**Box: "Read this before you accept"**

- Exercise and diet changes can cause injury, illness and, rarely, a heart attack, stroke or death. Stop and get help if you feel chest pain, faintness or severe breathlessness.
- Even if we were careless, we aren’t responsible for a trainer’s sessions or advice, what other users post or do, exercise you choose to do, or wrong food data from others.
- For other loss we cause, even by carelessness, we don’t pay lost profits or income, and we pay at most R1,000 or what you paid us in the past 12 months, if that is more.
- These limits never cover death or injury we cause, gross negligence (extreme carelessness), fraud, or rights the law says can’t be taken away.
- If something you post, or something unlawful you do, leads to a claim against us, you pay back the part of the loss you caused.
- Trainers: you run your own business, and you’re responsible for your clients’ safety, their information under POPIA and your insurance. You cover claims about your services in the same way.

**Tick boxes (all unticked)**

- [ ] `age`: I’m 18 or older, and I’ll be truthful about myself and my health.
- [ ] `terms`: I agree to the Terms of Service and the Community Rules, including the box above.
- [ ] `health`: I’ve read the Health and Safety Notice. I understand exercise and diet changes can cause injury, illness and, rarely, death, and I accept their normal risks.

**What's changed** (only for people who accepted the version of 2026-10-11 or later)

We’ve updated our terms

- Voltrix is now run by a company, the one in Business details at the top of the Terms. It takes on everything we promised you.
- Keeping Voltrix safe: you can report people too, and we can warn, suspend or close accounts and block the phones, email addresses and numbers they used. For this, we keep a coded id for each phone you use Voltrix on.
- Phone notifications, if you turn them on, and what they may show.
- Ghost mode for trainers, trainers’ free and booked times, and the Verified badge.

These changes take effect on 13 October 2026.

**Button:** Agree and continue

**Decline note:** You need to agree to use {app}. You’re free to leave at any time.

*Legal basis:* CPA s49(1)-(5) and s58 (risk, liability, indemnity and acknowledgement terms shown conspicuously, before agreement, with an adequate chance to understand; specific assent to the risk of serious injury or death by a separate tick); s48(2)(d)(ii) and *Tourvest* paras 15, 46-48 (a cross-reference to terms elsewhere does not draw them to attention, so the negligence exclusion, the cap, the lost-profits exclusion and the carve-outs are on this screen); s4(4)(b) (no "nothing takes away your rights" line that could cancel them); s5(2)(b) (sole-proprietor trainers are consumers: their own-business, safety, POPIA and indemnity terms are in the box); s39(2) (age); s31 (no pre-ticked boxes); ECTA s11(3), s13(5), s20(d), s22; Google Play UGC (terms accepted before users can post); Apple 1.2.

## Subscription summary (Voltrix Coach Subscribe screen)

A short list near the button, with two links under it: "Subscription terms" (Terms Part B) and "Privacy Policy" (Apple 3.1.2 and Schedule 2; Google Play Subscriptions). True for free periods as built on test2: no card, nothing charged, the price shown and agreement asked before any charge.

Each line says when it applies: **start** lines only for a trainer starting their free trial (they contain the word "trial"), **always** lines for everyone. In code: `SUBSCRIPTION_LINES: { text, when: 'start' | 'always' }[]`, plus `SUBSCRIPTION_SUMMARY` (the texts) for the Subscribe screen on main, which hides lines containing "trial" once a trial has ended. **Merge note (test2), a release gate:** don't release this branch without the test2 merge, because this branch's Subscribe screen still shows the card-payment wording ("No charge until <date>, then $50 a month until you cancel"). `git merge-tree` shows four conflicts: (1) `subscribe-view.tsx`: take test2's screen and render `SUBSCRIPTION_LINES` there, the `start` lines only while `mode === 'start'` and the `always` lines in every mode, with the "Subscription terms" (Terms Part B; section 47 is the subscription) and "Privacy Policy" links; (2) Coach `(auth)/sign-up.tsx`: keep both this branch's TermsGate, ticks and `rememberSignUp` (still only when `identities.length` shows a new account) and test2's "You already have an account" screen; (3) Coach `lib/files.ts`: both sides add `progress-photos`, take either; (4) Voltrix `settings/index.tsx`: keep both sides' rows.

When card payments open, a new version adds the plan name, the line "No charge until <date>, then <price> a month until you cancel", and a final confirm step with a way to go back (ECTA s43(2), s20(e)).

- **start:** Your 14-day free trial starts when you tap to start it. No card is needed.
- **always:** Until card payments open, Voltrix Coach is free. When 14 days end, you can start 14 more yourself.
- **always:** Nothing is ever charged automatically. Before any charge, we’ll show you the price and ask you to agree.
- **always:** No minimum term and no cancellation fee, once you subscribe.
- **always:** We never take money from your clients or charge commission.
- **start:** By starting your free trial, you agree to Part B of our Terms of Service, about the subscription.

*Legal basis:* ECTA s43(1)(i), (k), (n), (q), (r), s43(2), s44; CPA s31 (no charge without positive agreement; price changes only with agreement), s34 (free offer), s41, s50(2)(b), reg 44(3)(h); Google Play Subscriptions policy; Apple 3.1.2 and Schedule 2.

**Ryan / build:** the 7-day refund needs a refund route (Play Console refunds; direct refunds for Apple and Paystack). Remove "get paid" and "Cancel in a few taps" from the paywall, and use a rand price in `PRICE_LABEL`.
