// The same file in Voltrix and Voltrix Coach. app.json holds the settings; each module in config/ takes the config so
// far and Expo's context (projectRoot and the rest), and returns the config with its own part added. A feature changes
// its own module and never these lines. A module keeps what the others added: it spreads a shared key such as android,
// ios, extra or plugins and adds to it, never replaces it. The modules run in this order, so plugins two of them add
// run in this order too.
const i18n = require('./config/i18n');
const stores = require('./config/stores');
const links = require('./config/links');
const push = require('./config/push');

const PARTS = [
  i18n, // Languages (WP0b)

  stores, // Store builds (R1)

  links, // The invite link (R3)

  push, // Phone notifications (round 4; R10 adds the iPhone part)
];

module.exports = (context) => PARTS.reduce((config, part) => part(config, context), context.config);
