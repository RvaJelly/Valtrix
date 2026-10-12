# Decisions on the three reviews

## Addendum, 12 October 2026: read this first

The 12 October pass made every sentence true for the build that ships. That build has no owner centre, no server notifications, no consent sheet and no download page of its own. The pass **superseded** what the entries below say was done for **C-M10, U-8, E-M5, U-20, C-S5 and E-M8**, and the "our own download page" wording in **E-M9 and C-M8**. Where an entry below disagrees with this addendum, the addendum is right.

`restore-with-owner-and-notifications.md` lists all 79 changed sentences. For each, it gives what the sentence said, what it says in this build, why it changed, and what it becomes when the feature ships.

**What is built now:**

- **C-M10 and U-8, the subscription summary.** Trainers start their own 14-day free periods (`start_my_trial` on test2), so the summary describes free periods and is true today. It says:
  - the free trial starts when you tap to start it;
  - no card is needed;
  - until card payments open, Voltrix Coach is free, and you can start 14 more days yourself;
  - nothing is ever charged automatically;
  - before any charge, we show the price and ask you to agree.

  Each line is marked `start` or `always` in `SUBSCRIPTION_LINES`:
  - `start` lines show only while a trainer is starting a free trial. Only these contain "trial".
  - `always` lines show to everyone.

  `SUBSCRIPTION_SUMMARY` keeps the plain texts. The summary shows from now on, not only once billing opens. "In short", §47 and §48 say the same. The version that opens card payments adds the price, the first payment date and a confirm step. Rendering it on test2's Subscribe screen, with the "Subscription terms" and "Privacy Policy" links, is part of the test2 merge, which is a release gate. See `acceptance-screen.md`, Subscription summary.
- **E-M5, U-20 and C-M11, the business details.**
  - §1 has one null-state line, and its contact line fills in from `BUSINESS` once the email is set.
  - The release-build check is in `.github/workflows/android-apps.yml`. While `BUSINESS` name, address or email is null, a test-group build passes with a warning, and its release notes start "Test build for the Voltrix test group only." A build started with `public: true` fails.
  - The repo `RvaJelly/valtrix` is public, and every workflow run publishes a GitHub release. So "keep downloads private" means: share the links only with the test group, and don't advertise Voltrix until `BUSINESS` is filled.
  - Making the repo private would break §8, the invite and the update screen, which all link to the releases.
  - Ryan's first blocker is the business email and legal name.
- **E-M9 and C-M8, §8.** §8 names the place the invite and the update screen actually link to: github.com/RvaJelly/valtrix/releases. It says to install only from the stores or there, and to continue past the phone's warning only if the download came from github.com/RvaJelly/valtrix. "Ask us first" is gone, because there is no contact address yet. The "own download page" wording comes back with the private release key and an official page (restore doc, changes 5 and 6).
- **C-S5, owner-centre features.** The following are not promised in this build:
  - the Verified badge (§5, §57, "In short" and gate key point 2);
  - device and blocklist codes (§26 and Privacy);
  - suspensions and warnings (§26, §28 and the Community Rules);
  - the maintenance message (§21).

  §21 keeps only the Terms version check, which does ask old builds to update. Each sentence comes back with the owner centre.
- **E-M8, day-one promises.** The SHIPS WITH items that depended on the owner centre or notifications are reworded to what is built:
  - report alerts, the 24-hour aim and notices (§13, §15, §19 and the Community Rules);
  - the health consent sheet (§62 and Privacy). The health form is signed, and the other entries are kept because the person adds them.

  The Privacy Policy changes and the deletion fix (§28) ship with this branch.
- **E-S10, the health box, exactly as built.** Tapping the health box first opens the Health and Safety Notice. Closing the Notice ticks the box, because that tap is the assent. After that, the box toggles normally. The lawyer memo asks for this to be confirmed (question 1).
- **E-M6, the acceptance record.** Only published versions are recorded now. A version is published when it is in the server's `private.terms_versions` or is its current `terms_version`. The recommended additions are a hash and the text of each version in that table, plus the app version.

Every finding in `review-enforceability.md` (E), `review-coverage.md` (C) and `review-compliance-ux.md` (U), with what I did about it. Section numbers (§) are the **final** Terms of Service numbers. The reviews used the draft numbers, which are one lower from draft §42 onwards, because draft §41 is now split into §41 (the trainer's duty) and §42 (our promises as operator).

**Decision key**
- **Accept**: done as the review asked, or with small wording changes.
- **Adapt**: the aim is met in another way. The reason is given.
- **Reject**: not done. The reason is given.

**Note key**
- **SHIPS WITH**: the text is true only if that item is in the same release. These are listed in each section's Ryan / build note and in `for-ryan.md`.
- **BUILD**: a later product item. The text was written so it is true without it.

Three limits shaped the adaptations:
1. The content format is fixed. There is one `ACCEPT_SCREEN` for both apps, and `checks` is limited to `age`, `terms` and `health`. `BUSINESS` has no phone, website or directors fields, and there is no "What's changed" field.
2. The acceptance table allows only those three checks (`terms_acceptances_checks_check`).
3. Text must be true on the day it ships.

## Enforceability review (E)

### Must-fix

| ID | Finding | Decision | What I did |
|---|---|---|---|
| E-M1 | "Nothing takes away your rights" cancels the exclusions (CPA s4(4)(b)) | Accept | Terms "In short", last bullet: the review's wording, lightly edited. Health and Safety Notice, "The risks you accept": the review's sentence, word for word. On the gate, key point 6 is gone, and the carve-out bullet in the box says "rights the law says can't be taken away". |
| E-M2 | The gate doesn't show the negligence exclusion, the cap or the lost-profits exclusion (s49(4)(a), s48(2)(d)(ii), *Tourvest*) | Accept | Box bullets 2 to 4 now state each one: "Even if we were careless…", "we don't pay lost profits or income… at most R1,000 or what you paid us in the past 12 months", and the carve-outs. The wording is shortened in line with U-1. |
| E-M3 | Price rises that apply unless the trainer cancels are void (s31(3)) | Accept | §51: the new price is charged only if the trainer agrees, and otherwise the subscription ends. Summary line 6 matches. The build note says to use the stores' opt-in price-change flows. |
| E-M4 | A signed-out tick is credited to whoever signs in next (*Tourvest*) | Accept | Build spec point 2: a signed-out tick counts only for the sign-up that follows in the same flow (at most 15 minutes) and is never claimed at sign-in. §3 SHIPS WITH removing the claim-on-sign-in branch. |
| E-M5 | The contracting party is unnamed while the apps are public (ECTA s43) | Adapt | Removed "we will add every detail before we offer the apps to the public" from §1. Defined the null-state line ("Voltrix is in private testing…") and the release-build check. Ryan must fill `BUSINESS`. Phone and website are **flagged** as format extensions, not added, because the format is fixed. Keep release downloads private until then. |
| E-M6 | §29 describes a record the system doesn't keep | Accept | §29 now describes the table as built: server time and phone time, app, platform, the boxes ticked, email added on closure, and de-identified after 3 years. It promises no app version, and "we never change what they say you accepted" replaces "never edit". The Privacy Policy matches. The `terms_versions` table, app version and documents opened are recommended additions for the next version. |
| E-M7 | The gate promises "delete your account" but offers only Sign out | Accept | Build spec point 7: Sign out, **Delete my account** and, once billing exists, Manage subscription. §26 and §30 say you can delete "on the screen that asks you to accept". The decline note is now "You need to agree to use {app}. You're free to leave at any time." |
| E-M8 | Day-one promises that aren't true yet | Accept | Cut: Share/Save (§3), the 3-day trial reminder (§48), the in-app cancel link (§49 now says the store or ask us), and "I've read the Privacy Policy" from the tick. Each remaining one is SHIPS WITH: the Privacy Policy changes, the health consent sheet (§62), the deletion fix (§28), and report alerts, queue and notices (§13). §13 and the Community Rules carry fallback wording if alerts slip. |
| E-M9 | Android builds signed with the public test key; "Install anyway" | Accept | §8 is rewritten: install only from the stores or our own download page, never a file someone sends. It is SHIPS WITH a private release key and an invite with no "Install anyway". The gross-negligence risk is explained to Ryan. |

### Should-fix

| ID | Finding | Decision | What I did |
|---|---|---|---|
| E-S1 | The client indemnity is too wide, and we could settle and send the bill (reg 44(3)(e)) | Accept | §25 uses the review's text. It covers content and unlawful acts only, a court order or a settlement the user agreed to, the part they caused, and never our part. Gate bullet 5 matches. §55 has the same limits. |
| E-S2 | The §22 exclusions reach our own software faults | Accept | Bullets 1 and 4 are narrowed. Added: "It also doesn't cover loss caused by Voltrix itself not working as it should… the limits in section 23 apply." |
| E-S3 | The cap doesn't name negligence; "gross negligence" isn't explained | Accept | §23 says "including loss caused by our negligence". §24 says "gross negligence (extreme carelessness, far worse than an ordinary mistake)". The gate says "(extreme carelessness)". |
| E-S4 | The screenshot ban stops victims keeping evidence | Accept | Exception added to §16 and to Community Rules "Ask before you show, record or share anyone". |
| E-S5 | "We remove the people who post it" contradicts the graduated rule | Accept | Community Rules intro: "people who break them seriously or repeatedly lose their account". |
| E-S6 | Free clients get no notice of feature removal (reg 44(4)(c)(vi)) | Accept | §21: "If we remove a feature you use, we'll tell you in the app before we do…" |
| E-S7 | Deleting an under-18 account destroys evidence | Accept | §4 keeps "our record of what they told us when they signed up". §29 keeps records longer "while… the law still allows one to be brought, for example by someone who was under 18". BUILD: a hold flag on `tidy_terms_proof()`. |
| E-S8 | "Nothing in Voltrix is dietary advice" is untrue | Accept | §5, gate key point 1 and the Health and Safety Notice short version say "Nothing Voltrix itself provides…". |
| E-S9 | The Coach gate leaves out the trainer's s49 terms | Adapt | The format has one `ACCEPT_SCREEN`, and the database allows three checks. So the box has a "Trainers:" bullet, shown in both apps, covering own business, client safety, POPIA, insurance and the indemnity. The terms tick ("including the box above") is the trainer's agreement to it. There is no 4th tick. A client reads one bullet that doesn't apply to them, which is a small cost. |
| E-S10 | No proof the Notice was opened | Accept | Build spec point 4: the health box can be ticked only after the Notice has been opened once. Recording the documents opened is a recommended addition (build spec point 9). §29 doesn't claim it. |
| E-S11 | No way to save the Terms, and no archive | Adapt | Share/Save isn't built. §3 and §30 offer a free copy of any version on request, which meets CPA s50(2)(b) and ECTA s11(3) in substance. BUILD: Share/Save, and every version at a stable web address. Then §3 can say so. |
| E-S12 | The 7-day refund covers only the "first payment" | Accept | §50: "within 7 days after you start a paid subscription (each time you subscribe)". The summary says "a subscription's first payment". |
| E-S13 | Deleting a Coach account leaves the store charging | Accept | §49 paragraph 3: we cancel where the store lets us, and refund any charge after deletion. The build note covers the Play Developer API cancel and Manage subscription above Delete. |
| E-S14 | Lapsed trainers lose access to their records | Adapt | §54: "we'll send you a copy of your records free if you ask". Read-only access while lapsed isn't built, so it isn't promised. §21 offers a free copy on request. BUILD: CSV or PDF export. |
| E-S15 | Wrong citation, s51(1)(c)(iii) | Accept | Replaced in the legal-basis notes for §7, §25 and §55 with s48(1)(c), s48(2)(a), s4(4)(c) and reg 44(3)(e). |
| E-S16 | "A notification will never contain your health information" | Adapt | §19 uses the round 4 design's exact facts. Notifications never include form or check-in answers, notes, prices, payments, places, phone numbers or emails, and message text shows only if Show message text is on. A text-free chat push was not adopted, because round 4 is already designed and the switch is honest. DECIDE: default it to off in the client app (recommended). |
| E-S17 | The operator clause softens "immediately" (POPIA s21(2)) | Accept | §42: "tell you immediately… and help you tell your clients and the Information Regulator". |
| E-S18 | The "we don't check trainers" notice should be where people rely on it | Accept (BUILD) | Footnote for the Trainers list and profiles is in the §5 build note, including the Verified variant. |

### Nice to have

| ID | Finding | Decision | What I did |
|---|---|---|---|
| E-N1 | One-way non-waiver | Accept | §34: "If either of us…" |
| E-N2 | "Voltrix" defined two ways | Accept | §2: Voltrix is the service, and we/us is the business. "We" is used wherever the business is meant. §27 is retitled "People who work for us". |
| E-N3 | Unneeded ECTA s78 claim | Accept | Removed from §13. The legal-basis note explains why. |
| E-N4 | "The law requires this" overstated | Accept | §14: "The law requires us to report it." |
| E-N5 | Jargon "third-party beneficiaries" | Accept | §35: "Apple and its subsidiaries can rely on this agreement even though they aren't part of it: once you accept it, Apple has the right to enforce it against you." Attorney to confirm this meets Apple term 10. |
| E-N6 | Count retention from the later of closure and the last event | Adapt | The period runs from closure, which is always the later date, and is extended while a claim is open or can still be brought (§29). |
| E-N7 | Offline acceptances never reaching the server | Adapt | 24 hours, not 7 days (C-S21): build spec point 10. |
| E-N8 | Certified extract | Accept (BUILD) | §29 build note. |
| E-N9 | No retroactive effect | Accept | Legal-basis note in §30, the attorney memo and `for-ryan.md`. |

## Coverage review (C)

### Must-fix

| ID | Finding | Decision | What I did |
|---|---|---|---|
| C-M1 | The acceptance record is described untruthfully | Accept | As E-M6. Privacy "Our agreement" and the retention line now mention the email kept after deletion. |
| C-M2 | "Only the people in the chat" contradicts §16 and §27 | Accept | §12 says "in the apps only", with pointers to §16 and §27. §16 says "We don't read your chats… only to investigate a serious… problem that has been reported to us, or when the law requires it". §64 says "In the apps…". **Dropped** "and we keep a note of when and why", because no access log exists for dashboard reads. The §16 build note records Ryan's commitment instead. The owner-centre "Nobody at Voltrix can" must change (§27 note). |
| C-M3 | Notifications will carry health information once push ships | Accept | §19 and Privacy use the round 4 facts. DECIDE: Show message text off by default in the client app. The FCM transfer goes to the attorney (s72, s57(1)(d)). |
| C-M4 | A new version can't reach older builds | Accept | §30: "If your version of the app is too old to show you new Terms, we'll ask you to update it first." SHIPS WITH the current version held on the server and the owner-centre oldest-build setting (build spec point 3). Server refusal of risky actions is recommended. |
| C-M5 | Someone else's tick claimed at sign-in | Accept | As E-M4. |
| C-M6 | No Delete my account on the gate | Accept | As E-M7. |
| C-M7 | Moderation promises have nothing behind them, and nobody is alerted | Accept | §13 and Community Rules SHIPS WITH report alerts to Ryan (urgent for child safety and intimate images), the owner-centre queue, suspension and notices, and deleting or privatising the file on every removal, including auto-hide. Fallback wording is set if alerts slip. The filter is BUILD before store submission. |
| C-M8 | Test-signed APKs; "trust your trainer's link" | Accept | As E-M9. §8 says "our own download page", not a URL placeholder. Name the page once a domain exists. |
| C-M9 | The owner's test account is listed as a trainer with a location | Accept | §37 SHIPS WITH excluding owners from `list_trainers()` and `list_trainers_v2()`, or clearing the owner's business name and location. |
| C-M10 | A 14-day trial is advertised but can't be started | Accept | §47 opens with "Card payments for Voltrix Coach aren't open yet…". The gate has no trial line. The subscription summary shows only once billing opens. The §47 note gives app copy for the Welcome, setup and paywall screens. |
| C-M11 | ECTA s43 details, plus directors | Adapt | As E-M5. Directors and place of registration are flagged as a format extension for when Voltrix is a company. |
| C-M12 | Supabase free plan: no backups, and it pauses | Accept | §28 and Privacy say "within 7 days", which is true on both plans. `for-ryan.md` puts the move to Pro before real users. |

### Should-fix

| ID | Finding | Decision | What I did |
|---|---|---|---|
| C-S1 | Client indemnity too wide | Accept | As E-S1. |
| C-S2 | The gate makes people confirm future facts | Accept | Age tick: "I'm 18 or older, and I'll be truthful about myself and my health." The "By ticking the boxes, you confirm…" lead was removed. |
| C-S3 | Trainers' heaviest terms aren't on the gate | Adapt | As E-S9. |
| C-S4 | No licence for other users to share reels | Accept | §11, third paragraph. |
| C-S5 | Coming owner-centre features contradict the Terms | Accept | Verified meaning in §5 (ID plus a current qualification or registration, as the owner migration says), and in §57, "In short" and the gate. End trial early only under §26 (§48). Device and blocklist codes in §26 and Privacy. Maintenance and forced update in §21. |
| C-S6 | Free access ends at once, though §53 promises 30 days | Accept | §53: "you keep it for at least 30 days after we tell you". SHIPS WITH the owner switch setting an end date. |
| C-S7 | Calendar link: who is responsible | Accept | §17, including the first name, last initial and place facts. |
| C-S8 | "Keep your own copy" with no way to make one | Accept | §21 offers a free copy on request. Export is BUILD before billing. |
| C-S9 | Save/Share and the version archive aren't built | Accept | As E-S11. |
| C-S10 | Promises rely on email Voltrix can't send | Accept | §18 SHIPS WITH a custom email provider. `for-ryan.md`: until it exists, make no change that needs notice by email. |
| C-S11 | Warnings belong where the risk is | Accept (BUILD) | Lines are given in the §63, §45 and §5 notes. The Health and Safety Notice adds the one-rep-max line. |
| C-S12 | Consent for photos and measurements | Accept | Merged with U-9: one consent in §62. |
| C-S13 | Directory and in-person safety | Accept | §37 (gym, not home), §38 and §66 (meet in public), §26 (hide a trainer while we look into it), and the Community Rules line on reporting under-18 users. |
| C-S14 | Wrong citation | Accept | As E-S15. |
| C-S15 | Trade mark search | Accept | §20 note, the attorney memo and `for-ryan.md`. |
| C-S16 | Nothing on self-harm | Accept | Community Rules bullet with the SADAG helpline, 0800 567 567. |
| C-S17 | Trainers aren't told their details may go to a complainant | Accept | §57 and the Privacy "Who sees what" bullet. |
| C-S18 | Keeping a copy of child sexual abuse material | Accept | §14: "keep a copy locked away only so that we can hand it to the police, and we delete it when they no longer need it". The lawful preservation method goes to the attorney. |
| C-S19 | Lock-screen names and places in reminders | Adapt | §19 says honestly that reminders "may show the other person's name and the place". The "Hide names and places" switch is a later BUILD item. |
| C-S20 | Neutral age screen | Adapt | Kept the tick, because a neutral birth-year question needs a new screen and gives little extra proof. Play target audience is set to 18+ with Restrict Minor Access (store checklist). "Only add clients aged 18 or older" on the Add client sheet is BUILD (§40 note). |
| C-S21 | Acceptances that never reach the server | Accept | Build spec point 10 (24 hours). |
| C-S22 | Rename risky specialties | Adapt | It is product copy, so it is a DECIDE item for Ryan, recommended (§37 note). |
| C-S23 | Add missing items to `for-ryan.md` | Accept | In `for-ryan.md`. |

### Nice to have

| ID | Finding | Decision | What I did |
|---|---|---|---|
| C-N1 | Cooling-off overstated | Accept | §50: "on top of any cooling-off right the law gives you". |
| C-N2 | "The Commission can fine" | Accept | `for-ryan.md` says the National Consumer Tribunal (CPA s112). |
| C-N3 | One name for the Privacy Policy | Accept | "Privacy Policy" everywhere. Renaming the gate row and Settings row is in build spec point 6 and the `privacy-changes.md` code notes. |
| C-N4 | Rules intro absolute | Accept | As E-S5. |
| C-N5 | Hash of the text accepted | Adapt | Recommended `terms_versions` row with SHA-256 (build spec point 9, §29 note). Not claimed in the text until built. |
| C-N6 | One-rep max line | Accept | Health and Safety Notice, "How to lower the risk": "Don't test your one-rep max without your trainer there to spot you." |
| C-N7 | Open Food Facts photo licence | Accept (BUILD) | §63 note, and the Terms legal basis. |
| C-N8 | Download page under a mismatched name | Accept | §8 note: a Voltrix-named page once a domain exists. |

## Compliance and UX review (U)

### Must-fix

| ID | Finding | Decision | What I did |
|---|---|---|---|
| U-1 | The gate is too long and repeats itself, and Coach shows client copy | Adapt | Took Appendix A as one shape for both apps, because the format is fixed: 3 key points, a 6-bullet box (Appendix A's 5 plus the "Trainers:" bullet) and 3 shorter ticks. Removed the repeats, "zero tolerance" and the Privacy confirmation. It is 346 words, against 398 before and 273 to 280 proposed: the trainer bullet and the fuller health tick cost about 70 words. Rejected the per-app `{client, coach}` shape (format fixed). Recording the exact labels shown is a recommended SHA-256 reference (build spec point 9). |
| U-2 | Three workstreams wrote different legal text | Accept | One source (`content-*.mjs` → JSON, TS, Markdown). Merged in: the owner-centre appeal route (30 days; normally 5 business days) in §13, §26 and the Rules; the 24-hour aim; staff access (§27); blocklist codes (§26); maintenance and forced update (§21); round 4 notification facts (§19); Privacy retention lines. One `TERMS_VERSION`. The owner design's own Terms, Rules and Privacy blocks must not be merged as written. |
| U-3 | The built-in email won't reach real users | Accept | SHIPS WITH a custom SMTP provider (§18). Privacy uses an `EMAIL_PROVIDER` constant, "Our email provider" until named. It is a launch blocker in `for-ryan.md`. |
| U-4 | Store blockers: report and block in chat, a filter, a published contact | Accept | The Rules say only what is true now, and stay true later ("wherever else you see Report"; "where you don't see Report, contact us"). BUILD before store submission: Report and Block in chat, calls, profiles and requests, plus the filter. The contact comes from `BUSINESS.email` in Settings > Help. |

### Should-fix

| ID | Finding | Decision | What I did |
|---|---|---|---|
| U-5 | The gate appears before Welcome | Accept | Build spec point 1. |
| U-6 | No "What's changed" gate | Adapt | Deferred. The format has no field for it, and version 1 has nothing to compare against. The §30 note and build spec point 11 require it before version 2. |
| U-7 | The terms tick makes false confirmations; long decline note | Accept | Tick: "I agree to the Terms of Service and the Community Rules, including the box above." Privacy is a Read-in-full row. The decline note is shortened (the gate already shows "x of 3 ticked."). Sign out and Delete are in build spec point 7. |
| U-8 | Subscribe screen: seven-sentence footnote, no Privacy link | Adapt | A list near the button with "Subscription terms" and "Privacy Policy" links, shown only once billing opens. I kept 7 lines rather than 4, because `SUBSCRIPTION_SUMMARY` is the ECTA s43 key-facts list (full price, no commission, opt-in price changes). The plan name, trial date and price line come from the screen. |
| U-9 | No consent for weight, photos, check-ins or food diary | Accept | §62: one consent before the first of any of them, withdrawal deletes. Privacy matches. SHIPS WITH the consent sheet (title, tick, Continue and Not now; version and time recorded). |
| U-10 | Trainers' notes record health details without consent | Accept | §43 paragraph 2. BUILD: new placeholder text. |
| U-11 | No record of what clients agreed to share | Accept (BUILD) | §40 note: store the consent wording version and time with each accepted invite. |
| U-12 | §12 "only" contradicts §16 and §27 | Accept | As C-M2. |
| U-13 | Notification wording out of date | Accept | As C-M3. |
| U-14 | The location sent to us isn't disclosed | Accept | §66 and the Privacy line. |
| U-15 | Apple 5.1.1(i): equal protection | Accept | Privacy "Other companies" intro uses the review's wording. |
| U-16 | Regulator contact only a website | Accept | Privacy: website, complaints email and both phone numbers. §32: website and phone numbers. |
| U-17 | Email kept after deletion not disclosed | Accept | Privacy, §28 and §29. |
| U-18 | "Health check" against "Health form" | Accept | "Health form" everywhere. The Notice heading is "Your health form is a guide, not a clearance". |
| U-19 | Long Important sentences | Accept | §26 and §55 are lists. §3 is split. |
| U-20 | Seven "Being set up" rows | Accept | One null-state line, and a release-build check. |
| U-21 | Free access ends at once | Accept | As C-S6. |
| U-22 | Point-of-use warnings | Accept (BUILD) | As C-S11, plus the Trainers list footnote (E-S18). |
| U-23 | Store billing rules missing from `for-ryan.md` | Accept | In `for-ryan.md`. §47 already allows all three routes. |
| U-24 | Apple expects health apps from a legal entity | Accept | In `for-ryan.md` (register the company first; D-U-N-S). |
| U-25 | Free Supabase plan | Accept | As C-M12. |
| U-26 | No store-listing checklist | Accept | In `for-ryan.md`. |
| U-27 | Deletion flow misses two store requirements | Accept | §28 note: the subscription warning with Manage subscription above Delete, and "Your account has been deleted." |

### Nice to have

| ID | Finding | Decision | What I did |
|---|---|---|---|
| U-N1 | Too many Important boxes | Accept | §47 is not Important. §41 keeps only the trainer's duty, and the operator promises are plain text in §42. The Terms have 16 boxes, down from 17. The other boxes are all s49 terms. |
| U-N2 | Show each reader their own part first | Adapt (BUILD) | Collapsing Parts B and C, and a contents list, are renderer work, so they are a later build item. The text already says which part applies to whom. |
| U-N3 | "We've kept it short on purpose" | Accept | "The most important part comes first." |
| U-N4 | Jargon | Accept | §11 ("not exclusive, which means…"), §9 ("take their code apart"), §42 ("a business that handles information for someone else"). "Objectionable" stays only in the Apple-facing sentence. |
| U-N5 | Privacy "Your rights" | Accept | "who has had access to it"; "legal or similarly serious effects"; the automatic-hide sentence. |
| U-N6 | "Run by Voltrix (Pty) Ltd" duplication | Accept | `{BUSINESS.name ?? 'Voltrix'} is responsible…` |
| U-N7 | "Privacy Policy" everywhere | Accept | As C-N3. |
| U-N8 | Gate header | Accept | Build spec point 8: "Version 11 October 2026". |
| U-N9 | §60 awkward sentence | Accept | "The app shows the latest time you can cancel in the app." |
| U-N10 | Two-step sign-in | Accept | In `for-ryan.md`. |
| U-N11 | Breach help for trainers | Accept | §42 last promise. |
| U-N12 | Trainers list opt-out switch | Adapt (BUILD) | §37 note. Today, removing the business name or location is the way out, and §37 says how. |
| U-N13 | Privacy profile line incomplete | Accept | Years of experience and taking clients added. |
| U-N14 | `for-ryan.md` opens with a "This week" list | Accept | Done. |

## Rejected outright

None of the findings was rejected outright. The adaptations that reject a specific mechanism, each for the reason given above, are:
- the per-app gate shape (U-1);
- a 4th tick (E-S9, C-S3);
- adding `BUSINESS` fields now (E-M5, C-M11);
- a "What's changed" field in version 1 (U-6);
- read-only access for lapsed trainers (E-S14);
- a neutral birth-year screen (C-S20);
- "we keep a note of when and why" (C-M2);
- a text-free chat push in place of the switch (E-S16);
- counting retention from the last event (E-N6).
