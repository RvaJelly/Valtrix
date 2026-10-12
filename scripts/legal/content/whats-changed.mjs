// "What's changed", shown at the top of the acceptance screen to everyone signed in whose last accepted
// version is the one in from, or later, and older than this one: the title, 1 to 4 plain lines, and the day
// this version takes effect (CPA s22 and s49(4)(b): the change drawn to attention before people agree again).
// A new sign-up never sees it. Each new TERMS_VERSION writes its own lines here and sets from to the version
// it compares with (an empty points list shows nothing).
export const whatsChanged = {
  from: '2026-10-11',
  title: "We've updated our terms",
  points: [
    'Voltrix is now run by a company, the one in Business details at the top of the Terms. It takes on everything we promised you.',
    'Keeping Voltrix safe: you can report people too, and we can warn, suspend or close accounts and block the phones, email addresses and numbers they used. For this, we keep a coded id for each phone you use Voltrix on.',
    'Phone notifications, if you turn them on, and what they may show.',
    "Ghost mode for trainers, trainers' free and booked times, and the Verified badge.",
  ],
};
