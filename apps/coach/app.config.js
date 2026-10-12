// The same file in Voltrix and Voltrix Coach. app.json holds the settings; this adds Firebase to the
// Android build only when google-services.json is next to it, so a build without Firebase still
// works (it just can't get phone notifications, and the app says so). extra.pushReady tells the
// app which kind of build it is.
const fs = require('node:fs');
const path = require('node:path');

module.exports = ({ config, projectRoot }) => {
  const firebase = fs.existsSync(path.join(projectRoot, 'google-services.json'));
  return {
    ...config,
    android: { ...config.android, ...(firebase ? { googleServicesFile: './google-services.json' } : {}) },
    extra: { ...config.extra, pushReady: firebase },
  };
};
