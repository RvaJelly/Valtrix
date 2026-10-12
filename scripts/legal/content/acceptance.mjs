// The screen everyone sees before signing up, and after sign-in when the account hasn't accepted the
// current version. One shape for both apps (the agreed format), so the box carries one line for trainers.
export const acceptScreen = {
  title: 'Before you start',
  lead: 'The key points of our terms, in plain words. Tap a document to read it in full.',
  keyPoints: [
    {
      title: 'Software, not medical advice',
      body: 'Nothing Voltrix itself provides is medical or dietary advice. Training and nutrition advice comes from the trainer.',
    },
    {
      title: 'Trainers run their own businesses',
      body: "They're responsible for their own sessions, advice and insurance. Unless you see a Verified badge, we haven't checked them. Clients pay them directly.",
    },
    {
      title: 'You choose what you share',
      body: 'Stories and reels are seen by everyone on Voltrix. In the apps, what a client logs is seen only by them, and by their trainers while they train together.',
    },
    {
      title: 'Rules that keep everyone safe',
      body: 'We may remove anything that breaks our rules, and warn, suspend or close accounts. We can block the phones, email addresses and numbers a suspended account used.',
    },
  ],
  important: [
    'Exercise and diet changes can cause injury, illness and, rarely, a heart attack, stroke or death. Stop and get help if you feel chest pain, faintness or severe breathlessness.',
    "Even if we were careless, we aren't responsible for a trainer's sessions or advice, what other users post or do, exercise you choose to do, or wrong food data from others.",
    "For other loss we cause, even by carelessness, we don't pay lost profits or income, and we pay at most R1,000 or what you paid us in the past 12 months, if that is more.",
    "These limits never cover death or injury we cause, gross negligence (extreme carelessness), fraud, or rights the law says can't be taken away.",
    'If something you post, or something unlawful you do, leads to a claim against us, you pay back the part of the loss you caused.',
    "Trainers: you run your own business, and you're responsible for your clients' safety, their information under POPIA and your insurance. You cover claims about your services in the same way.",
  ],
  checks: [
    { id: 'age', label: "I'm 18 or older, and I'll be truthful about myself and my health." },
    { id: 'terms', label: 'I agree to the Terms of Service and the Community Rules, including the box above.' },
    {
      id: 'health',
      label:
        "I've read the Health and Safety Notice. I understand exercise and diet changes can cause injury, illness and, rarely, death, and I accept their normal risks.",
    },
  ],
  button: 'Agree and continue',
  declineNote: "You need to agree to use {app}. You're free to leave at any time.",
};
