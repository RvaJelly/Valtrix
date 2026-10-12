// The same file in Voltrix and Voltrix Coach. app.json holds the settings; each module in config/ adds its own part
// and hands the config on, so a feature changes its own module and never these lines. The order doesn't matter
// today: each module only adds keys of its own.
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

module.exports = ({ config, projectRoot }) => PARTS.reduce((next, part) => part(next, { projectRoot }), config);
