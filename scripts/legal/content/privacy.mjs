// The Privacy Policy: how Voltrix uses people's information, in plain words. Both apps show it, in Settings and
// in the reader the acceptance screen, sign-up and Help open (components/privacy-policy.tsx), and the website
// runs the same component. Trainers and clients read the same text. Health information is special personal
// information under POPIA, so it gets its own lines.
//
// Every line is true for the build that carries it. A feature that is built but switched off is worded so the
// line is true before and after it is switched on ("if you turn on notifications"). What a line will say once
// something not built yet ships is in its flag, never in the app text.
//
// - sections: a title, an optional intro (the line before the list), the points, optional after (lines under
//   the list that don't continue its intro) and contact: true (the section ends with the contact line).
// - A point is plain text, or { text, basis, flag } to give the attorney a note on that one line.
// - basis and flag, on a section or a point, appear only in the attorney's copy (out/privacy-policy.md).
// - responsible: the "Who is responsible" section. Its first sentences are filled in from BUSINESS: {name},
//   {registration}, {address} and {informationOfficer} are the only placeholders, each only in its own
//   sentence, and a sentence whose detail is empty is left out. Each regulatorLines line shows on its own.

export const privacy = {
  title: 'Privacy Policy',
  intro: [
    'Voltrix and Voltrix Coach keep what you put in them so the apps work for you and the people you train with. This Privacy Policy says what we keep, why, who sees it, how long we keep it, and how to change or remove it.',
  ],
  sections: [
    {
      title: 'What Voltrix keeps',
      intro: 'What you, the people you train with, and the apps themselves put in Voltrix:',
      points: [
        'Your account: your name, email address and password. Your password is stored scrambled, so nobody at Voltrix can read it.',
        "Your profile: your photo and time zone and, for trainers, your business name, specialties, bio, city, years of experience, whether you're taking clients, rough location (to about 1 km) and prices.",
        'What a trainer adds about you: if a trainer adds you as a client, the name, email address, phone number, goal and notes they type in. This comes from your trainer, not from you.',
        'Sessions: when and where they are, notes, and the times you ask for or book. For trainers, also prices, packs and whether each was paid.',
        'Asking a trainer to train you: the note and phone number you choose to send.',
        "Chats: the messages and photos you send, and who called whom, whether it was a voice or video call, and when it started and ended. Calls aren't recorded.",
        'Workouts: your plan, the workouts you log, and the sets and weights in them.',
        'Progress: weight, measurements, check-ins and habits.',
        {
          text: "Steps from your phone (Android): if you turn on “Count my steps automatically”, Voltrix reads your daily step total from Health Connect on your phone, and nothing else from Health Connect. It reads only while the app is open: the last 30 days when you turn it on, then the last 7 days each time. Voltrix saves each day's total with your habits on its servers (Supabase), with when your phone last sent it, and shows it to you and to the trainers you are linked to, with your other habits. It is never used for advertising, never sold, and never shared with anyone else. Step counts are health information, which South Africa's Protection of Personal Information Act treats as special personal information: Voltrix reads them only with your consent, which you give on the screen before Health Connect's own permission screen. You can stop at any time in Settings, Health, or in Health Connect itself; stopping keeps the steps already saved, which you can delete with your account.",
          flag: "Train H (package H1, added at Train H's merge step, version unchanged). FOR THE ATTORNEY'S REVIEW: the POPIA wording, that daily step totals are health information and so special personal information, and that consent is the basis, is the developers' reading, not checked with a lawyer; so is the choice to keep version 2026-10-13 (the line is worded “if you turn on”, so it is true for everyone who never does, steps typed by hand were already kept as habits, and the app asks for consent on its own screen before anything is read). If it is a change that matters, it ships with a new version and What's changed instead, and the steps should then also be named under Why we keep it with the other health information. Source: apps/client/src/lib/health (health-connect.ts reads only the Steps type, aggregated per local day with COUNT_TOTAL; sync.ts reads when the app starts or comes to the front, when Habits opens, on pull to refresh and after permission is given, never in the background; days.ts: 30 days at the first sync, 7 after), components/health-consent-sheet.tsx (the consent screen before Health Connect's), app/(app)/settings/health.tsx (Stop counting automatically clears the phone's preference and revokes the permission, keeping saved days), supabase/migrations/20261217140000_health_steps.sql (habit_days.steps with steps_source and steps_synced_at; client_habits returns them to a linked trainer). Android only: the iPhone and web builds never read health data. client_habits (the migration) also sends a linked trainer each day's steps_source and steps_synced_at; Voltrix Coach shows the source from package H4, and Who sees what then gains a line that the trainer sees whether a day's total came from the phone (wording held back until that build carries it). Version 2026-10-13 stays until Release C's own legal update before launch: the attorney's review, where the Terms' sections 1 and 15 and the address for service are already flagged, sets the new version and What's changed; nobody on the live apps sees this paragraph before then, because it ships with Release C.",
        },
        'Photos: progress photos, and the stories, reels and posts you share.',
        'Nutrition: your food diary and the foods you save.',
        'Health form: your answers to the health questions, anything else you add, an emergency contact and your typed name.',
        "Doctor's OK: if your trainer records that your doctor said training is fine, the date they recorded.",
        'Calendar link: if you turn it on, a private link that lets your calendar app show your sessions.',
        'Safety: the stories, reels, comments and people you report, why, and any note you add; the people you block; if you are reported, a copy of what was reported; and our warnings, removals, suspensions and blocks, and the messages we send you about them.',
        "Your settings: appearance, units and how long before a session you're reminded. The reminders themselves, and the rest timer, are set on your phone.",
        "Your phones: a coded version of an id the app makes and of your phone's own id for the app, the phone's model, system and app version, and when it was first and last used. We use these to keep Voltrix safe, for example to stop someone we suspended from making a new account. We can't turn the codes back into the ids, and we never collect your IMEI or advertising id.",
        {
          text: "Phone notifications: if you allow them, a code from Google or Apple that lets Voltrix reach your phone, which app it is for, the phone's time zone, and what you chose in Settings, Notifications. A short record of each notification sent (what it was about, and whether it arrived) is kept for 2 days.",
          flag: "R9 (B+1): 'or Apple' added. True before and after package R10 (iPhone notifications straight from send-push through Apple, design-reach 2.13), merged into B+1: an iPhone build registers its Apple token once the person allows notifications (`apps/*/src/lib/push.ts`, buildCanPush; config/push.js sets extra.pushReadyIos), into the same table as Google's codes (public.push_devices, platform 'ios', supabase/migrations/20261012090000_round4_notifications.sql), removed by the same rules (Where it's kept). Builds before B+1 never register an iPhone, so with them only Google's codes are kept.",
        },
        'Our agreement: each time you accept our Terms, the version, the date and time, which app, whether you used Android, an iPhone or the web, and the boxes you ticked.',
        "For trainers: when your free trial or free period ends, your plan status, any free access we gave you, any Verified badge with what we checked, whether we've hidden you from the Trainers list, and whether ghost mode and Show my free and booked times are on. No card details are taken. Once card payments open, they will be kept by Google, Apple or our payment provider, never by Voltrix.",
        'Messages you send us, such as questions, complaints and requests.',
      ],
    },
    {
      title: 'Why we keep it',
      points: [
        "To run the apps for you and the people you train with, as our Terms describe. You need to give your name, email address and a password to have an account. Everything else is your choice, but a part of the app won't work without what it needs.",
        "Your health information, only with your permission: your health form, weight, measurements, progress photos, check-ins and food diary. You give it by signing and saving your health form, and by choosing to add the others. You don't have to, but your trainer may not be able to train you safely without them. You can remove your health form and delete those entries at any time, or ask us to delete them all.",
        'To keep Voltrix safe: to stop misuse, deal with reports, enforce our Terms and protect people, including stopping someone we suspended from coming back.',
        'To show what was agreed, and to deal with complaints and legal claims.',
        "Because the law requires it, for example a court order, and tax records for trainers' subscriptions once card payments open.",
        "Marketing, such as news and offers from Voltrix, only if you say yes. You can say no at any time, and every message tells you how. Account emails, reminders, notifications about your messages, calls and bookings, and our messages about your account aren't marketing.",
      ],
    },
    {
      title: 'Who sees what',
      points: [
        'Every trainer who coaches you, only while they coach you: your food diary, workouts, progress and progress photos, check-ins, habits, your health form if you filled it in, your sessions with them and your chats with them.',
        'Your health form: in the apps, only the trainers who coach you, and only while they do. Their updates in Voltrix Coach say only that you filled it in, changed it or removed it, never your answers. It is never in a calendar link or anything another client sees.',
        "When you leave a trainer, or delete your account, the trainer keeps their own record of training you: your name and the email address and phone number they have for you, your goal and their notes, any date they recorded for your doctor's OK, your sessions with them (with any note you wrote when booking), what was paid or owed, and their updates about you. They no longer see anything you log.",
        "Money: prices, packs and payments are a trainer's own record. Clients see how many sessions are left on a pack, never prices or payments.",
        'Asking a trainer: they see your name, photo, and the note and number you send while your request waits. If you withdraw it or they say no, your note and number are removed. They see your email only once they accept.',
        "Your stories, reels, comments and likes: everyone signed in to Voltrix or Voltrix Coach, except people you've blocked or who have blocked you. Anyone with the web link to a photo or video in a story, reel or profile picture can open it without signing in, and people can share reels outside Voltrix or save them.",
        "Trainers' profiles (name, business, photo, specialties, bio, city, years of experience, whether they're taking clients, any Verified badge and how far away they are): people looking for a trainer, and everyone who sees their posts. Ghost mode hides a trainer from the Trainers list and search: only their own clients can then find them or open their profile, though their name and photo still show on their stories and reels.",
        "A trainer's week: their working hours and when they're booked or free, up to 4 weeks ahead, never who a session is with or anything else about it. Their own clients see it, and so do people looking at their profile in the Trainers list, unless the trainer turns off Show my free and booked times in Settings. If you train with them, your sessions show there only as booked time.",
        'A trainer who has your email address can see whether you have a Voltrix account.',
        "Finding a trainer near you: if you sort trainers by distance, your phone sends your rough location (to about 1 km) to work out the distances. We use it only for that and don't keep it.",
        "Your calendar link: anyone who has the link sees your session times and places. A trainer's link shows each client's first name and last initial, and the names of blocked-off time. It never has notes, prices, payments, phone numbers, email addresses or health answers. Once you add it to Google Calendar, Apple Calendar or Outlook, that company keeps a copy too.",
        "Calls go straight between the two phones when they can, and each phone sees the other's internet (IP) address. To connect them, the phones also use Google's connection servers, which see both addresses but not the call.",
        {
          text: "If two phones can't reach each other directly, as happens on some mobile networks, a call may go through Cloudflare's call relay instead. It stays encrypted end to end, so only the two phones can hear and see it. Each phone may also contact the relay as a call starts. Cloudflare sees the phones' internet addresses and when they use the relay, never the call itself.",
          flag: "R9 (B+1). SHIPS WITH package T1 (branch b1-calls; branch release-b-calls merges it into Release B), merged in the same release or earlier: without T1 there is no relay, and these two lines and the calls line under Other companies must go back to the version before R9 (history/release-b1-privacy-changes.json). Source, on b1-calls: supabase/functions/turn-credentials/handler.ts gives a relay pass that lasts 4 hours only to one of the two people on a ringing or accepted call, asks Cloudflare for it with nothing but how long it should last (never who is calling), keeps its rate limit in memory and never logs the key, the token or a pass; `apps/*/src/lib/calls.ts` (iceServersFor) asks for the pass once per call, adds it to Google's STUN servers and never stores it; `apps/*/src/lib/call-page.ts` opens the connection with the standard setting, so each phone reserves an address on the relay as a call starts (hence 'may also contact the relay'), and sound and video go through the relay only when no direct path works, still encrypted end to end by WebRTC (DTLS-SRTP). Switched off until Ryan adds the TURN_KEY_ID and TURN_KEY_API_TOKEN secrets in Supabase: until then the function answers with no relay and calls connect directly as before, which 'may' keeps true. Cloudflare Realtime TURN answers from Cloudflare's network around the world. RYAN: add the two secrets only once this text is live (the B+1 builds and getvoltrix.app/privacy): the Release B text says calls go straight between the two phones and names no relay.",
        },
        "People who work for Voltrix, starting with the owner: they see each account's name, email address and any phone number it gave us, its public profile and posts, reports and suspensions about it, and the phones it's used on (model, system, app version, when they were last used, and whether another account uses the same phone, never the ids), and for trainers the plan and number of clients. Through our hosting company's dashboard, the owner can also reach everything else stored in Voltrix. They look at chats, health forms, progress or food diaries only to help you when you ask, to keep Voltrix safe and working, to deal with a serious report, a complaint or a legal claim, or when the law requires it. Everyone who works for Voltrix must keep information confidential.",
        'If you report someone, or something they posted, only people who work for Voltrix see that it was you.',
        "If a client or a regulator has a complaint or claim about a trainer, we may give them the trainer's name, business name and contact details, where the law allows.",
        'The police, courts and regulators, when the law requires it. We report child sexual abuse material to the police and the Film and Publication Board.',
        "Voltrix doesn't sell your information, use it for advertising, or use your health or fitness information for marketing.",
      ],
    },
    {
      title: 'Other companies that help run Voltrix',
      intro:
        'Companies that store or send your information for us do so under written agreements that require them to protect it, giving it the same or equal protection as this page describes. Services you choose to use follow their own privacy policies. Each gets only what it needs:',
      points: [
        "Supabase hosts the apps and stores everything, in Frankfurt, Germany, under a written data processing agreement. Supabase's contracting company is in Singapore.",
        {
          text: 'Supabase also sends our account emails, such as sign-up confirmations and password resets. It gets your email address. It may send them through our email provider, Resend, which then gets your email address and what the email says, and may handle them outside South Africa.',
          flag: "R9 (B+1). Worded 'may', so it is true before and after Ryan's B+1 step that sets Resend as the custom SMTP server in Supabase Auth (design-reach 5.6: domain auth.getvoltrix.app, region Ireland, eu-west-1), done before anyone outside the project team signs up. Before it, Supabase's own sender sends account emails and delivers only to members of the project team; after it, every account email goes through Resend. Package R4 (branch b1-email-codes, merged into B+1) adds a Send Email Hook, supabase/functions/send-email/handler.ts, that also sends through Resend's API, off until its secrets exist and the hook is turned on: the sentence covers it too. The design chose Resend and left the final say to Ryan; it stands. If Ryan picks another provider, change the name here, in the history and in store/data-safety.md before release. Terms section {{ref:thirdparty}} says Supabase sends our account emails, which stays true: name Resend there at the next Terms version. RYAN: this page promises a written agreement with every company that handles information for us; Resend's data processing addendum must be in place (Resend, Settings, Legal) before the switch, and the switch comes once this text is live (the B+1 builds and getvoltrix.app/privacy), because the Release B text names no email provider.",
        },
        {
          text: "Google's connection servers, and Cloudflare's call relay when a call needs it, help connect calls (see Who sees what). They may do this outside South Africa.",
          flag: "R9 (B+1). SHIPS WITH package T1, as in Who sees what. RYAN: Cloudflare's data processing addendum is part of its self-serve terms; check it covers the account (Cloudflare dashboard, Manage Account, Configurations, or its Legal page).",
        },
        {
          text: "If you turn on notifications, the ones our servers send are delivered by Google's Firebase Cloud Messaging on an Android phone and by Apple's Push Notification service on an iPhone. They handle them only to deliver them, possibly outside South Africa (for example in the United States). So a notification says only who it's from, what happened and when: never health form or check-in answers, notes, prices, payments, places, phone numbers or email addresses. Message text shows unless you turn it off in Settings, Notifications, and your phone's own settings decide whether it shows on the lock screen.",
          flag: "R9 (B+1): Apple's Push Notification service named. Package R10, merged into B+1, sends the same notification text straight to Apple (supabase/functions/send-push/apns.ts, design-reach 2.13), and the rules on what a notification may say apply to both. It is off until Ryan adds the APNS_KEY_P8, APNS_KEY_ID and APNS_TEAM_ID secrets: until then send-push sends nothing to Apple (an iPhone's notification ends as not_set_up), so Apple receives nothing, which 'If you turn on notifications' keeps true. Terms section {{ref:notices}} still names only Firebase on Android, which stays true: add Apple there and in section {{ref:thirdparty}} at the next Terms version.",
        },
        "Open Food Facts, in France: the barcodes and food names you search for, with your phone's internet address. Never your name or account.",
        "Your phone's map service (Google on Android, Apple on iPhone): a trainer's rounded location, to find the name of their town.",
        {
          text: 'Services you choose: WhatsApp, for invites trainers send from their own WhatsApp; your calendar app, if you add your calendar link; and the apps you choose to share a reel to.',
          flag: 'Unchanged in R9. WhatsApp reminders from Voltrix (release C, packages R5 to R7, through Meta\'s WhatsApp Business Platform) aren\'t built, so nothing about them is in the app text: every line must be true for the build that carries it. DRAFT for the release that ships them (design-reach 1.8), under Other companies: "If you turn on session reminders on WhatsApp, Meta, which runs WhatsApp, delivers them for us. It gets your WhatsApp number, taken from the message you send us to turn them on, and what each reminder says, and may handle them outside South Africa. Tap Stop reminders, or send STOP, to stop them." Under What Voltrix keeps: "WhatsApp reminders: if you turn them on, your WhatsApp number, which trainers\' reminders you get, when you turned them on or off, and a record of each message, kept for 90 days." Meta acts as a processor under the WhatsApp Business Data Processing Terms; store the messages in South Africa where Meta offers it (design-reach 1.8). A new kind of message, and a number taken from WhatsApp: treat that release\'s change as one that matters (a new version).',
        },
        "Google Play and Apple's App Store, if you download the apps or subscribe through them, and our payment provider once card payments start.",
        {
          text: "If you install Voltrix from Google Play through an invite link, Google Play tells the app the invite code, and the invite page's language if one was picked, so the app can show you the invite. The link holds nothing else about you.",
          flag: "R9 (B+1), the sentence design-reach 3.7 asks for. Source: site/src/invite.js (playLink adds `referrer=invite=<code>&l=<language>` to the Google Play link, the language only when one was picked: by the link itself (`?l=`, the trainer's message language) or by the visitor with the page's language button, never the browser's own setting; and only once site/config.json has the app's playUrl; today it is null, so no such link exists yet). Package R3 reads it (apps/client/src/lib/install-referrer.ts: expo-application's getInstallReferrerAsync, Android only, only in the first 30 days after the install, and only until Google Play has answered once; a phone without Google Play is never asked again). It takes only the code and the language out of the text (lib/invite-link.ts inviteFromReferrer) and keeps them on the phone as the waiting invite (lib/pending-invite.ts: removed once the invite is answered or put away, and after 30 days), which Home opens as if the code had been typed. Nothing from it leaves the phone until Voltrix checks the code with invite_by_code, as it does a typed code. The same waiting invite holds the code and language from an invite link opened in the app, or a pasted code. 'Voltrix' is the client app: invite links are for clients.",
        },
        "GitHub hosts our app downloads for now. It doesn't receive your account information.",
        {
          text: "If you visit our website, getvoltrix.app, open an invite link, or use Voltrix or Voltrix Coach on the web (app.getvoltrix.app and coach.getvoltrix.app), Cloudflare, which hosts them, sees your internet (IP) address, your browser and the page you open, including the code in an invite link. It uses them to show you the page and keep the sites safe. The website has no cookies, ads or trackers, and the invite page doesn't send the code to us. On the web, the apps keep your sign-in in your browser's storage until you sign out, as the phone apps do on your phone.",
          flag: 'R9 (B+1). Worded “If you visit”, so it is true before the site is published and after. Source: site/ (site/build.mjs; .github/workflows/site-deploy.yml publishes it to Cloudflare Pages once the CLOUDFLARE_API_TOKEN secret and CLOUDFLARE_ACCOUNT_ID exist); site/_headers (a Content-Security-Policy that allows only the site itself, Referrer-Policy no-referrer, invite pages not indexed); site/src/invite.js (reads the code from the address and shows it: no cookies, no storage, no analytics, no requests to anyone else, never asks a server whether a code exists). Cloudflare Web Analytics stays off (design-reach 3.7), and so do Cloudflare features that set a cookie on visitors, such as Bot Fight Mode and challenge pages. Turning one on needs this line changed first. The web apps: package R1 (merged into B+1) publishes Voltrix at app.getvoltrix.app and Voltrix Coach at coach.getvoltrix.app on Cloudflare Pages (.github/workflows/web-deploy.yml, once the same Cloudflare secret and account ID exist and Ryan adds the two addresses), so the line names them, worded “or use”, true before they are published and after. On the web, supabase-js keeps the sign-in in the browser’s localStorage (apps/*/src/lib/supabase.ts), next to the app’s own settings, its device id (lib/device.web.ts), a copy of the person’s own profile so the app opens without signal (lib/profile-copy.ts) and, in Voltrix, a trainer’s invite waiting to be answered (lib/pending-invite.ts, package R3: the code and the invite page’s language from an invite link or a paste, removed once the invite is answered or put away, and after 30 days); signing out forgets the sign-in and the profile copies (lib/auth.tsx signOut), as on a phone. The web apps’ code sets no cookies, and their service worker (apps/*/public/sw.js) keeps nothing: it only shows a No connection page when a page can’t load. The website shows this same page at getvoltrix.app/privacy.',
        },
      ],
    },
    {
      title: "Where it's kept, and for how long",
      points: [
        "Your information is stored outside South Africa, in Frankfurt, Germany, where the European Union's data protection law (the GDPR) protects it. Some of the companies above may handle what they need in other countries. We send information abroad only when the company receiving it is bound by law or a written agreement to protect it in a way substantially similar to South Africa's law, or when it's needed to provide the service you asked for.",
        'Your information stays while your account is open.',
        'Updates in the apps are cleared after 90 days, the next time you open the app.',
        "When you delete your account, we delete your profile and what you added, apart from a trainer's own record of training you (above) and copies other people already have, such as chat photos you sent or reels they saved. If a technical problem leaves a file behind, we delete it as soon as we find it. Your phones' codes go with your account.",
        'After you delete your account, we keep a short record of the Terms you accepted, with the email address the account had, for 3 years in case of a legal claim, or longer while a complaint, dispute or claim is open (we mark the record so it is kept) or the law still allows one. Then we remove anything in it that could identify you.',
        "Reports lose their details, including any note and the copy of what was reported, a year after they are decided. The people you block are forgotten when either account is deleted. Suspensions, and our blocks on phones, email addresses and numbers, are kept while they last, even if the account is deleted, so a suspended person can't come back by deleting their account. Afterwards, blocks lose their codes after 30 days, and a suspension's details are removed after 3 years. A record of what people who work for Voltrix did is kept for 3 years, then made anonymous. Messages from Voltrix in the app lose their words a year after we send them.",
        "A phone's notification code is removed when you sign out on it, when you delete your account, and after 9 months without opening the app.",
        "Once card payments open, trainers' billing records will be kept for 5 years, because tax law requires it.",
        "Copies in our hosting company's backups and logs are deleted automatically within 7 days.",
        'Voltrix is only for people aged 18 or older. If we learn that someone younger has an account, we close it and delete their information, apart from our record of what they told us when they signed up.',
      ],
    },
    {
      title: 'Your rights',
      intro: 'You can ask us, free of charge and in any way that suits you, to:',
      points: [
        'tell you whether we hold information about you, give you a copy of it, and tell you who has had access to it',
        "correct or delete information that is wrong, out of date, incomplete or misleading, or that we shouldn't have or no longer need",
        'stop using your information in a particular way, if you object to it',
        'stop sending you marketing, at any time',
        "stop using your health information and delete it, because you take back your permission (this doesn't undo what was done before)",
      ],
      after: [
        "We'll answer within 30 days and confirm what we did. If your account is suspended, you can still ask us for a copy of your information, or for it to be deleted, by email.",
        "We don't make decisions about you by computer alone that have legal or similarly serious effects. When several people report a story, reel or comment, it is hidden automatically until we look at it. A sign-up or sign-in is refused automatically only on a phone, email address or number that a person at Voltrix blocked.",
        'You can also complain to the Information Regulator (details below).',
      ],
      contact: true,
    },
    {
      title: 'Changing or removing things',
      points: [
        'Most of what you add can be changed or deleted where you added it: your profile, workouts, progress, photos, check-ins, habits, posts and messages.',
        'Change or remove your health form any time. Your trainers stop seeing it at once.',
        'Take back your permission for health information by removing your health form and deleting those entries, or ask us to delete them all.',
        'Withdraw a request to a trainer while it waits. They no longer have your note or number.',
        'Leave your trainer in Settings. From then on they no longer see what you log.',
        'Make a new calendar link or turn it off in Settings. The old link stops working at once.',
        'Trainers: turn on ghost mode, or turn off Show my free and booked times, in Settings.',
        "Choose which notifications come, hide message text, set quiet hours and choose your session reminders in Settings, Notifications. Turn notifications off completely in your phone's settings.",
        'Delete your account in Settings. A trainer who deletes their account removes their clients, calendar, workouts and money records too.',
        "Can't get into the app? Ask us to delete your account.",
      ],
      contact: true,
    },
    {
      title: 'Keeping it safe',
      points: [
        'Everything travels encrypted between your phone and Voltrix.',
        "The database checks every request, so each person reaches only what they're allowed to see.",
        "We check new accounts, sign-ins and changes of email address or phone number against the email addresses, phone numbers and phones we've blocked, using codes that can't be turned back into the details.",
        'Face ID and fingerprint unlock happen on your phone. Voltrix never receives your face or fingerprint.',
        "If we believe someone has got into your information without permission, we'll tell the Information Regulator and you as soon as we reasonably can, and explain what you can do to protect yourself.",
      ],
    },
    {
      title: 'Changes to this page',
      points: [
        'When we change this page in a way that matters, we tell you in the app before the change takes effect, and the app asks you to accept the new version. If something new needs your permission, we ask for it again.',
      ],
    },
  ],
  responsible: {
    title: 'Who is responsible',
    who: '{name} is responsible for your information in Voltrix and Voltrix Coach.',
    whoRegistered:
      '{name}, registration number {registration}, is responsible for your information in Voltrix and Voltrix Coach.',
    address: 'Our address is {address}.',
    officer: 'Our Information Officer is {informationOfficer}.',
    ask: 'To ask what we keep about you, to have something corrected or removed, to take back your permission or to complain, contact us. To ask for records under the Promotion of Access to Information Act, contact us the same way.',
    trainers:
      'Trainers: for the client records you keep in Voltrix Coach, you are responsible for following the Protection of Personal Information Act, and we store them for you, as our Terms explain.',
    regulator: "You can also complain to South Africa's Information Regulator:",
    regulatorLines: [
      'inforegulator.org.za',
      'POPIAComplaints@inforegulator.org.za',
      '010 023 5200 or toll-free 0800 017 160',
    ],
  },
};
