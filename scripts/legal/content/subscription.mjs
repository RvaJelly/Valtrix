// Shown on the Voltrix Coach Subscribe screen as a short list near the button, with links to the Terms
// (Part B) and the Privacy Policy. `when: 'start'` lines are only for a trainer starting their free trial and
// always contain the word "trial"; `when: 'always'` lines never do (the Subscribe screen on main hides lines
// with "trial" from trainers whose trial has ended, so both ways of reading agree).
export const subscriptionLines = [
  { text: 'Your 14-day free trial starts when you tap to start it. No card is needed.', when: 'start' },
  {
    text: 'Until card payments open, Voltrix Coach is free. When 14 days end, you can start 14 more yourself.',
    when: 'always',
  },
  {
    text: "Nothing is ever charged automatically. Before any charge, we'll show you the price and ask you to agree.",
    when: 'always',
  },
  { text: 'No minimum term and no cancellation fee, once you subscribe.', when: 'always' },
  { text: 'We never take money from your clients or charge commission.', when: 'always' },
  {
    text: 'By starting your free trial, you agree to Part B of our Terms of Service, about the subscription.',
    when: 'start',
  },
];
