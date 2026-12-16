// Terms of Service: the text both apps show, and the attorney's notes. Change a sentence here, then run
// `node scripts/legal/build.mjs` (scripts/legal/README.md says when a change needs a new TERMS_VERSION).
// Straight apostrophes become ’ in the build. Each block:
// - key: names the section for {{ref:key}} cross-references, which the build turns into its section number.
// - num: false for "In short" and the part headers (no section number).
// - important: true puts the block in a highlighted Important box (CPA s49).
// - contact: true ends the block with the contact line from BUSINESS.
// - basis: legal basis, shown only in the Markdown for the attorney.
// - flag: what must be built, decided or confirmed. Markdown only.
//   SHIPS WITH = must be true in the same build that ships this text, or the sentence is untrue.

export const terms = {
  id: 'terms',
  title: 'Terms of Service',
  intro: [
    'These Terms of Service are the agreement between you and us, the business that runs Voltrix. They apply to both of our apps: Voltrix Coach, for personal trainers, and the Voltrix app, for the people they train.',
    'Part A applies to everyone. Part B applies to trainers. Part C applies to clients. The Health and Safety Notice and the Community Rules are part of this agreement too. Our Privacy Policy explains how we handle personal information.',
    'Some sections are shown in a highlighted Important box. They limit what we are responsible for, ask you to accept a risk or cover a cost, or ask you to confirm a fact. South African law asks us to point these out, so please read them with care.',
  ],
  blocks: [
    {
      key: 'summary',
      num: false,
      title: 'In short',
      points: [
        'Voltrix is software. It helps trainers run their business and helps clients train with them. We are not a trainer, gym, doctor or dietitian.',
        "Trainers are independent businesses. Each trainer is responsible for their own sessions, advice, prices, qualifications and insurance. Unless a trainer's profile shows a Verified badge, we haven't checked anything about them.",
        'No money passes through Voltrix between clients and trainers. Clients pay their trainer directly and never pay us. Only trainers pay us, for a Voltrix Coach subscription.',
        'Exercise and changes to what you eat can cause injury, illness and, in rare cases, death. Please read the Health and Safety Notice.',
        'Stories and reels can be seen by everyone using Voltrix, and can be shared outside it. We have zero tolerance for objectionable content and abusive users. We decide who can use Voltrix: we may warn, suspend or close any account, and block the phones, email addresses and numbers it used, as section {{ref:suspend}} explains.',
        "Until card payments open, trainers use Voltrix Coach free, in 14-day free periods they start themselves. No card is taken and nothing is charged. Before we ever charge for it, we'll show the price and ask for agreement first.",
        "Some sections limit what we are responsible for. They are in highlighted Important boxes. They never take away rights that South African law says can't be taken away, and you can always complain to a regulator or go to court.",
      ],
      basis:
        'CPA s22 (plain language; summary as an aid to reading), s49(4)(a) (key terms surfaced up front). Last point: CPA s4(4)(b) and Tourvest v Murti [2026] ZASCA 8 para 50 (a reader told that "nothing takes away your rights" could expect no exclusion at all, so the summary now says the opposite, accurately).',
    },
    {
      key: 'partA',
      num: false,
      title: 'Part A. For everyone',
      paragraphs: ['This part applies to everyone who uses Voltrix, trainers and clients alike.'],
    },
    {
      key: 'who',
      contact: true,
      title: 'Who we are',
      paragraphs: [
        'Voltrix is run by the business named under Business details at the top of these Terms. Business details give our legal status, our registration number and our physical address, which is where we accept legal documents. How to contact us is shown at the end of this section.',
        "That business is a private company, and it is who you have this agreement with. If you accepted an earlier version of these Terms, your agreement was with Voltrix's founder, who ran Voltrix as a sole proprietor. Section {{ref:transfer}} explains how it moves to the company.",
        "We don't belong to any industry body, and we haven't signed up to any code of conduct. If that changes, we will say so here.",
      ],
      basis:
        'ECTA s43(1)(a)-(g) (full name, legal status, physical address, phone, website, email, memberships, codes, registration number, office bearers and place of registration for a company, address for service), s43(3)-(4) (without them a consumer may cancel within 14 days for a full refund); Apple custom EULA minimum term 8; CPA reg 9(2) if Voltrix is an intermediary.',
      flag: "SHIPS WITH (before anyone outside a named test group sees the gate): BUSINESS filled in. Since 12 October 2026 BUSINESS has the company's name (Voltrix (Pty) Ltd; CIPC changed it that evening from the number name K2026807973 (South Africa) (Pty) Ltd), registration number 2026/807973/07 and Information Officer (Ryan van Antwerp, the only director). The registered office is withheld since 16 December 2026 (Ryan's decision: it is his home and is never shown); an address for service that is not his home, filed at CIPC, goes in before public launch. The email (hello@getvoltrix.app) and the website (getvoltrix.app) were filled in on 16 December 2026, once each one worked; the phone stays null until Voltrix has a business number. The Business details card and every contact line read them. The registration number didn't change with the name, so the rename doesn't move the agreement. Add office bearers and place of registration (ECTA s43(1)(f)) now that Voltrix is a company. The Android workflow warns on a test-group build, and refuses a build marked for people outside the test group (its \"public\" switch), while name, address or email is empty. The repository is public, so the test downloads are public too: share their links only with the named test group until then. While the registered office is withheld, the second sentence above (Business details give \"our physical address, which is where we accept legal documents\") is not true yet: the card shows no address. It becomes true when the address for service is filled in, before public launch. Ryan and the attorney decide whether to keep the sentence until then or reword it now (README, \"When a change is material\"); section {{ref:takedown}} has the same gap.",
    },
    {
      key: 'words',
      title: 'Words we use',
      points: [
        'Voltrix means our service: Voltrix Coach, the Voltrix app and their web versions.',
        'We, us and our mean the business that runs Voltrix, named in Business details (section {{ref:who}}).',
        'You means the person using Voltrix under these Terms.',
        'Voltrix Coach is our app for personal trainers. The Voltrix app is our app for the people they train.',
        'A trainer is anyone who uses Voltrix Coach to coach people. A client is anyone who uses the Voltrix app, including to train with a trainer.',
        'Content means anything you put into Voltrix: words, photos, videos, workouts, programs, plans, comments and messages.',
        'Stories and reels are the photos and videos people share with everyone on Voltrix.',
        'A business day is any day except a Saturday, Sunday or South African public holiday.',
        'These Terms means this document together with the Health and Safety Notice and the Community Rules.',
      ],
      basis:
        'CPA s22(2)(a) (consistency: one word for one thing), s4(4)(a) (ambiguity read for the consumer). Voltrix is the service; we/us is the business.',
    },
    {
      key: 'accept',
      contact: true,
      title: 'How you accept these Terms, and getting a copy',
      paragraphs: [
        "Before you create an account or use either app, we ask you to tick three boxes and tap Agree and continue. The boxes confirm that you're 18 or older, that you agree to these Terms and the Community Rules, and that you've read the Health and Safety Notice and accept the risks it describes. You can read each document in full first.",
        "Only you can accept these Terms for yourself. A trainer, partner, parent or friend can't accept them for you, and you can't accept them for anyone else.",
        "You can read these Terms at any time in the app, in Settings under Help. If you'd like a copy of this version or an earlier one, ask us and we'll send it to you free.",
        'We keep a record of each time you accept. Section {{ref:records}} explains what it contains and how long we keep it.',
      ],
      basis:
        'ECTA s11(3) (incorporation by reference: noticeable and accessible), s20(d), s13(5), s22, s24; CPA s49(4)(b) (before the agreement), s49(5), s50(2)(b) (free copy); Tourvest v Murti [2026] ZASCA 8 paras 23, 33-34, 62-66 (the supplier bears the onus; nobody accepts for another adult).',
      flag: 'BUILT: a signed-out acceptance counts only for the sign-up that follows in the same flow (kept in memory, at most 15 minutes) and is never credited to an account at sign-in; any signed-in account without the current server version sees the gate with empty boxes; Help pages for all three documents. BUILD (later): Share/Save on each legal page, and every version published at a stable web address; then this section may say so.',
    },
    {
      key: 'eligibility',
      title: 'Who can use Voltrix',
      important: true,
      paragraphs: [
        'You must be 18 or older to use either app. By ticking the age box, you confirm that you are.',
        'If we learn that someone under 18 has an account, we will close it and delete their information, apart from our record of what they told us when they signed up and anything else the law requires or allows us to keep. Trainers must not invite or add anyone under 18 as a client.',
        "Use your real name and true details, keep them up to date, and have only one account. Each account is for one person. Don't open a new account if we have suspended or closed yours.",
        "Voltrix is meant for people in South Africa. If you use it from another country, you must follow that country's laws, and you may also have rights under them.",
      ],
      basis:
        'CPA s49(1)(d) (acknowledgement of fact), s39(1)(b), s39(2)(a) (a minor who induced the supplier to believe they had capacity); Children\'s Act 38 of 2005 s17; POPIA s1 "child", s34-35, s14(1)(a) (keeping the age record); Prescription Act 68 of 1969 s13(1)(a); Google Play target audience and UGC policies.',
    },
    {
      key: 'role',
      title: "What Voltrix is, and what it isn't",
      important: true,
      paragraphs: [
        'Voltrix is software. Voltrix Coach helps trainers run their business: clients, sessions, programs, plans, messages and records. The Voltrix app helps people train with their trainer, keep track of their progress and find a trainer.',
        "Please understand what we don't do:",
      ],
      points: [
        "We are not a trainer, gym, doctor, dietitian, physiotherapist or biokineticist. Nothing Voltrix itself provides is medical, dietary or treatment advice. Advice from a trainer is the trainer's own.",
        "We don't train anyone, and we don't supervise trainers.",
        "We don't check trainers' identity, qualifications, registrations, insurance, experience or specialties, unless a trainer's profile shows a Verified badge. A Verified badge means only that, when we gave it, we saw the trainer's identity document and a current fitness qualification or registration. It doesn't mean we checked anything else, such as insurance, experience or whether the qualification covers everything they offer, and it doesn't mean we recommend them.",
        "Everything else on a trainer's profile comes from the trainer. Being listed or shown in Voltrix doesn't mean we recommend a trainer.",
        'We are not part of the agreement between a trainer and a client, and no money passes through Voltrix between them.',
        'Voltrix is not an emergency service. In an emergency, call 112 from a cellphone or 10177 for an ambulance.',
      ],
      basis:
        'CPA s49(1)(a), s41 (no overbroad or untrue disclaimer: trainers do give nutrition and training advice through Voltrix, so only Voltrix\'s own content is disclaimed), s4(4)(b), s1 "promote"; Chartaprops 16 v Silberman 2009 (1) SA 265 (SCA) (independent contractors); Google Play Health Content and Services ("not a medical device"); Apple 1.4.1. Verified wording matches private.trainer_flags in the owner-centre migration ("ID and a current fitness qualification or registration").',
      flag: 'Release B: the owner centre gives Verified only after the owner records that he saw the ID and a current qualification or registration (owner_set_verified refuses otherwise), and the badge\'s sheet says what it means. BUILT in Release B: the footnote under the Trainers list and on every trainer profile: "Trainers write their own profiles. Unless you see Verified, Voltrix hasn\'t checked their qualifications or insurance. Ask to see them before you train." (CPA s49(4)(b)). COMMITMENT for Ryan: give Verified only after seeing both documents yourself, and take it away if a qualification lapses.',
    },
    {
      key: 'health',
      title: 'Health and safety',
      important: true,
      paragraphs: [
        'Exercise, and changes to what you eat, can cause injury and illness. In rare cases they can cause a heart attack, a stroke or death. The Health and Safety Notice explains these risks and how to lower them. It is part of these Terms.',
        'By ticking the health box, you confirm that you have read the Notice and understand these risks. You also accept the risks that are a normal part of exercise and of changing what you eat: the risks that remain even when everyone takes reasonable care.',
        "You don't accept harm caused by someone else's carelessness. A trainer is responsible for their own sessions and advice, and section {{ref:liability}} explains what we are and aren't responsible for.",
        'Check with a doctor before you start, and whenever your health form in the Voltrix app or the Notice says so. Stop and get medical help straight away if you feel chest pain, faintness or severe breathlessness.',
      ],
      basis:
        'CPA s49(1)(b), s49(2) (risk of serious injury or death: specific notice and assent by an act consistent with acceptance, here the separate unticked health box), s58(1); Santam v Vorster 1973 (4) SA 764 (A) (consent to a specific, known risk); reg 44(3)(g) (only inherent risks shift); Tourvest paras 44-45 (s58).',
      flag: 'BUILT: tapping the health box first opens the Notice (one tap, no forced scrolling), and closing the Notice ticks the box, so that tap is the assent. After that the box toggles normally. NOT BUILT: recording which documents were opened (CPA s49(2), s49(5)): recommended for the next version.',
    },
    {
      key: 'account',
      contact: true,
      title: 'Your account and keeping it safe',
      important: true,
      paragraphs: [
        "One sign-in works in both apps. If you're a trainer and you also use the Voltrix app to train with someone, Part C applies to you there.",
        "Keep your password private and your phone locked. Don't share your account or let anyone else use it. If you think someone else has used your account, change your password and tell us straight away.",
        'If you turn on unlock with Face ID or fingerprint, your phone does the check. We never receive your face or fingerprint data. Anyone you allow to unlock your phone may be able to open the app.',
        "You are responsible for what is done on your account by you, by anyone you let use it, or because you didn't keep your sign-in details safe. You are not responsible for misuse that wasn't your fault, or for anything done after you told us your account was being misused.",
      ],
      basis:
        'CPA s49(1)(b) (assumption of liability: conspicuous); s48(1)(c), s48(2)(a), s4(4)(c) (limited to what the user did or allowed); POPIA s26 (biometrics stay on the device; Voltrix processes none).',
    },
    {
      key: 'early',
      title: 'Getting the apps, and early versions',
      paragraphs: [
        "Only install Voltrix from Google Play, Apple's App Store or, while Voltrix is being tested, the downloads on our website, getvoltrix.app (downloads.getvoltrix.app is part of it). Your trainer's Voltrix invite and the app's update screen link there. Don't install Voltrix from a file someone sends you, or from any other link.",
        "Voltrix is new and in early testing. Until the apps are in the app stores, your phone may warn you that the app didn't come from a store, and ask you to allow the install. Only continue if the download came from getvoltrix.app. If you're not sure where a download came from, don't install it.",
        'Early versions may have more mistakes, and features may change or be removed while we build Voltrix. Section {{ref:availability}} explains how we handle changes.',
      ],
      basis:
        'CPA s51(1)(c)(i) (no limit for gross negligence), POPIA s19, s22, s99. Test-signed side-loaded APKs that users are told to force-install could be argued to be gross negligence, which no clause can limit.',
      flag: 'THIS BUILD: Android test builds come from downloads.getvoltrix.app, where Voltrix\'s website keeps its download files (a Cloudflare R2 bucket that both Android workflows upload to: .github/workflows/android-apps.yml for test builds, and .github/workflows/store-android.yml, whose Google Play copies take over the newest download once a Google Play build exists). The WhatsApp invite (apps/coach/src/lib/whatsapp.ts, ANDROID_APK), the update screen (update-app.tsx, DOWNLOADS) and the website\'s download buttons link there. The builds are still signed with the standard Expo test key, and the invite still says "tap More details, then Install anyway". The two paragraphs above say exactly that, so they are true while side-loading lasts. BEFORE ANYONE OUTSIDE A NAMED TEST GROUP: Android releases signed with a private release key kept off GitHub; the invite without "Install anyway"; one official download page with a Voltrix name, which the invite and the update screen link to (getvoltrix.app, with its files on downloads.getvoltrix.app, is now that named place; downloads.getvoltrix.app serves only the two files, not a page). This section was reworded to name it within version 2026-10-13, as a change of address that keeps the meaning (history/release-b-changes.json); the attorney may still fold the wording into the next version. Drop the second paragraph once the apps are in the stores.',
    },
    {
      key: 'use',
      title: 'Using Voltrix fairly',
      paragraphs: [
        "Use Voltrix only for what it's made for: training, coaching and the community around it. You must not:",
      ],
      points: [
        'break the law, or help anyone else break it',
        'break the Community Rules',
        'pretend to be someone else, or give false details',
        "look at, copy or use anyone's information unless they agreed, or you need it to coach them or train with them in Voltrix",
        "use the Trainers list, someone's location or anything else in Voltrix to find, follow or turn up on anyone who hasn't invited you",
        "send spam, chain messages or advertising to people who didn't ask for it",
        'copy, scrape or collect content or information from Voltrix with bots or other automated tools',
        "try to get into accounts, information or parts of Voltrix that aren't yours, or get around a block, a suspension, our security or our limits",
        'upload viruses or harmful code, or do anything that could damage, overload or slow down Voltrix',
        'copy, change or sell our apps, or take their code apart to see how they work, except where the law allows it',
        'use Voltrix to build a competing product, or sell access to it',
      ],
      basis:
        'Cybercrimes Act 19 of 2020 ss2-6 (unlawful access and interference); Protection from Harassment Act 17 of 2011; Google Play UGC policy.',
    },
    {
      key: 'security',
      contact: true,
      title: 'Found a security problem?',
      paragraphs: [
        "If you find a weakness in Voltrix's security, please tell us privately, and don't use it or share it. We're grateful for reports made in good faith.",
      ],
    },
    {
      key: 'content',
      title: 'Your content, and the permission you give us',
      paragraphs: [
        "You own what you create and post. We don't claim ownership of it.",
        'So that Voltrix can work, you give us permission to store, copy, back up, show and send your content to the people you share it with, and to change its format, for example to compress a video, fit a photo to the screen or make a thumbnail. This permission is free and not exclusive, which means you can give the same permission to anyone else. It lets us use service providers such as our hosting company, and we use it only to run Voltrix.',
        'When you post a story or reel, you also let everyone who can see it on Voltrix watch it, send it in a Voltrix chat, share it to other apps with the Share button, and save it for their own use. They may not sell it or present it as their own.',
        "We won't use your content to advertise Voltrix, for example on our website or social media, unless you separately say yes.",
        "The permission ends when you delete the content or your account. It continues only for copies other people already have (such as a photo you sent in chat, or a reel someone saved or shared), copies in backups until they're deleted, and anything we must keep because of the law, a complaint or a legal claim.",
        "You promise that you have the right to share everything in your content, including music, videos, pictures and logos, and that everyone who can be recognised in it agreed to be shown. Trainers must have a client's permission before showing them, their photos, their name or their results.",
        "We don't have music licences. Content with music you aren't allowed to use may be muted or removed.",
      ],
      basis:
        'Copyright Act 98 of 1978 s22(3)-(4) (non-exclusive licence by contract), s20 (moral rights: consent to format changes); the licence to other users covers share-reel.ts ("Share to other apps" hands the file to other apps); Grütter v Lombard 2007 (4) SA 89 (SCA), Wells v Atoll Media [2009] ZAWCHC 173 (image rights); Apple 5.2.',
    },
    {
      key: 'visibility',
      title: 'Who can see what you share',
      points: [
        "Stories and reels can be seen by everyone signed in to Voltrix Coach or the Voltrix app, except people you've blocked or who have blocked you. Stories disappear after 24 hours. Reels stay until you delete them.",
        "Anyone who has the web link to a photo or video in a story, reel or profile picture can open it, even without Voltrix. People can share reels outside Voltrix, for example to WhatsApp, and save them on their phone. Once a copy is outside Voltrix, we can't take it back.",
        'Comments and likes can be seen by people who can see the reel or story. The person who posted a story can see who liked it.',
        "Trainers' profiles are shown in the Trainers list and next to their posts, unless the trainer turns on ghost mode (section {{ref:profile}}). Everyone's name and photo are shown next to their posts and comments, and to their trainers.",
        "A trainer's working hours, and when they're booked or free, are shown to their clients and to people looking at their profile in the Trainers list, unless the trainer turns this off. A session shows there only as booked time, never who it's with or anything else about it.",
        'Chats can be seen in the apps only by the people in the chat. Section {{ref:chat}} explains the rare cases when we may look at one.',
        'What you log in the Voltrix app, your health form and your progress photos can be seen in the apps only by you and the trainers who coach you, while they coach you. Section {{ref:staff}} explains when people who work for us may look at information.',
      ],
      basis:
        'POPIA s18(1)(h) (recipients); CPA s41, s4(4)(a) (an absolute "only" would be breached the first time a reported chat is looked at, and the owner can reach every table through the Supabase dashboard). Facts: posts visible to every signed-in user (migration 20261008110000); public avatars and posts buckets; share-reel.ts.',
    },
    {
      key: 'moderation',
      contact: true,
      title: 'The Community Rules, and how we moderate',
      paragraphs: [
        "We have zero tolerance for objectionable content and abusive users. The Community Rules say what isn't allowed anywhere in Voltrix: stories, reels, comments, profiles, chats, calls and requests.",
        "We don't check content before it appears. We rely on reports, on automatic checks where we use them, and on our own review.",
        "Anyone can report a story, reel, comment or person, using Report in the app. When several people report a story, reel or comment, it's hidden automatically while we look at it. We review reports as quickly as we can, and we deal first with reports about children, intimate images and threats.",
        'If we reasonably believe that content or behaviour breaks the law or the Community Rules, we may remove or hide the content, limit what the account can do, warn the person, or suspend or close the account. Section {{ref:suspend}} explains when we act at once and when we give notice first.',
        "We'll tell you in the app when we remove your content or limit your account, and why, unless the law or someone's safety means we can't. If you think we got it wrong, contact us within 30 days and ask us to look again. A person will review it and tell you the outcome, normally within 5 business days. Asking us to look again doesn't stop you complaining to a regulator or going to court.",
        "We keep a short record of reports and what we did about them, so we can deal with repeat problems and show what we did if there's a complaint or claim. The Privacy Policy says for how long.",
      ],
      basis:
        'Apple 1.2 (filter, report with timely responses, block, published contact); Google Play UGC (moderation, report and block); CPA reg 44(3)(j), (x) (no "our decision is final"; no hindering legal action). The ECTA s78 "no duty to monitor" wording was removed: Chapter XI protection needs membership of a recognised industry body (s72), which Voltrix lacks. One appeal route and time for the whole product (owner-centre design merged here).',
      flag: 'Release B: Report on people as well as stories, reels and comments, with the Community Rules\' reasons; one reports queue with urgent reports first; Messages from Voltrix and the hold screen; removals delete the file. COMMITMENT for Ryan: look at every appeal within 5 business days. Report alerts reach the owner only while an app is open, so the 24-hour sentence stays out until a phone notification for reports ships (owner design 12.3); then restore "We aim to review reports within 24 hours" in the next version. Still open: an auto-hidden post\'s file can be opened by its direct link until the owner decides (owner design risk 3). BUILD before store submission: a text word-list filter and an image check on posts (Apple 1.2).',
    },
    {
      key: 'authorities',
      title: 'Crimes, and working with the authorities',
      paragraphs: [
        'If content shows or suggests the sexual abuse or exploitation of a child, we remove it from view, report it to the South African Police Service and the Film and Publication Board, and close the account permanently. The law requires us to report it. We keep a copy locked away only so that we can hand it to the police, and we delete it when they no longer need it.',
        'We may also keep evidence of, and report to the police, intimate images shared without consent, threats of violence and other serious crimes.',
        'We follow court orders and lawful requests from the police, the Film and Publication Board, the Information Regulator and other authorities. This may mean giving them information about an account, or removing content. We share only what the law requires or allows.',
      ],
      basis:
        'Criminal Law (Sexual Offences and Related Matters) Amendment Act 32 of 2007 s54(1) (duty to report to SAPS); Films and Publications Act 65 of 1996 s18E, s18F, s18H, s24B (possession offence: lawful preservation procedure is an attorney point); Cybercrimes Act 19 of 2020 s16; Protection from Harassment Act s4; ECTA s79; POPIA s11(1)(c), s12(2)(d).',
      flag: 'ATTORNEY: confirm the lawful way to preserve child sexual abuse material for SAPS (FPA s24B). The owner-centre "keep a copy" switch must follow that advice.',
    },
    {
      key: 'takedown',
      contact: true,
      title: 'If you think something on Voltrix is unlawful',
      paragraphs: [
        "The quickest way to tell us is Report in the app, on the story, reel or comment, or on the person. You can also send us a written take-down notice, as our take-down contact, by email (shown at the end of this section) or to the physical address in Business details. We use this, for example, when something is defamatory, invades someone's privacy or uses their work without permission.",
        'We act quickly on proper notices. We may tell the person who posted the content, so they can respond, and we may put content back if a notice turns out to be wrong. Anyone who knowingly sends a false notice can be held liable for the harm it causes.',
        'A take-down notice should include:',
      ],
      points: [
        'your full name and address',
        'your signature, which can be typed',
        'the right you say is being infringed',
        'what the content is and where it is, as exactly as you can',
        'what you want us to do about it',
        'your phone number and email address',
        'a statement that you are acting in good faith',
        'a statement that the information in your notice is true and correct',
      ],
      basis:
        'ECTA s75(2) (designated agent published), s77(1)(a)-(h) (notice contents), s77(2) (liability for false notices).',
      flag: 'ATTORNEY: the ECTA s75 hosting protection applies only to members of a recognised industry representative body (ISPA) that have adopted its code (ECTA s71-72). Until then this clause is good practice, not a safe harbour. SHIPS WITH (before public launch): the address for service in BUSINESS. While the registered office is withheld, Business details show no physical address, so "or to the physical address in Business details" in the first paragraph points nowhere and a written notice can only come by email. Ryan and the attorney decide whether to keep the sentence until the address is filled in or reword it now, for example to send notices to the email until an address for service is filed (README, "When a change is material"; record any reworded sentence in history/release-b-changes.json).',
    },
    {
      key: 'chat',
      title: 'Chats, calls and messages',
      paragraphs: [
        'Chat and calls are between a trainer and a client who are linked in Voltrix. Messages and photos are stored so the apps can show them. You can delete a message you sent, and it disappears for both of you.',
        "Voice and video calls connect directly between the two phones. We don't record or listen to calls. We keep only who called whom, whether it was a voice or video call, and when it started and ended. To connect a call, each phone learns the other's internet (IP) address, and Google's connection servers see both. Calls can fail on some networks and may drop.",
        "We don't read your chats. If you report something that happened in a chat or a call, tell us what happened in your report. We look at a chat ourselves only to investigate a serious safety, security or legal problem that has been reported to us, or when the law requires it.",
        "Don't record, screenshot or share a call, video session, chat or photo without the other person's permission, except to report a problem to us, the police or another authority, to apply for a protection order, or to get legal advice.",
        'Chat and calls are not for emergencies, and a message may not be seen in time. In an emergency, call 112 from a cellphone.',
        "If we ever add call recording, we'll ask first, and both people will see when a call is being recorded.",
      ],
      basis:
        'RICA 70 of 2002 s4 (a party may record; Voltrix does not); CPA reg 44(3)(x) and public policy (the recording rule must not stop a harassed person keeping evidence); Protection from Harassment Act 17 of 2011; POPIA s18(1)(h); calls.ts (WebRTC, Google STUN, no TURN).',
      flag: 'COMMITMENT for Ryan: do not open chats in the Supabase dashboard except for a reported serious problem or a legal demand; the Owner centre never shows chats. BUILT in Release B: Report in the chat header, the call screen, trainer profiles, the coach client page and requests ("Voltrix doesn\'t read your chats, so tell us here"). Block there is the stories-and-reels block, offered after a report. BUILD (later): a block that also stops messages, calls and requests.',
    },
    {
      key: 'calendar',
      title: 'Calendar links',
      paragraphs: [
        'If you turn on your calendar link, anyone who has the link can see your session times and places without signing in, so keep it private. You can make a new link or turn it off in Settings at any time, and the old link stops working straight away.',
        "When you add the link to Google Calendar, Apple Calendar, Outlook or another calendar app, that company keeps its own copy under its own terms. If you share the link, or add it to a calendar other people can see, they'll see your sessions too. If you think someone has it who shouldn't, make a new link.",
        "Trainers: your link shows each client's first name and last initial, and each session's place, which may be a client's home address. You are responsible for where you add it.",
      ],
      basis: 'POPIA s18(1)(h), s19; feature map s7 (calendar-feed contents).',
    },
    {
      key: 'thirdparty',
      title: 'Other services Voltrix uses',
      paragraphs: [
        'Some parts of Voltrix rely on other companies. Their own terms and privacy policies apply to what they do.',
      ],
      points: [
        'Our hosting company, Supabase, runs and stores Voltrix in Frankfurt, Germany, and sends our account emails, such as sign-up confirmations and password resets.',
        'Food information comes from Open Food Facts (openfoodfacts.org), a free database built by volunteers and made available under the Open Database License. It can be wrong or out of date, so always check the label, especially for allergies and medical diets.',
        "Google's servers help connect calls. If you turn on notifications on an Android phone, Google's Firebase service delivers the ones our servers send.",
        "Your phone's map service (Google on Android, Apple on iPhone) turns a trainer's rough location into a town name.",
        "Trainers send WhatsApp invites from their own WhatsApp account. Voltrix doesn't send them.",
        'Calendar apps, app stores and the apps you share reels to are run by their own companies.',
        'You pay for the mobile data Voltrix uses, under your own contract with your network, and you must keep to that contract.',
      ],
      basis:
        'Open Food Facts terms (ODbL attribution and licence notice); Apple custom EULA minimum term 9 (third-party terms); POPIA s18(1)(h).',
      flag: "This build: Supabase's built-in email service sends account emails (it delivers only to project team members, 2 messages an hour, \"not meant for production use\"). SHIPS WITH (before anyone outside the team signs up): Resend set as the custom SMTP server in Supabase Auth (Ryan's B+1 step). The first point stays true then (Supabase sends the emails, through Resend), and the Privacy Policy names Resend from B+1 (R9). At the next Terms version, name Resend in the first point, and Cloudflare's call relay next to Google's servers (package T1), as the Privacy Policy does.",
    },
    {
      key: 'notices',
      title: 'Messages and notifications from us',
      paragraphs: [
        "We send you the messages you need to use Voltrix, such as account emails, session reminders, booking, chat and call notifications, safety notices, messages about your account or plan, and changes to these Terms. These aren't marketing.",
        'We will only send you news, offers or other marketing if you say yes, and every marketing message will let you stop them easily.',
        "Session reminders are set on your phone. They show the session time and may show the other person's name and the place.",
        "If you turn on notifications on an Android phone, our servers also send them, for example about messages, calls and bookings. Google's Firebase service delivers them, and may handle them outside South Africa. A notification from our servers says who it's from, what happened and when. It never includes health form or check-in answers, notes, prices, payments, places, phone numbers or email addresses. A message notification shows what was written unless you turn off Show message text in Settings, under Notifications, where you can also choose which notifications come and set quiet hours.",
        "Notifications can show on your lock screen, where anyone who sees your phone can read them. You can hide them there, or turn them off, in your phone's settings.",
        "When we need to tell you something important, such as a change to these Terms or to your plan, we'll tell you in the app. Messages about your account, such as a warning or why we removed something, are in Settings, under Messages from Voltrix. When we change these Terms, the app shows you the new version, with a short summary of what's changed, and asks you to accept it before you carry on. We won't treat a message as received just because we sent it.",
      ],
      basis:
        'POPIA s18(1)(g), s26, s69 and reg 6 (opt-in electronic direct marketing), s72 (FCM may process outside South Africa); CPA s41 (round 4 shows message text by default and local reminders show names and places, so the old "never contains health information" promise could not be kept); CPA reg 44(3)(w) (no deemed receipt).',
      flag: 'Release B: round 4 phone notifications (Android, through Firebase; inert until the Firebase project, google-services.json and the FCM_SERVICE_ACCOUNT secret exist), Settings, Notifications with four switches, Show message text (on by default) and quiet hours; Messages from Voltrix and the announcement banner. No email channel: "and by email" stays out until one exists. When iPhone notifications ship (package R10), add "and Apple\'s service does so on iPhones" here and in section {{ref:thirdparty}} at the next Terms version; until then this stays true, and the Privacy Policy already names Apple\'s Push Notification service (R9, B+1). DECIDE (recommended): Show message text off by default in the Voltrix app. BUILD (later): a "Hide names and places in reminders" switch. No marketing opt-in exists: send no marketing.',
    },
    {
      key: 'ip',
      title: 'Our apps and our name',
      paragraphs: [
        'Voltrix, Voltrix Coach, our logos, designs and software, and the content we create (such as the built-in exercise library and the Voltrix templates) belong to us or to the people who license them to us.',
        "We give you a personal permission to use the apps for yourself or, if you're a trainer, for your own training business, while you have an account and keep to these Terms. You can't transfer this permission, and it doesn't give you any right to use our name or logos. It ends if your account is closed.",
        'Some parts of our apps use open-source software, which comes with its own licences.',
        "If you send us ideas or suggestions, we may use them freely without paying you. We won't publish your name with them without asking you.",
      ],
      flag: 'DECIDE: the source repo is public with no licence file. Make it private (recommended), or add a licence and copyright notice. ATTORNEY: trade-mark search for VOLTRIX in South Africa (CIPC classes 9, 41, 42, 44) before launch; a US registration for VOLTRIX in class 9 exists.',
    },
    {
      key: 'availability',
      contact: true,
      title: 'Keeping Voltrix running, and changing features',
      paragraphs: [
        'We work hard to keep Voltrix running and your information safe, and to fix problems quickly. Like all software, though, Voltrix may sometimes be unavailable, slow or wrong, for example during maintenance or when a service we rely on fails.',
        "Now and then we may pause Voltrix for a short time to update it, or ask you to update the app when an older version can no longer work safely. We'll show a message in the app when we do.",
        "Keep your own copy of anything that matters to you, such as the client records you need for your business, insurance or tax. You can ask us for a copy of your information at any time, free, and we'll send it to you.",
        "We may improve, change or remove features. If we remove a feature you use, we'll tell you in the app before we do, and you can leave and delete your account at any time. If a change removes something important that trainers pay for, we'll tell trainers at least 30 days before, unless we must act sooner for security or legal reasons. Trainers can then cancel and get a refund for any time they've paid for and won't use.",
        "If we decide to close Voltrix completely, we'll give you at least 60 days' notice and time to save your information, and refund trainers for any time paid for after the closing date.",
      ],
      basis:
        'CPA s54 (services of the quality persons are generally entitled to expect; cannot be excluded), reg 44(3)(i), (k)-(l), (q) and 44(4)(c)(vi) (open-ended agreement: inform forthwith; consumer free to dissolve immediately); ECTA s46; POPIA s23 (access to own information). Maintenance and forced-update wording from the owner-centre design (maintenance switch, oldest builds).',
      flag: "Release B: the owner centre's maintenance switch and oldest-build setting show a hold screen with a message (owners are never held), and the Terms version check still asks an old build to update. BUILD (later): a trainer export (CSV or PDF of clients, sessions and money); until then copies are sent by hand on request.",
    },
    {
      key: 'liability',
      title: "What we are and aren't responsible for",
      important: true,
      paragraphs: [
        'We are responsible for providing Voltrix with reasonable care and skill, and for harm we cause by breaking these Terms or through our own negligence, as South African law provides. The next sections set out the limits.',
        "We are not responsible for loss or harm caused by the things listed below, even if our own negligence (carelessness) played a part. This doesn't apply to death or personal injury caused by our negligence, or to anything in section {{ref:never}}. It also doesn't cover loss caused by Voltrix itself not working as it should, such as the app showing a wrong time, amount or weight, or losing what you saved: for that, the limits in section {{ref:limits}} apply.",
      ],
      points: [
        "a trainer's own sessions, programs, plans, advice, conduct, prices and refunds, and other dealings between a trainer and a client",
        'what another user posts, sends or does, on Voltrix or anywhere else',
        'your own choices about exercise, food and your health, including choosing to train without a trainer or without seeing a doctor',
        'information that you or other users put into Voltrix, or food information from Open Food Facts, being wrong, unless we changed it or showed it wrongly',
        "services we don't run, such as app stores, your phone, your network, calendar apps, WhatsApp and Google's services",
        'events beyond our reasonable control, such as power cuts, load-shedding, network failures, natural disasters, or an attack on a service we rely on that we could not reasonably have prevented',
      ],
      basis:
        'CPA s49(1)(a) (conspicuous); s51(1)(c)(i) (gross negligence never excluded: section "never"); reg 44(3)(a) (death or personal injury caused by the supplier), (b) and (g) and CPA s54 (Voltrix\'s own malfunction is not excluded, only capped); Tourvest paras 49-53 (restrictive reading; negligence named in clear terms) and para 73 obiter (disclaiming a risk the operator created may be against public policy); Johannesburg Country Club v Stott 2004 (5) SA 511 (SCA) (dependants).',
      flag: 'ATTORNEY: confirm the ordinary-negligence exclusion for these third-party and user-choice heads survives CPA s48 and reg 44(3)(b), (g) for free client accounts.',
    },
    {
      key: 'limits',
      title: 'Limits on what we pay',
      important: true,
      paragraphs: [
        'We are not responsible for loss of profits, income, business, clients or goodwill, or for indirect loss that neither of us could reasonably have expected when you accepted these Terms, even if our negligence (carelessness) played a part.',
        'If we are responsible to you for any other loss, including loss caused by our negligence, the most we will pay you for any one event, or a series of connected events, is the greater of: the amount you paid us in the 12 months before the event; or R1,000.',
        "These limits don't apply to death or personal injury, or to anything in section {{ref:never}}.",
      ],
      basis:
        'CPA s49(1)(a); s48, s52(2) (fair value: free service for clients, monthly fee for trainers); reg 44(3)(a) (no cap on death or personal injury); Tourvest paras 51, 53 (the cap names negligence expressly, so it is not confined to contract claims).',
      flag: 'DECIDE: R1,000 floor and 12 months of fees (recommended). ATTORNEY to confirm.',
    },
    {
      key: 'never',
      title: 'What these limits never cover',
      important: true,
      paragraphs: ['Nothing in these Terms limits or excludes:'],
      points: [
        'loss caused by gross negligence (extreme carelessness, far worse than an ordinary mistake), deliberate wrongdoing or fraud, by us or anyone acting for us',
        'death or personal injury caused by our negligence',
        "any right you have under the Consumer Protection Act, the Electronic Communications and Transactions Act, the Protection of Personal Information Act or any other law that the law doesn't allow us to limit or exclude",
        'your right to a refund where these Terms or the law give you one',
        'any claim by your dependants or other people who are not part of this agreement',
      ],
      basis:
        'CPA s51(1)(b), (c)(i)-(ii), s51(3) (void only "to the extent"), s52(4)(a)(i)(aa) (severance), s22(2)(c) (plain explanation of gross negligence), reg 44(3)(a)-(b); ECTA s48; POPIA s99 (no-fault damages); Stott (dependants).',
    },
    {
      key: 'indemnity',
      title: 'When you must cover our costs',
      important: true,
      paragraphs: [
        'If someone else makes a legal claim against us because of content you posted or sent, or because of something unlawful you did using Voltrix, you must pay us back the damages and reasonable legal costs we have to pay because of it.',
        "You only have to pay an amount a court orders, or a settlement you agreed to, and only for the part of the loss you caused. You don't have to pay for any part that we caused. We'll tell you promptly about any such claim and give you a fair chance to take part in how it's handled.",
        'Trainers also have the duty in section {{ref:trainerindemnity}}.',
      ],
      basis:
        "CPA s49(1)(c) (indemnity: conspicuous); reg 44(3)(e) (an indemnity against third-party liability is presumed unfair: limited here to the user's own content and unlawful acts, the part they caused, and a court order or a settlement they agreed to); s48(1)(c), s48(2)(a), s4(4)(c) (least possible obligation); reg 44(3)(aa) (no attorney-and-own-client costs).",
    },
    {
      key: 'suspend',
      contact: true,
      title: 'Closing or suspending an account',
      paragraphs: [
        "You can stop using Voltrix and delete your account at any time, in Settings, or on the screen that asks you to accept new Terms. Section {{ref:deletion}} explains what happens to your information, and section {{ref:cancel}} what happens to a trainer's subscription.",
        'We decide who can use Voltrix. We may warn, suspend or close any account, at any time, in the ways this section sets out. A suspension lasts for the time we set, or until we lift it.',
        "For most breaches of these Terms or the Community Rules, we'll first warn you and give you a fair chance to put things right, normally 10 business days. If you're a trainer who pays for Voltrix Coach, that chance is at least 20 business days. If you don't put things right, we may suspend or close the account.",
        "We may also close an account for another fair reason, such as closing a feature or the service, with at least 30 days' notice. If we suspend or close a trainer's account and it wasn't because the trainer broke these Terms, we'll refund any time they've paid for and can't use.",
        "While an account is suspended, it can't be used in either app, and its stories, reels and comments are hidden. Nobody can book a suspended trainer or ask them for training. We'll tell you why in the app. You can ask us to review a suspension or closure within 30 days, and you can still ask us for a copy of your information, or to delete it.",
        "If we receive a report that a trainer may have harmed someone, or that their profile is untrue, we may hide them from the Trainers list while we look into it. We'll tell them in the app.",
        "To stop someone coming back after we suspend or close their account, we may block the phones it used and the email address and phone numbers linked to it. We may also block another email address, phone number or phone that we reasonably believe is being used to get around a block or to harm people on Voltrix. A blocked email address, number or phone can't be used to make an account or to sign in. We keep blocks as codes that can't be turned back into the details, with a short masked hint (such as the first two letters of an email address) so we can recognise them, and we remove them 30 days after the block ends.",
        'We may suspend or close an account straight away, without warning, only if:',
      ],
      points: [
        "we reasonably believe it's needed to protect someone's safety, to prevent serious harm or to obey the law",
        "it was used for sexual content involving a child, sharing intimate images without consent, threats, violence, hate, harassment, stalking, fraud or scams, misusing someone's health or personal information, or pretending to be someone else",
        'it belongs to someone under 18',
        'it was used to break the Community Rules seriously or repeatedly',
      ],
      basis:
        'CPA reg 44(3)(k)-(l) (no termination at will; reasonable notice except for material breach: "any account, at any time" is bounded by "in the ways this section sets out", and the user has an equal right to leave at once), (j) (review), (q) (refund when Voltrix ends a paid service without the trainer\'s fault, now also for a suspension); s48(2)(a); Apple 1.2 ("ejecting the user"); Google Play UGC. Facts from 20261015090000_owner_centre.sql: account_bans (timed or until lifted), blocked_ids (peppered SHA-256 code and a masked hint, cleared by tidy_owner_records 30 days after the block ends), owner_block, owner_set_hidden notices, the gate (check_request), noticeBusinessDays(true) = 20 in the Suspend sheet.',
      flag: 'BUILT: "Delete my account" on the gate for signed-in people (same confirm flow as Settings). Release B: suspension (timed or until lifted), warnings with a date (10 business days, 20 for a paying trainer), hiding with a notice, blocks of phones, email addresses and numbers, the hold screen with the appeal email. COMMITMENT for Ryan: use "suspend straight away" only for the reasons listed in this section; for anything else send the warning the Suspend sheet offers. Set the appeal email (deploy step 5.2) before switching the gate on. The server never stops the owner, so in an emergency nothing is in the way.',
    },
    {
      key: 'staff',
      title: 'People who work for us, and what they can see',
      paragraphs: [
        "People who work for us, starting with the owner of Voltrix, can see each account's name, email address and any phone number it gave us, its public profile and posts, reports and suspensions about it, and the phones it's used on (model, system, app version, when they were last used, and whether another account uses the same phone, never the ids). For trainers, they can also see the plan and the number of clients. Through our hosting company's dashboard, the owner can also reach everything else stored in Voltrix.",
        'They use this to run Voltrix: to give free access, give Verified badges, deal with reports, remove content, send messages, and warn, suspend or close accounts and block phones, email addresses and numbers under these Terms.',
        'They look at other information, such as chats, health forms, progress or food diaries, only to help you when you ask, to keep Voltrix safe and working, to deal with a serious report, a complaint or a legal claim, or when the law requires it. Everyone who works for us must keep information confidential. The Privacy Policy explains more.',
      ],
      basis:
        'CPA s41 (no misleading omission; "nobody at Voltrix can" read chats would be untrue: the Supabase project owner can reach every table); POPIA s18(1)(h), s19, s20.',
      flag: 'Release B: the Owner centre "doesn\'t show" chats, health forms, progress, food diaries or workout logs (no owner function returns them), and the report sheet says "Voltrix doesn\'t read your chats". Both agree with this section.',
    },
    {
      key: 'deletion',
      title: 'What happens when you delete your account',
      paragraphs: [
        'When you delete your account, we delete your profile and what you added to Voltrix, including your stories, reels, comments, photos, progress, workout logs, food diary, health form and the messages you sent. We try to remove every file straight away. If a technical problem leaves a file behind, we remove it as soon as we find it.',
        "When a trainer deletes their account, their clients lose that trainer's plans, sessions, nutrition plan and the whole chat with them, including the messages the client sent. Clients keep what they logged themselves.",
        'Some things stay, for reasons the law allows:',
      ],
      points: [
        "A trainer's own record of training you stays with the trainer: your name and the contact details they have for you, your sessions with them, what was paid or owed, their notes, and any date they recorded for your doctor's OK.",
        'Copies other people already have stay with them, such as chat photos you sent or reels someone saved or shared outside Voltrix.',
        'Our record of the Terms you accepted, with the email address your account had, stays for the time in section {{ref:records}}.',
        'Short records of reports and our decisions stay for the times in the Privacy Policy. Anything we need for an open complaint, dispute or legal claim, or to report a crime, stays until it is no longer needed.',
        'A suspension and its blocks stay until they end, so nobody can come back by deleting their account.',
        "Once card payments open, billing records for trainers' subscriptions will stay for 5 years, because tax law requires it.",
        "Copies in our hosting company's backups and logs are deleted automatically, within 7 days.",
      ],
      basis:
        'POPIA s14(1)(a)-(b), s14(4), s24; Tax Administration Act 28 of 2011 s29 (5 years); Prescription Act s11(d); Apple 5.1.1(v), Google Play account deletion policy (disclose what is retained). Supabase: daily backups kept 7 days on Pro; none on the free plan.',
      flag: 'BUILT: Coach deletion also removes the trainer\'s own progress-photo files. Still open: file-removal errors are ignored (a left-over file is unreachable in the apps); a web page for deletion requests (Google Play); the Supabase organisation on the Pro plan (backups, no pausing). Coach delete screen with an active store subscription: "Your subscription is billed by Google Play / Apple. Cancel it there first, or we\'ll cancel it where the store lets us." with Manage subscription above Delete; both apps end on "Your account has been deleted." (Apple).',
    },
    {
      key: 'records',
      title: 'Our record of what you accepted',
      paragraphs: [
        'Each time you accept a version of these Terms, we record which version you accepted, the date and time (from our server, and from your phone), which app you used, whether you used Android, an iPhone or the web, and the boxes you ticked. We keep the exact text of every version we publish.',
        'Nobody can change these records in the app, and we never change what they say you accepted. When an account is closed, we add the date and the email address it had, so the record still shows who accepted. We use these records as evidence of what was agreed, but they are not final proof: you can always show that a record is wrong.',
        "We keep these records while you have an account, and for 3 years after it's closed, or longer while a complaint, dispute or claim is open or the law still allows one to be brought, for example by someone who was under 18. After that, we remove everything in them that could identify you.",
      ],
      basis:
        'ECTA s15(2)-(4) (evidential weight: reliability of how the record was generated, stored and attributed), s16 (retention); CPA reg 44(3)(y) (no "conclusive proof" clause), s41 (describes the table as built: migration 20261011130000, keep_terms_proof() adds account_deleted_at and account_email; tidy_terms_proof() de-identifies after 3 years); Prescription Act 68 of 1969 s11(d), s12(3), s13(1)(a); POPIA s14(1), s14(4), s11(2)(a).',
      flag: 'BUILT: a hold. hold_terms_proof(account, email, until) (owner only, SQL) sets terms_acceptances.hold_until, and tidy_terms_proof() leaves held records alone until then: use it for an open complaint, dispute or claim, or a closed under-18 account. Only published versions are recorded (a row in private.terms_versions, or the current version); any other is refused (VT001), so the records hold real versions only. BUILD (recommended): give private.terms_versions the document, sha256 and full text of each version (insert-only) and reference it from each acceptance, plus app_version and documents opened; then add them to this paragraph and the Privacy Policy in the next version. Owner export of a certified extract (ECTA s15(4)).',
    },
    {
      key: 'changes',
      title: 'Changes to these Terms',
      paragraphs: [
        "We may need to update these Terms, for example when we add features, when the law changes, or to make them clearer. Each version has a date, and we keep every earlier version, which we'll send you free if you ask.",
        "We'll tell you about a change in the app before it takes effect, with a short summary of what's changing. For changes that affect your rights or what you pay, we'll tell you at least 20 business days before, unless the law or someone's safety requires a change sooner.",
        "We'll ask you to read and accept the new version before you carry on using Voltrix. We will never treat silence, or simply carrying on using the app, as you agreeing. If your version of the app is too old to show you new Terms, we'll ask you to update it first.",
        "You don't have to accept a new version. You can stop using Voltrix and delete your account at any time, at no charge, including from the screen that asks you to accept. A trainer who leaves because of a change gets a refund for any time they've paid for and won't use.",
      ],
      basis:
        'CPA s31(1)(b), (3) (no modification by negative option), reg 44(3)(i), (v) and 44(4)(c)(vi) (open-ended agreement: inform forthwith; consumer free to dissolve immediately). These Terms do not reach events before a person accepted them (CPA s49(4)(b)).',
      flag: 'BUILT: the current version is held on the server (private.settings row terms_version, read by public.current_terms_version()) and compared with profiles.terms_version; a build that knows an older version shows "Please update Voltrix to continue". Release B: WHATS_CHANGED (title "We\'ve updated our terms", 4 plain lines, the date the version takes effect) on the acceptance screen for everyone who accepted the version it compares with; the announcement banner (owner centre) can give advance notice. Version 2026-10-13 takes effect the day it ships, while Voltrix is in private testing: everyone must tick and accept it again before carrying on, and can delete their account instead. After public launch, give the 20 business days first: publish the version in private.terms_versions when the builds ship, post a banner, and set private.settings terms_version only on the day it takes effect. BUILD (recommended): refuse posting, commenting, training requests, health-form saves and booking on the server while terms_version is out of date.',
    },
    {
      key: 'transfer',
      title: 'Voltrix is now a company',
      paragraphs: [
        "Voltrix now trades through the private company named in Business details. Earlier versions of these Terms were agreed with Voltrix's founder, who ran Voltrix as a sole proprietor. If you accepted one, accepting this version moves your agreement to the company, and the company takes on all the founder's duties to you. The move doesn't reduce your rights.",
        "That's why you're asked to accept these Terms again, in the company's name. If you don't want to move, you can close your account instead of accepting, and trainers get a refund for any time they've paid for and won't use.",
        "We won't transfer this agreement to anyone else, such as a buyer of Voltrix, without telling you first and giving you the same choice.",
        "You can't transfer your account or this agreement to anyone else.",
      ],
      basis:
        "CPA reg 44(3)(t) (no transfer of the supplier's obligations to the consumer's detriment without agreement).",
      flag: "Version 2026-10-13 is the move this section describes. Release A (2026-10-11) was accepted while Business details were empty, so with the founder as a sole proprietor. What's changed tells everyone who accepted it that Voltrix is now run by the company, and they accept again in its name or delete their account (a trainer gets back any paid time they won't use). The 2026-10-11 text promised 20 business days' notice of the move: like the section 30 notice, this version takes effect the day it ships, while Voltrix is in private testing and nobody is bound until they accept. See the lawyer memo, Company details. A rename (CoR15.2) is not a move: the registration number stays the same.",
    },
    {
      key: 'complaints',
      contact: true,
      title: 'Complaints',
      paragraphs: [
        "If something goes wrong, please tell us. It's usually the quickest way to put it right. Contact us and tell us who you are, what happened and what you'd like us to do.",
        "We'll confirm we've received your complaint within 5 business days and give you our answer within 20 business days. If we need longer, we'll tell you why and when to expect it.",
        'We will never force you into private arbitration, and you keep your right to bring a claim together with other people where the law allows it.',
        "You don't have to come to us first. You can go straight to any of these, and nothing in these Terms limits that:",
      ],
      points: [
        'the National Consumer Commission (thencc.org.za)',
        'the Consumer Goods and Services Ombud (cgso.org.za)',
        'the Information Regulator, about your personal information (inforegulator.org.za, 010 023 5200 or toll-free 0800 017 160)',
        'the Film and Publication Board, about harmful content (fpb.org.za)',
        'the National Consumer Tribunal, a provincial consumer protector or consumer court, or another alternative dispute resolution agent',
        'the Small Claims Court or any other court that can hear your claim',
      ],
      basis:
        'CPA s4(1)(c), s69, s70, s71; s51(1)(b); reg 44(3)(x) (no compulsory arbitration); ECTA s43(1)(o); POPIA s74; FPA s18E. Information Regulator contact page checked 11 October 2026.',
    },
    {
      key: 'law',
      title: 'South African law and courts',
      paragraphs: [
        'South African law governs these Terms.',
        "You may bring a claim in any South African court that is allowed to hear it, including the Magistrates' Court or Small Claims Court near you. We will never insist that you go to a court far from where you live.",
        'If you live outside South Africa, the consumer laws of your country may also protect you, and nothing here takes those rights away.',
        'Nothing in these Terms shortens the time the law gives you to make a claim.',
      ],
      basis:
        'CPA reg 44(3)(bb) (no foreign law), (x), (f) and (z) (no shorter limitation period); ECTA s47; CPA s5(1). Small Claims Court limit R30,000 from 1 August 2026 (SAnews).',
    },
    {
      key: 'general',
      title: 'General',
      points: [
        'These Terms, the Health and Safety Notice, the Community Rules, and what we show you on the Subscribe screen before you subscribe, make up the agreement between us about Voltrix.',
        "If a court decides that part of these Terms can't be enforced, the rest still applies.",
        "If either of us doesn't enforce a right straight away, we can still enforce it later.",
        'If anything in these Terms is unclear, or can be read in more than one way, the meaning that is better for you applies.',
        'Sections that by their nature should continue after your account closes, such as those about records, responsibility, covering costs and complaints, continue.',
        'These Terms are written in English. If we ever offer a translation and it differs, the version that is better for you applies.',
      ],
      basis:
        'CPA s4(4) (ambiguity resolved for the consumer), s52(4)(a)(i)(aa) (severance), s48(2)(a) (non-waiver now mutual), s51(1)(g) (no false "no representations" acknowledgement).',
    },
    {
      key: 'stores',
      contact: true,
      title: 'App stores',
      important: true,
      paragraphs: [
        "If you subscribe through Google Play or Apple's App Store, that store takes your payment under its own terms, and its rules on cancelling and refunds apply to the payment as well as these Terms. We still keep every promise we make in these Terms.",
        "If you downloaded an app from Apple's App Store, these points also apply:",
      ],
      points: [
        'This agreement is between you and us, not Apple. We, not Apple, are responsible for the app and its content.',
        "You may use the app on Apple devices that you own or control, as Apple's Usage Rules allow.",
        'Apple has no duty to provide maintenance or support for the app.',
        'If the app fails to meet a warranty that applies to it, you can tell Apple, and Apple will refund the price you paid for the app, if any. As far as the law allows, Apple has no other warranty duty for the app.',
        'We, not Apple, deal with any claims about the app, including product liability claims, claims that the app breaks a law or regulation, and consumer protection or privacy claims.',
        'If someone claims that the app, or your use of it, infringes their intellectual property, we, not Apple, will investigate, defend and settle that claim.',
        'You confirm that you are not in a country subject to a United States government embargo, or that the United States has named as supporting terrorism, and that you are not on any United States government list of prohibited or restricted parties.',
        'You must keep to any third-party terms that apply when you use the app, such as your mobile data contract.',
        "Apple and its subsidiaries can rely on this agreement even though they aren't part of it: once you accept it, Apple has the right to enforce it against you.",
        'Our name and address are in Business details. How to contact us with questions, complaints and claims is shown below.',
      ],
      basis:
        "Apple custom EULA minimum terms 1-10 (term 10 third-party beneficiary, plain wording: attorney to confirm it meets Apple's requirement); CPA s49(1)(d), s22(2)(c). Upload these Terms to App Store Connect as the custom EULA (Apple's standard EULA applies California law and a US$50 cap).",
    },
    {
      key: 'partB',
      num: false,
      title: 'Part B. For trainers',
      paragraphs: ['This part applies when you use Voltrix Coach. Part A applies too.'],
    },
    {
      key: 'independent',
      title: 'You run your own business',
      important: true,
      paragraphs: [
        "You use Voltrix Coach as an independent business. You are not our employee, partner or agent, and you can't make promises or agreements on our behalf.",
        "You decide who you train, and how, when, where and for how much. We don't set your prices, give you clients, pay you or supervise your work.",
        'You are responsible for your services and for everything you tell or give your clients, including your sessions, programs, plans, nutrition advice, videos and messages, and for anyone who works with you.',
        'When you tick the terms box in Voltrix Coach, you confirm that you run your own business and will follow the laws that apply to it.',
      ],
      basis:
        'CPA s5(2)(b) (sole-proprietor trainers are CPA consumers, so s49 applies to them), s49(1)(b), (d), s49(4)(a) (the gate box now carries this); Chartaprops; Uber SA v NUPSAW [2018] ZALCCT 1; LRA s200A (not re-checked).',
    },
    {
      key: 'profile',
      title: 'Your profile and the Trainers list',
      paragraphs: [
        'Your profile must be true and up to date, including your name, business, experience, specialties, qualifications and anything you say about results. Change or remove anything that stops being true.',
        'Only call yourself a dietitian, physiotherapist, biokineticist, doctor or other health professional if you are registered as one with the Health Professions Council of South Africa. Only offer help returning from injury, nutrition guidance, or pre- and postnatal training if you are properly qualified for it, and stay within what your training allows.',
        "If you have a business name and current access to Voltrix Coach, people without a trainer can find you in the Trainers list. They can sort it from A to Z, by distance, or by the years of experience you entered. Nobody can pay to be placed higher, and we don't rate or review trainers.",
        "If you turn on ghost mode in Settings, only your own clients can find you: you leave the Trainers list, and nobody new can open your profile or ask you to train them. Your clients see and use everything as before, and your invites still work. Ghost mode doesn't hide your stories and reels: everyone on Voltrix can still see them.",
        "Your clients, and people looking at your profile in the Trainers list, can see your week, up to 4 weeks ahead: the hours you set for online booking, and when you're booked or free. They never see who a session is with, or anything else about it. To hide your week from everyone, turn off Show my free and booked times in Settings.",
        "If you add your location, it's rounded to about 1 kilometre before it's saved, and clients see how far away you are and your city, never your address. Someone who measures distances from several places might still work out your rough area, so set your location at the gym or studio where you train people, not at your home. You can remove your location in your profile at any time.",
        'We may remove, or ask you to change, anything in your profile that we reasonably believe is untrue, misleading or unlawful.',
      ],
      basis:
        'CPA s41, s29; Health Professions Act 56 of 1974 s17; list_trainers_v2 and location.ts; Protection from Harassment Act 17 of 2011 (home location).',
      flag: 'SHIPS WITH: the owner\'s own account out of the Trainers list (Release B deploy step 5.3 hides it with private.trainer_flags; he can also turn on ghost mode). BUILT in Release B: ghost mode and "Show my free and booked times" in Voltrix Coach Settings, with a quiet note on Home while ghost mode is on. Ghost mode leaves out list_trainers, list_trainers_v2, trainer_distances and every trainer-by-id read for people who aren\'t the trainer\'s clients; training_request_check answers "unavailable". DECIDE (recommended): rename specialties "Injury rehab" to "Return from injury", "Nutrition" to "Healthy eating", "CrossFit" to "Functional fitness" (Health Professions Act s17; trade mark).',
    },
    {
      key: 'duty',
      title: 'Looking after your clients',
      important: true,
      paragraphs: ['You are responsible for training your clients safely. That includes:'],
      points: [
        'screening clients before you train them, and asking them to see a doctor when their answers or their health call for it',
        'telling clients clearly about the risks of your sessions and programs, including the risk of serious injury or death, as the Consumer Protection Act requires',
        'planning, supervising and adapting training to each client',
        'keeping your venue and equipment safe, and knowing what to do in an emergency (we strongly recommend current first aid and CPR training)',
        'referring clients to a doctor or other health professional when something is beyond your training',
        'meeting new clients from Voltrix safely: the first time, meet somewhere public and tell someone where you will be',
        'having your own written agreement with your clients, if you want one',
        "holding professional indemnity and public liability insurance that suits your work: we don't insure you, and we don't check your insurance",
      ],
      basis: 'CPA s58 and s49(2) (the trainer, as supplier of the activity, gives the risk warning); s49(1)(a)-(b).',
      flag: 'DECIDE: insurance stays a duty (recommended: an indemnity is only as good as the trainer\'s ability to pay). Softening to "should" is the alternative.',
    },
    {
      key: 'money',
      title: 'Prices, packs, bookings and payments',
      paragraphs: [
        'No money passes through Voltrix between you and your clients. Clients pay you directly, in whatever way you agree. We take no commission.',
        "Prices, packs, paid and owed amounts, and earnings in Voltrix Coach are your own records, for your convenience. They aren't invoices, receipts, tax records or accounting records, and we don't check them. You are responsible for invoices, receipts, refunds, VAT and income tax.",
        'Your terms with clients must be fair and lawful. In particular:',
      ],
      points: [
        "Cancellation and no-show charges must be reasonable, and you may not charge a client who couldn't attend because of their death or because they were in hospital.",
        "Don't charge interest or late-payment fees on what clients owe you.",
        "Prepaid sessions and packs may be protected by the Consumer Protection Act, which says prepaid credit generally can't expire within 3 years. Don't set a pack to end sooner unless you have legal advice that you may.",
        "If you sign a client up for a fixed period, the law lets them cancel early on 20 business days' notice, with no more than a reasonable cancellation charge.",
        "If we ever add a way for clients to pay you in the app, we'll explain how it works and ask you to accept updated Terms first.",
      ],
      basis:
        'CPA s17(2)-(5) (advance bookings; no charge on death or hospitalisation), s63 (prepaid credit: 3 years), s14 and reg 5 (fixed-term agreements); National Credit Act 34 of 2005 s8(4) (not re-checked).',
      flag: 'ATTORNEY: does s63 apply to named-client session packs? BUILD (later): warn trainers who set a pack end date under 3 years.',
    },
    {
      key: 'invite',
      title: 'Adding and inviting clients',
      paragraphs: [
        "Only add people who are 18 or older. Only add someone's name, email address, phone number or other details if you have a lawful reason to, such as an existing or requested training relationship, and tell them that you use Voltrix and why.",
        "WhatsApp invites are sent from your own WhatsApp account. Only message people who expect to hear from you, and don't send marketing to anyone who hasn't agreed to receive it.",
        'When you add an email address, Voltrix Coach shows whether that person already has a Voltrix account. Use this only to invite them.',
        "A client is linked to you only when they accept your invite, or you accept their request. While you're linked, you see what the invite or request told them you would see. When they leave you, or you archive them, that access ends.",
      ],
      basis:
        'POPIA s9-11, s12(2) and s18 (collected from someone else), s34-35 (children), s69 (electronic marketing).',
      flag: 'BUILD: store the consent wording version and time with every accepted invite, as ask_trainer() does (POPIA s11(2)(a)). Add client sheet: "Only add clients aged 18 or older."',
    },
    {
      key: 'operator',
      title: "Your clients' information",
      important: true,
      paragraphs: [
        "The information you keep about your clients in Voltrix Coach, such as names, contact details, goals, notes, sessions and money records, is your business record. Under the Protection of Personal Information Act (POPIA), you are the responsible party for it, which means you decide how it's used and you must follow POPIA when you collect and use it.",
      ],
      basis: 'POPIA s1 "responsible party"; CPA s49(1)(b) (the trainer takes on the legal duty: conspicuous).',
    },
    {
      key: 'operatorduties',
      title: "How we look after your clients' information",
      paragraphs: [
        'We store and process that information for you, as your operator under POPIA: a business that handles information for someone else. We will:',
      ],
      points: [
        'use it only to provide Voltrix to you and your clients, as these Terms and the Privacy Policy describe, or when the law requires it',
        'keep it confidential, and make sure everyone who works for us does the same',
        'keep appropriate, reasonable technical and organisational security measures in place',
        "tell you immediately if we have reason to believe someone has accessed or taken your clients' information without permission, and help you tell your clients and the Information Regulator",
        'use service providers, such as our hosting company, only under written agreements that protect the information',
      ],
      basis:
        'POPIA s1 "operator", s19, s20, s21(1) (written operator contract: these Terms), s21(2) ("must notify the responsible party immediately"), s22 (the trainer notifies their clients and the Regulator).',
      flag: 'ATTORNEY: confirm these Terms are a sufficient written operator contract (POPIA s21(1)).',
    },
    {
      key: 'confidential',
      contact: true,
      title: 'Health information and confidentiality',
      paragraphs: [
        "Your clients' health forms, progress, photos, measurements and food diaries are sensitive. Keep them confidential. Use them only to train that client safely, don't share them with anyone without the client's permission, and don't copy more out of Voltrix than you need.",
        "Only write a client's health details, such as injuries, conditions or medicines, in your notes if the client has agreed. Their own health form is the better place for them.",
        "Never post a client's photos, name or results without their clear permission in writing. A message in Voltrix chat is enough.",
        "When a client leaves you, you no longer see what they log, their health form or their photos. If you need records of a client's screening or training for your insurance or business, ask the client, and keep your own copy securely under POPIA.",
        "If you think your account has been misused, or your clients' information has been exposed, tell us straight away.",
      ],
      basis: 'POPIA s26-27 (special personal information: health; consent), s19, s22; Wells v Atoll Media; Grütter.',
      flag: 'BUILD: change the client notes placeholder from "Injuries, preferences, anything useful" to "Goals, preferences, anything useful".',
    },
    {
      key: 'trainercontent',
      title: 'Programs, workouts and videos you create',
      paragraphs: [
        'You own the programs, workouts, plans, exercises and videos you create. You give us the permission in section {{ref:content}} to store them and show them to the clients you give them to.',
        "You also give each client you share them with a personal permission to use them for their own training, including saving workout videos to their phone. Clients may not sell or share them. Copies a client has saved stay on their phone after they leave you, and we can't take them back.",
        "You are responsible for what's in your content, including whether it is safe and accurate, and for having permission for any music, people or other material in it.",
      ],
      basis: 'Copyright Act s22(4); FPA (classification of paid videos: attorney list).',
    },
    {
      key: 'templates',
      title: 'Voltrix templates and the exercise library',
      important: true,
      paragraphs: [
        'Voltrix Coach includes a built-in exercise library and Voltrix templates: example programs and workouts for trainers to start from. They are general examples written for trainers, not advice for any particular person.',
        'Before you give a template to a client, check that it suits them and change it where needed, including the exercises, weights, sets, reps and rest. You are responsible for what you give your clients.',
      ],
      basis:
        'CPA s49(1)(b); s61 (Voltrix-authored data: s1 "goods" includes software and data), s61(4) (adequate warnings); 13 templates in voltrix_templates.',
      flag: 'BUILD: template preview line "A general example. Check it suits each client before you give it." If Voltrix ever adds its own exercise instructions or demo videos, have a qualified exercise professional review them first.',
    },
    {
      key: 'nutrition',
      title: 'Nutrition plans',
      paragraphs: [
        "Calorie and macronutrient targets and meal ideas you set for clients are your advice, not ours. Unless you are a registered dietitian, keep to general healthy-eating guidance and don't prescribe diets to treat medical conditions.",
        'Refer clients to a doctor or registered dietitian if they are pregnant or breastfeeding, have diabetes, kidney disease or another medical condition, or have, or have had, an eating disorder.',
      ],
      basis:
        'Health Professions Act s17 (dietetics is a registered profession); Google Play Health Content and Services.',
    },
    {
      key: 'subscription',
      title: 'The Voltrix Coach subscription',
      paragraphs: [
        "Card payments for Voltrix Coach aren't open yet. Until they are, you use Voltrix Coach free, in 14-day free periods that you start yourself on the Subscribe screen (section {{ref:trial}}). No card is taken, and nothing is charged.",
        "We will never start charging you automatically. Before any charge exists, we'll show you the price and ask you to agree to it, and you'll pay only if you do. The rest of this section, and sections {{ref:cancel}} to {{ref:failed}}, apply only once card payments are open and you have agreed to subscribe.",
        'Voltrix Coach gives you all its features for one monthly subscription: unlimited clients, workouts, programs and the exercise library, bookings and your calendar, chat and video calls, and the community. Your clients use the Voltrix app for free.',
        'Once card payments open, here is everything you would pay and agree to:',
      ],
      points: [
        'Price: shown on the Subscribe screen before you start, in the currency shown there. Where an app store shows prices in your own currency, you pay the amount it shows.',
        'Full price: the price shown includes any VAT or other tax. We charge no other fees, commission or set-up costs. Your bank may charge its own fees, such as for foreign currency.',
        'Billing: monthly in advance, from the day you agree to subscribe, renewing each month until you cancel.',
        "Payment: by card or another method offered on the Subscribe screen, through Google Play, Apple's App Store or our payment provider. We never see your full card number.",
        'Minimum term: none. You can cancel at any time, with no cancellation fee.',
        'Start: straight away. You can use everything as soon as a free period or your subscription starts.',
        "Before you agree, the Subscribe screen will show your plan, the price, when the first payment is taken and how to cancel, and you'll be able to go back or change your mind.",
      ],
      basis:
        'ECTA s43(1)(h)-(m), (p)-(q), s43(2) (review, correct, withdraw), s43(5) (secure payment); CPA s50(2)(b), s34 (free offer), s41 (no representation that the trial can be started while billing is not connected); Apple 3.1.1, 3.1.2 and Schedule 2; Google Play Subscriptions policy. Not an Important box: these are key facts, not s49 terms (fewer amber boxes keep the rest noticeable).',
      flag: 'Worded for free periods as built on test2 (start_my_trial: 14 days, again after each ends while card payments are closed; no card). Rewrite this section, and sections 48 to 54, in the version that opens billing (a new TERMS_VERSION). DECIDE: price in rand (recommended) and set PRICE_LABEL.',
    },
    {
      key: 'trial',
      title: 'Your free trial and free periods',
      paragraphs: [
        "Your first 14 days free start when you start your free trial on the Subscribe screen. While card payments aren't open, when a free period ends you can start another 14 days free there yourself.",
        "No card is taken for a free period, and nothing is charged. A free period never turns into a paid subscription. When card payments open, we'll show you the price and ask whether you want to subscribe. If you don't, nothing is charged.",
        'We end a free period early only under section {{ref:suspend}}.',
      ],
      basis:
        'CPA s31 (positive opt-in at trial start), s34(2), (4), s41; ECTA s42(2)(d) (the trial is a service begun with consent inside 7 days); Google Play Subscriptions. The 3-day reminder sentence was removed until the reminder exists.',
      flag: 'Release B: the owner centre\'s "End trial early" asks for a reason and says it is only under section 26; a trial the owner ended can\'t be restarted by the trainer (profiles_owner_trial_check). BUILD (recommended): a reminder 3 days before a free period ends.',
    },
    {
      key: 'cancel',
      contact: true,
      title: 'Cancelling',
      paragraphs: [
        'You can cancel at any time, with no cancellation fee: in your Google Play or App Store subscription settings if you subscribed there, or by asking us.',
        "When you cancel, you won't be charged again. You keep access until the end of the period you've paid for. After that, your access ends, and you can subscribe again at any time.",
        "If you delete your account while a store subscription is still running, we'll cancel it for you where the store lets us. If you're charged for any time after you deleted your account, we'll refund it.",
      ],
      basis:
        'CPA s14 (exceeded: no minimum term), reg 44(3)(k), (o), (q), s48(2)(a); Google Play Subscriptions (easy cancellation); Apple 5.1.1(v).',
      flag: 'BUILD before billing: Manage subscription in Settings, Subscription, on the gate (Coach, signed in) and above Delete account; Google Play Developer API cancel on account deletion where Play billing is used.',
    },
    {
      key: 'refunds',
      title: 'Refunds',
      paragraphs: [
        "Changed your mind? If you ask within 7 days after you start a paid subscription (each time you subscribe), we'll refund that first payment in full. This is on top of any cooling-off right the law gives you.",
        "Apart from that and the cases below, we don't refund part of a month you've already started, but you can cancel at any time so that you aren't charged again.",
        "Refunds go back to the way you paid, within 30 days. If you paid through Google Play, we can refund you through Google. If you paid through Apple, Apple handles refunds, and if Apple refuses one that you're entitled to under these Terms or the law, we'll refund you directly.",
        "We'll also refund you, in full or in part as fits the problem, if:",
      ],
      points: [
        "we close your account or Voltrix, or remove an important feature you pay for, and it wasn't because you broke these Terms (we refund the time you paid for and can't use)",
        "you leave because you don't accept a change to these Terms or to the price (we refund the same)",
        "Voltrix doesn't work as it should for a long time, or a core feature fails, and we can't fix it within a reasonable time",
        'we charged you by mistake, or charged the wrong amount',
        'the law gives you a refund in any other case',
      ],
      basis:
        'ECTA s44(1)(b), (3) (7 days after conclusion of each agreement; refund within 30 days), s42(2)(d) (may exclude s44 where the service began with consent inside 7 days, hence "on top of any cooling-off right"), s43(3)-(4), s46, s48; CPA s54(2), s41(3), reg 44(3)(q).',
    },
    {
      key: 'price',
      title: 'Price changes',
      paragraphs: [
        "We may change the price. If we do, we'll tell you at least 30 days before, and ask you to agree to the new price.",
        "We'll only charge the new price if you agree to it. If you haven't agreed by the date it starts, your subscription ends when the period you've paid for ends, and you won't be charged again.",
      ],
      basis:
        'CPA s31(1)(b)-(c), s31(3) (a modification that comes into existence unless the consumer declines is void), s5(2)(b) (sole-proprietor trainers are consumers), reg 44(3)(h); consistent with section 30 (changes to what you pay need acceptance).',
      flag: "BUILD: use the stores' opt-in price-change flows (Google Play opt-in; Apple price-increase consent), or keep existing subscribers on their price.",
    },
    {
      key: 'failed',
      title: 'If a payment fails',
      paragraphs: [
        "If a payment doesn't go through, we or the app store may try again for a short time. If it still fails, your access pauses until it's paid or you cancel. We never charge interest or late fees.",
      ],
      basis: 'National Credit Act 34 of 2005 s8(4)(b) (no fees or interest that could create incidental credit).',
    },
    {
      key: 'free',
      title: 'Free or discounted access',
      paragraphs: [
        "We may give some trainers free or discounted access, for example while Voltrix is being tested. This is our choice, and it doesn't mean we recommend or have checked you.",
        "If we end your free access, you keep it for at least 30 days after we tell you, unless we suspend or close your account under section {{ref:suspend}}. While card payments aren't open, you can then carry on in free periods (section {{ref:trial}}). Free access never turns into a paid subscription on its own: you would need to choose to subscribe.",
      ],
      basis: 'CPA s31 (no conversion without positive opt-in), s34, s41; reg 44(3)(l).',
      flag: "Release B: owner_end_free_access (at least 30 days ahead in the trainer's time zone, a Message from Voltrix now, the nightly end-free-access job) and a prefilled email the owner can send. Ending free access at once is only for a suspension.",
    },
    {
      key: 'lapsed',
      contact: true,
      title: 'If your access ends',
      paragraphs: [
        "If a free period, your subscription or your free access ends, you can't use Voltrix Coach until you start another free period or subscribe. Your account and records stay, so you can pick up where you left off, and we'll send you a copy of your records free if you ask. Your clients keep the plans you gave them and can keep using the Voltrix app.",
      ],
      basis:
        'CPA s48(2)(a) (records not locked behind payment: a free copy on request); POPIA s14, s20-21 (Voltrix as operator); reg 44(3)(l).',
      flag: 'The 12-month closure paragraph is out (not built, and no channel for the 30-day warning). DECIDE: build it with in-app and email warnings (recommended for POPIA s14), then restore the paragraph.',
    },
    {
      key: 'trainerindemnity',
      title: 'When trainers must cover our costs',
      important: true,
      paragraphs: [
        'If a client or anyone else makes a legal claim against us because of something listed below, you must pay us back the damages and reasonable legal costs we have to pay because of it.',
        "You only have to pay an amount a court orders, or a settlement you agreed to, and never for any part of a loss that we caused. We'll tell you promptly about any such claim and give you a fair chance to take part in how it's handled.",
        'This applies to claims because of:',
      ],
      points: [
        'your services, advice, programs, plans, content, staff or business',
        'something unlawful you did, including breaking POPIA',
        'your breach of these Terms',
      ],
      basis:
        "CPA s49(1)(c) (conspicuous); s48 (fair: limited to the trainer's own services and breaches, the part they caused, and a court order or agreed settlement); s49(3) (plain language: split into a list); reg 44 does not apply to agreements for business purposes (reg 44(1)), but s48-52 do for natural-person trainers (s5(2)(b)).",
    },
    {
      key: 'partC',
      num: false,
      title: 'Part C. For clients',
      paragraphs: [
        "This part applies when you use the Voltrix app, including if you're a trainer using it to train with someone. Part A applies too.",
      ],
    },
    {
      key: 'clientfree',
      title: 'The Voltrix app is free',
      paragraphs: [
        "We don't charge clients anything to use the Voltrix app. If we ever offer something you would pay for, we'll show you the price first, and you'll pay only if you choose it. We'll never start charging you for something you already use without your clear agreement.",
      ],
      basis: 'CPA s31, s41.',
    },
    {
      key: 'yourtrainer',
      contact: true,
      title: 'Your trainer is independent',
      important: true,
      paragraphs: [
        'Trainers are independent businesses, not our staff. You choose your trainer, and your training agreement is directly with them.',
        "Unless a trainer's profile shows a Verified badge, we haven't checked their qualifications, registration, insurance or experience, and even a Verified badge covers only what section {{ref:role}} says. Before you train with someone, ask to see their qualifications and insurance, and agree on their prices, cancellation rules and what they'll do for you.",
        'Your trainer is responsible for their sessions, programs, plans and advice, so questions or complaints about those go to your trainer first.',
        "If a trainer has behaved unsafely, dishonestly or inappropriately, please tell us too, using Report on their profile or in your chat with them, or by contacting us. We'll look into it and may act on the trainer's account under these Terms. Where the law allows, we'll give you the trainer's name, business name and contact details if you need them for a complaint or claim.",
      ],
      basis:
        'CPA s49(1)(a), s49(4)(b); s27 and reg 9 (possible intermediary); NCC and CGSO, Consumer Protection in E-commerce (March 2026): platforms expected to help resolve disputes and share seller details. Disclosure of trainer details is in the Privacy Policy (POPIA s18(1)(h)).',
    },
    {
      key: 'link',
      title: 'Joining a trainer, and what they can see',
      paragraphs: [
        "When you accept a trainer's invite, or a trainer accepts your request, you're linked. While you're linked, that trainer can see your food diary, workouts, progress (weight, measurements and photos), check-ins and habits, including what you logged before you joined them. They can also see your health form if you filled it in, your sessions with them and your chats. You can message and call each other.",
        "You can leave a trainer at any time, in Settings under My trainers. From then on, they can't see what you log, your health form or your photos. They keep their own record of training you, as section {{ref:deletion}} explains.",
        "Blocking someone hides their stories and reels from you, but doesn't end your coaching. To stop coaching, leave the trainer.",
        'A trainer who has your email address can see whether you have a Voltrix account.',
      ],
      basis: 'POPIA s11(1)(a), s18; invite-card.tsx consent text; app_status().',
    },
    {
      key: 'ask',
      title: 'Asking a trainer to train you',
      paragraphs: [
        'When you ask a trainer to train you, they see your name and photo, and the note and phone number you choose to send. They see your email address only if they accept. If you withdraw the request, or they say no, your note and number are removed.',
        "There are limits on how many requests you can send. Don't send a request to a trainer who has said no or blocked you.",
      ],
      basis: 'ask_trainer() (consent recorded, limits, 30-day wait after a no).',
    },
    {
      key: 'bookings',
      title: 'Sessions, bookings and cancellations',
      paragraphs: [
        'Your trainer sets their own times, prices, booking rules and cancellation rules. The app shows the latest time you can cancel in the app. After that, message your trainer.',
        "Cancellation and no-show charges are between you and your trainer. By law they must be reasonable, and a trainer may not charge you if the session couldn't go ahead because the person it was booked for died or was in hospital.",
        "Your trainer's week shows their free and booked times to their clients and to people looking at their profile, unless your trainer turns it off. Your sessions show there only as booked time: nobody sees that it's you, or anything else about the session.",
        'Session reminders are set on your phone, and may not appear if your phone is off or silenced, or if the app was removed. Always confirm your sessions with your trainer.',
      ],
      basis: 'CPA s17(3)-(5).',
    },
    {
      key: 'paytrainer',
      title: 'Paying your trainer',
      paragraphs: [
        "You pay your trainer directly, not through Voltrix. The app may show how many sessions are left on a pack, but prices and payments are your trainer's own record, so keep your own receipts.",
        "If you pay for sessions or a pack in advance, the Consumer Protection Act may protect what you've paid. If you and your trainer can't agree about a refund, you can contact the National Consumer Commission or the Consumer Goods and Services Ombud.",
      ],
      basis: 'CPA s63, s69.',
    },
    {
      key: 'healthform',
      title: 'Your health form and your health information',
      important: true,
      paragraphs: [
        'The health form is a short set of health questions in our own words. It helps your trainer plan your training safely. Filling it in is your choice, but your trainer may not be able to train you safely, or at all, without it.',
        'Because health information is specially protected by law, we keep it only with your permission. The health form tells you who sees your answers and why, and you give your permission when you sign and save it. Your weight, measurements, progress photos, check-ins and food diary are kept because you choose to add them, and section {{ref:link}} explains who sees them. You can remove your health form, or delete any of these entries, at any time, or ask us to delete them all.',
        'If you fill in the health form, answer truthfully and completely. Update it at least once a year, and straight away if your health changes, and tell your trainer about any change before your next session.',
        "If you answer yes to any question, see a doctor before you start training hard or do more than you're used to, and tell your trainer what the doctor said. Answering no to every question doesn't mean you are medically cleared to exercise.",
        "Your trainer may record that your doctor said training is fine. That is your trainer's note of what you told them. We never see or check a doctor's note.",
        "If you add an emergency contact, make sure they agree to you sharing their name and number. We don't contact them in an emergency.",
      ],
      basis:
        'CPA s49(1)(d) (undertaking to answer truthfully); POPIA s26, s27(1)(a) (consent), s11(2)(a)-(b) (proof; withdrawal), s18(1)(d)-(e) (voluntary; consequences of not providing); PAR-Q+ guidance (12-month validity; the form is not the PAR-Q+ text). One consent covers the health form and body data (research-health-platform-privacy 4.2): attorney to confirm scope.',
      flag: 'Worded for this build: consent is given by signing and saving the health form (typed name, "Save and sign"), whose intro says who sees the answers and why. ATTORNEY: confirm this meets POPIA s27(1)(a) for the health form, and whether adding weight, measurements, progress photos, check-ins and food diary entries needs its own express consent. BUILD (recommended): one consent sheet ("Your health information", unticked box, Continue and Not now; version and time recorded; withdrawal in Settings deletes that information); then restore the old sentence.',
    },
    {
      key: 'food',
      title: 'Food diary and nutrition',
      paragraphs: [
        'Food information in the app comes from Open Food Facts, or from what you and others type in. It can be wrong or out of date. Check the label, especially if you have allergies or follow a medical diet.',
        'Calorie and macronutrient numbers are estimates, and nutrition plans come from your trainer, not from us. Talk to a doctor or registered dietitian before you make big changes to what you eat, especially if you are pregnant or breastfeeding, have a medical condition, or have, or have had, an eating disorder.',
      ],
      basis:
        'Open Food Facts terms ("must not be used for medical purposes"; product photos CC BY-SA); CPA s49, s58, s61(4); Apple 1.4.1.',
      flag: 'BUILD: point-of-use lines. Food sheet: "From Open Food Facts (openfoodfacts.org, Open Database License) or what people typed. It can be wrong, so check the label, especially for allergies." and "Photos: Open Food Facts contributors, CC BY-SA". Nutrition plan: "Plan from {trainer}. It isn\'t medical advice: check with a doctor or dietitian if you have a medical condition." Live workout: "Stop if you feel chest pain, dizziness or sharp pain." Estimated 1RM: "An estimate from your sets, not a target."',
    },
    {
      key: 'progress',
      title: 'Progress photos and measurements',
      paragraphs: [
        "Your progress photos, weight and measurements are private. In the apps, only you and the trainers who coach you can see them, while they coach you. Don't post them as stories or reels unless you want everyone on Voltrix to see them.",
        "We can't stop someone taking a screenshot, so only share photos you're comfortable with your trainer having.",
      ],
      basis: 'POPIA s18, s19, s26 (treated as special personal information).',
    },
    {
      key: 'videos',
      title: 'Videos and plans from your trainer',
      paragraphs: [
        "Workouts, plans and videos from your trainer are for your own training. You may save workout videos to your phone, but you may not share, sell or post them. Copies you've saved stay on your phone if you leave your trainer, and they're still only for your own use.",
      ],
      basis: 'Copyright Act s22(4).',
    },
    {
      key: 'nearby',
      title: 'Finding a trainer near you',
      paragraphs: [
        "If you sort trainers by distance, your phone sends us your rough location, to about 1 kilometre, so we can work out how far away each trainer is. We use it only for that search and don't keep it.",
        "Meeting a trainer you found in Voltrix is your choice. The first time, meet somewhere public, such as a gym, and tell someone where you'll be.",
      ],
      basis:
        'POPIA s18(1)(a) (sending is processing even when nothing is stored); location.ts and trainer_distances() (not stored).',
    },
  ],
};
