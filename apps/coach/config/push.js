// Phone notifications, moved here unchanged from app.config.js. Firebase goes into the Android build only when
// google-services.json is next to app.json, so a build without Firebase still works (it just can't get phone
// notifications, and the app says so). extra.pushReady tells the app which kind of build it is.
// R10 (iPhone push straight to Apple) adds its part here. The same file in both apps.
const fs = require('node:fs');
const path = require('node:path');

module.exports = (config, { projectRoot }) => {
  const firebase = fs.existsSync(path.join(projectRoot, 'google-services.json'));
  return {
    ...config,
    android: { ...config.android, ...(firebase ? { googleServicesFile: './google-services.json' } : {}) },
    extra: { ...config.extra, pushReady: firebase },
  };
};
