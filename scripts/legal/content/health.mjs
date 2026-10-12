// Health and Safety Notice: the text both apps show, and the attorney's notes. The blocks have the same shape
// as in terms.mjs, without section numbers; a {{ref:key}} here becomes the number of that Terms section.

export const health = {
  id: 'health',
  title: 'Health and Safety Notice',
  intro: [
    'Please read this before you train, follow a plan or change what you eat. It applies to everyone who uses Voltrix Coach or the Voltrix app, and it is part of our Terms of Service.',
    'The most important part comes first.',
  ],
  blocks: [
    {
      title: 'The short version',
      important: true,
      points: [
        'Exercise, and changes to what you eat, can cause injury and illness. In rare cases they can cause a heart attack, a stroke or death.',
        'Nothing Voltrix itself provides is medical advice, and we are not your doctor. Check with a doctor before you start, especially if your health form says so.',
        'Stop straight away and get help if you feel chest pain or pressure, faintness, dizziness or severe breathlessness.',
        'In an emergency, call 112 from a cellphone or 10177 for an ambulance. Voltrix is not an emergency service.',
        'Your trainer is responsible for your sessions and their advice. You can always say no to an exercise.',
      ],
      basis:
        'CPA s49(2) and s58(1): the fact, nature and potential effect of a risk of serious injury or death, specifically drawn to attention, with assent by a separate tick; s49(3)-(5); Tourvest v Murti [2026] ZASCA 8 paras 44-48 (honest, prominent heading; s58).',
    },
    {
      title: 'Voltrix is not a medical service',
      paragraphs: [
        "Voltrix is not a medical device. It doesn't diagnose, treat, cure or prevent any medical condition. Always ask a doctor or other healthcare professional for medical advice, diagnosis or treatment, and don't ignore or delay medical advice because of something you saw in Voltrix.",
        "Trainers aren't doctors, physiotherapists, biokineticists or dietitians unless they are registered as one with the Health Professions Council of South Africa.",
      ],
      basis:
        'Google Play Health Content and Services policy (non-medical-device statement; consult a professional); Apple 1.4.1; Health Professions Act 56 of 1974 s17.',
    },
    {
      title: 'See a doctor first if any of these apply',
      paragraphs: ['Talk to a doctor before you start a new exercise program, or make your training harder, if:'],
      points: [
        'you answered yes to any question on your health form',
        'you have, or have had, heart disease, high blood pressure, chest pain, a stroke, fainting or dizzy spells',
        'you have diabetes, asthma or another lung condition, epilepsy, kidney disease or another long-term condition',
        'you take prescribed medicine for a long-term condition',
        "you have a bone, joint or muscle problem, or you're recovering from an injury, illness or operation",
        'you are pregnant, or gave birth in the last 6 months',
        'you have, or have had, an eating disorder',
        "you haven't been active for a long time, or you're unsure whether exercise is safe for you",
      ],
      basis: 'Health questions v1 (health_questions() in 20261011120000_round3.sql); PAR-Q+ 2025 guidance.',
    },
    {
      title: 'Wait until you feel well',
      paragraphs: [
        "If you have a fever, flu, a chest infection or a stomach bug, don't train until you've recovered. If you're not sure, ask your doctor.",
      ],
    },
    {
      title: 'Your health form is a guide, not a clearance',
      paragraphs: [
        'The health form in the Voltrix app helps you and your trainer spot when you should see a doctor. Its questions are in our own words, and it is not an official medical questionnaire.',
        "Answering no to every question doesn't mean you are medically cleared to exercise. If your trainer records that your doctor said training is fine, that is your trainer's note of what you told them. We don't see or check it.",
        'Update your answers at least once a year, and straight away if your health changes. Tell your trainer about any change before your next session.',
      ],
      basis:
        'CPA s41 (no implied clearance), s22(2)(a) ("health form" everywhere, as in the app); PAR-Q+ 2025 (clearance valid for at most 12 months; may not be altered, hence "our own words").',
    },
    {
      title: 'The risks of exercise',
      important: true,
      paragraphs: [
        "Every kind of exercise carries some risk, even when it's well planned and well supervised. The risks include:",
      ],
      points: [
        'muscle strains, sprains, tears and joint injuries',
        'back and neck injuries',
        'broken bones from falls, slips or dropped weights',
        'overuse injuries from doing too much, too soon',
        'dizziness, fainting, dehydration and heat illness',
        "low blood sugar, especially if you have diabetes or haven't eaten",
        'a condition you already have getting worse',
        'rarely, an abnormal heart rhythm, a heart attack, a stroke or death',
      ],
      basis:
        'CPA s49(2), s58(1) ("fact, nature and potential effect"); Santam v Vorster 1973 (4) SA 764 (A) (knowledge and appreciation of the specific risk).',
    },
    {
      title: 'How to lower the risk',
      points: [
        'Warm up, and build up slowly.',
        'Learn good technique before you add weight, and use equipment the way it is meant to be used.',
        "Don't test your one-rep max without your trainer there to spot you.",
        'Drink enough water, and take extra care in hot weather.',
        'Rest when you need to, and sleep well.',
        'Tell your trainer about any pain, injury, illness, medicine or pregnancy, and anything that has changed since your last session.',
        'Never train under the influence of alcohol or drugs.',
        'You can say no to any exercise, at any time.',
      ],
      basis: 'CPA s58 (warning), s61(4) (adequate warnings for Voltrix-calculated one-rep maxes).',
    },
    {
      title: 'Stop straight away if you feel',
      paragraphs: ["Stop, and rest. If it doesn't pass quickly, or if it's chest pain, get medical help at once."],
      points: [
        'pain or pressure in your chest, arm, neck or jaw',
        "severe breathlessness, or breathlessness that doesn't settle when you rest",
        'dizziness, light-headedness, faintness or confusion',
        'a racing, pounding or irregular heartbeat',
        'sudden, sharp or unusual pain, or pain in a joint',
        'sudden weakness, numbness, blurred vision or difficulty speaking',
        'very unwell, cold and clammy, or sick',
      ],
      basis: 'CPA s58 (warning); s61(4) (adequate warnings); Apple 1.4.1.',
    },
    {
      title: 'In an emergency',
      paragraphs: [
        "Call 112 from any cellphone, 10177 for an ambulance, or 10111 for the police. If you're at a gym, tell a staff member.",
        "Voltrix is not an emergency service. Don't rely on chat, calls or the emergency contact on your health form in an emergency: a message may not be seen in time, a call may not connect, and we don't contact anyone for you.",
        'If you train alone, make sure someone knows where you are, and keep your phone within reach.',
      ],
      basis: 'South African emergency numbers (112 from cellphones, 10177 ambulance, 10111 police).',
    },
    {
      title: 'Training online or on your own',
      paragraphs: [
        "In an online session, or when you follow a plan on your own, your trainer can't physically spot you, catch a weight or correct you straight away.",
        "Clear enough space, check that your equipment is safe and stable, wear suitable shoes, and don't lift heavy weights alone without a safe way to put them down.",
        'A video call can freeze or drop. If it does, stop and wait until you can see and hear each other again.',
        "Only do what you can do safely. If you're unsure about an exercise, skip it and ask your trainer.",
      ],
      basis:
        'CPA s49(2) (risks a consumer could not reasonably be expected to notice: unsupervised and video training).',
    },
    {
      title: "Your trainer's role, and yours",
      paragraphs: [
        "Your trainer is responsible for screening you, planning your training, supervising your sessions and telling you about the risks of what they ask you to do. Unless their profile shows a Verified badge, we haven't checked anything about them, and we never check their advice.",
        "You're responsible for telling your trainer the truth about your health, for following your doctor's advice, and for deciding whether to do an exercise. You can say no at any time.",
      ],
    },
    {
      title: 'Workouts, templates, videos and numbers in the app',
      paragraphs: [
        'Workouts, programs, videos and plans in Voltrix are general unless your trainer made them for you. Voltrix templates are examples for trainers to adapt. They are not advice for you.',
        'Numbers in the app, such as your estimated one-rep max, personal bests, calorie and macronutrient totals, and default habit targets (like 2.5 litres of water, 8,000 steps and 8 hours of sleep), are calculations or general guides. They are not targets you must reach, and they are not medical advice.',
      ],
      basis:
        'CPA s61 (warnings on Voltrix-supplied data and software: s1 "goods"); feature map s9-s10 (Epley 1RM, habit defaults).',
    },
    {
      title: 'Food, diets and supplements',
      paragraphs: [
        'Food information comes from Open Food Facts, or from what people type in. It can be wrong, so check labels, especially for allergies.',
        'Speak to a doctor or registered dietitian before you start a restrictive diet or try to lose weight quickly, and before you change what you eat if you are pregnant or breastfeeding, have diabetes, kidney disease or another medical condition, or have, or have had, an eating disorder.',
        "We don't recommend any supplement, medicine or substance. Never use steroids, SARMs or other banned or unapproved substances, and talk to a doctor before you take any supplement.",
      ],
      basis:
        'Open Food Facts terms; Google Play Health Content and Services (unapproved substances); Health Professions Act (dietetics).',
    },
    {
      title: 'The risks you accept',
      important: true,
      paragraphs: [
        'When you tick the health box, you confirm that you have read this Notice and understand the risks of exercise and of changing what you eat, including the rare risk of serious injury or death. You accept the risks that are a normal part of these activities: the risks that remain even when everyone takes reasonable care.',
        "You don't accept harm caused by someone else's carelessness. Your trainer remains responsible for their sessions and advice, and our Terms of Service explain what we are and aren't responsible for. Nothing in this Notice takes away a right that South African law says can't be taken away.",
      ],
      basis:
        'CPA s49(1)(b), (d), s49(2) ("acting in a manner consistent with ... acceptance": separate unticked box); reg 44(3)(g) (only inherent risks shift); s51(1)(c) (gross negligence never assumed); s4(4)(b) (last sentence now accurate, so it cannot be read as cancelling the Terms\' limits).',
    },
  ],
};
