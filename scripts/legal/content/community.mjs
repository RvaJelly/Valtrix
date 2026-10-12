// Community Rules: the text both apps show, and the attorney's notes. The blocks have the same shape as in
// terms.mjs, without section numbers; a {{ref:key}} here becomes the number of that Terms section.

export const community = {
  id: 'community',
  title: 'Community Rules',
  intro: [
    'Voltrix is a place to train, share progress and cheer each other on. These rules keep it that way, for everyone.',
    'They apply everywhere in Voltrix: stories, reels, comments, likes, profiles, chats, calls, training requests and anything else you share. They are part of our Terms of Service.',
    'We have zero tolerance for objectionable content and abusive users. We remove content that breaks these rules, and people who break them seriously or repeatedly lose their account (see What happens when rules are broken).',
  ],
  blocks: [
    {
      title: 'The short version',
      points: [
        'You must be 18 or older. Nothing sexual involving anyone under 18, ever.',
        'No nudity or sexual content.',
        'No threats, violence, hate, bullying or harassment.',
        'Ask before you show, record or share anyone.',
        'Only post what you own or are allowed to use.',
        'No dangerous challenges, self-harm content, harmful diets or banned substances.',
        'Be honest about yourself and others. No scams or spam.',
        "Report anything that doesn't belong, and block anyone you don't want to see.",
      ],
      basis:
        'Google Play UGC (terms must define objectionable content); Apple 1.2 ("no tolerance for objectionable content or abusive users"). Intro matches Terms s26 (notice first for minor breaches): CPA s4(4)(a), reg 44(3)(l).',
    },
    {
      title: 'Adults only, and children always protected',
      contact: true,
      paragraphs: [
        'You must be 18 or older to use Voltrix. If you think someone using Voltrix is under 18, tell us.',
        'Never post, send, ask for or share sexual content involving anyone under 18, whether real, drawn, edited or made by AI. We remove it, report it to the South African Police Service and the Film and Publication Board, and close the account permanently.',
        "Don't post photos or videos of other people's children.",
      ],
      basis:
        'Films and Publications Act s24B; Criminal Law (Sexual Offences) Amendment Act 32 of 2007 s54(1) (duty to report); Google Play Child Safety Standards.',
    },
    {
      title: 'No nudity or sexual content',
      paragraphs: [
        'No nudity, sexual content, sexual acts or sexually suggestive poses, and no links to them. Workout clothes are fine.',
        'Progress photos belong in your private progress area or your chat with your trainer, not in stories or reels.',
        'No sexual messages, requests or advances, in chat or anywhere else.',
      ],
      basis: 'FPA s24A; Apple 1.1, 1.2; Google Play UGC.',
    },
    {
      title: 'Never share intimate images without consent',
      paragraphs: [
        'Never share, or threaten to share, a private or intimate photo or video of anyone without their consent. This includes edited, fake and AI-made images. Agreeing to a photo being taken is not agreeing to it being shared. In South Africa this is a crime.',
      ],
      basis: 'Cybercrimes Act 19 of 2020 s16 (intimate images, including simulated), s15 (threats); FPA s18F.',
    },
    {
      title: 'No threats, violence or gore',
      paragraphs: [
        'No threats against anyone or their property, no encouraging violence, and no graphic violence, gore or cruelty to animals.',
        'No content that supports war propaganda, terrorism or violent groups.',
      ],
      basis: 'Cybercrimes Act s14-15; FPA s18G, s18H.',
    },
    {
      title: 'No hate',
      paragraphs: [
        "Don't attack or demean people because of their race, ethnic or social origin, colour, nationality, migrant status, religion, sex, gender, pregnancy, sexual orientation, gender identity, disability, HIV status, albinism, age, body size or culture. No slurs, no hateful symbols, and no calls to exclude or harm people.",
      ],
      basis:
        'Constitution s9(3); PEPUDA 4 of 2000 s10 (as amended by Act 15 of 2023); Qwelane v SAHRC [2021] ZACC 22; FPA s18H; Prevention and Combating of Hate Crimes and Hate Speech Act 16 of 2023 (commencement: attorney to confirm).',
    },
    {
      title: 'No bullying, harassment or stalking',
      points: [
        'No insults, body shaming, humiliating content or ganging up on someone.',
        "Don't keep contacting someone who has said no, ignored you or blocked you, and don't make new accounts to reach them.",
        "Never share anyone's address, location, phone number or other personal details, and never use Voltrix to find out where someone lives or trains so you can turn up uninvited.",
        "Don't send unwanted romantic or sexual messages. Trainers: keep your relationship with clients professional.",
      ],
      basis: 'Protection from Harassment Act 17 of 2011 s1 ("harassment" includes electronic communication); POPIA.',
    },
    {
      title: 'Be truthful about people',
      paragraphs: [
        "Don't post or send false claims that could damage someone's reputation, including trainers, clients, gyms and businesses. Honest opinions and fair reviews based on facts are fine.",
      ],
      basis:
        'Khumalo v Holomisa 2002 (5) SA 401 (CC); Isparta v Richter 2013 (6) SA 529 (GNP); EFF v Manuel [2020] ZASCA 172.',
    },
    {
      title: 'Ask before you show, record or share anyone',
      points: [
        "Only show people in your posts if they agree. Trainers need a client's permission in writing (a message in chat is fine) before posting their photos, videos, name or results.",
        "Take care with people in the background, such as other gym members. Crop or blur them if they haven't agreed.",
        "Don't record, screenshot or share calls, video sessions, chats, voice or photos from Voltrix without the other person's permission, except to report a problem to us, the police or another authority, to apply for a protection order, or to get legal advice.",
        "Never share someone else's health information, measurements or progress photos.",
      ],
      basis:
        'Grütter v Lombard 2007 (4) SA 89 (SCA); Wells v Atoll Media [2009] ZAWCHC 173; POPIA s26; RICA 70 of 2002 s4 (a party may record); CPA reg 44(3)(x); Protection from Harassment Act 17 of 2011 (evidence for protection orders).',
    },
    {
      title: 'Only post what you own or may use',
      paragraphs: [
        "Post only photos, videos, music and other material that you made or have permission to use. We don't have music licences, so posts with music you aren't allowed to use may be muted or removed. Accounts that keep using other people's work without permission will be closed.",
      ],
      basis: 'Copyright Act 98 of 1978 s6, s9, s22; Apple 5.2; repeat-infringer policy.',
    },
    {
      title: 'No dangerous challenges or harmful health content',
      points: [
        'No challenges or stunts that could seriously hurt someone.',
        "No self-harm content. Don't post anything that encourages or shows self-harm or suicide. If you're struggling, talk to someone: in South Africa you can call the SADAG Suicide Crisis Helpline on 0800 567 567, free, 24 hours a day.",
        'No content that promotes extreme fasting, dehydration, purging or eating disorders, or that shames people for their bodies.',
        'No selling or promoting steroids, SARMs, prescription weight-loss medicine or any banned, unapproved or illegal substance.',
        'No false health claims or medical misinformation, such as promising a cure or guaranteed results.',
        'Show safe technique, and say who an exercise is not suitable for when that matters.',
      ],
      basis:
        'Apple 1.1, 1.4.5 (no dangerous challenges); Google Play UGC and Health Content (unapproved substances, misinformation); CPA s41. SADAG 24-hour toll-free Suicide Crisis Helpline 0800 567 567 (sadag.org, checked 11 October 2026).',
    },
    {
      title: 'Be honest about yourself',
      points: [
        "Use your real name. Don't pretend to be someone else, or a business you don't represent.",
        "Trainers: only claim qualifications, registrations, experience and results you can back up, and only use titles like dietitian, physiotherapist or biokineticist if you're registered with the Health Professions Council of South Africa.",
        'No fake before-and-after photos or misleading results.',
      ],
      basis: 'CPA s41; Health Professions Act s17; Apple 1.2.',
    },
    {
      title: 'No spam, scams or misuse',
      points: [
        'No spam, repeated posts, chain messages or fake engagement, such as bought likes, bots or fake accounts.',
        'No scams, pyramid schemes or fake offers. Never ask anyone for their password, card details or PIN.',
        "Trainers may share what they offer, honestly. Don't send advertising to people who aren't your clients and haven't asked for it.",
        'No illegal goods or activities, including drugs, weapons and gambling.',
      ],
      basis: 'POPIA s69 (electronic direct marketing); Cybercrimes Act s8 (fraud).',
    },
    {
      title: 'Respect blocks and our decisions',
      contact: true,
      paragraphs: [
        "Don't try to get around a block, a removal or a suspension, for example by making a new account. If you think we got something wrong, ask us to look again instead.",
      ],
    },
    {
      title: 'How to report and block',
      contact: true,
      points: [
        "Tap Report on any story, reel, comment, profile, chat, call or request, and choose a reason. Reports are private: the person isn't told who reported them.",
        "Tap Block on a story, reel or comment, or after you report someone, so you no longer see each other's stories, reels and comments. They aren't told. Blocking doesn't end coaching: to do that, leave your trainer in Settings.",
        "To report a trainer's conduct, or anything else where you don't see Report, contact us. We'll keep your report confidential.",
        'If someone is in immediate danger, call 10111 or 112 first.',
      ],
      basis:
        'Apple 1.2 and Google Play UGC (report and block, including in one-to-one messaging); ECTA s75(2). Worded to be true both before and after Report and Block reach chat, calls, profiles and requests.',
      flag: 'BUILT in Release B: Report in the chat header, call screen, trainer profiles, the coach client page and requests, with the Community Rules\' reasons (four urgent ones first). Block is still the stories-and-reels block. BUILD (later): a block that also stops messages, calls and requests; then: "Tap Report or Block on any story, reel, comment, profile, chat or request. Blocking hides their posts and stops their messages, calls and requests."',
    },
    {
      title: 'What happens when rules are broken',
      contact: true,
      points: [
        "When several people report a story, reel or comment, it's hidden automatically while we look at it.",
        'We review reports as quickly as we can, and we deal first with reports about children, intimate images and threats.',
        "We may remove the content and tell you why, send you a warning, or suspend your account for a time or until we lift it. We may also block the phones, email address and phone numbers the account used, so a new account can't be made with them.",
        'Serious harm, such as sexual content involving anyone under 18, threats, selling banned substances or scams, can mean suspension straight away or permanent closure. People who keep breaking the rules lose their account.',
        "We'll tell you what we did and why, unless the law or someone's safety means we can't.",
        'You can ask us to look again within 30 days. A person will review it and tell you the outcome, normally within 5 business days.',
        "We don't check everything before it appears, and we may use automatic tools to find content that breaks these rules.",
      ],
      basis:
        'Apple 1.2; Google Play UGC; CPA reg 44(3)(j)-(l). Same times and route as Terms s13 and s26 (one legal source; owner-centre block merged here).',
      flag: 'Release B: the reports queue, suspension, blocklist and 5-business-day review are in. The 24-hour line stays out until report alerts reach the owner with the app closed (a phone notification for reports, owner design 12.3).',
    },
    {
      title: 'When we involve the authorities',
      paragraphs: [
        'We report sexual content involving children to the police and the Film and Publication Board. We may also report intimate images shared without consent, threats and other crimes, and keep evidence for the police.',
        'We follow court orders, including protection orders, and lawful requests from the authorities.',
        'If you believe content is unlawful, you can also send us a take-down notice (see our Terms of Service), or complain to the Film and Publication Board at fpb.org.za.',
      ],
      basis: 'SORMA s54; FPA s18E, s24B; Protection from Harassment Act; Cybercrimes Act; ECTA s77.',
    },
  ],
};
