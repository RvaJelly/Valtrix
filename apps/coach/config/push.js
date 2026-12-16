// Phone notifications. The same file in both apps.
//
// Android: Firebase goes into the build only when google-services.json is next to app.json, so a build without
// Firebase still works (it just can't get phone notifications, and the app says so). extra.pushReady tells the app
// which kind of build it is.
//
// iPhone (R10, design-reach §2.13): notifications come straight from Apple, so nothing goes into the build but the
// push entitlement, which expo-notifications' own plugin adds. The Apple key lives only in Supabase (send-push), so
// every iPhone build can register; until the key is there, send-push marks iPhone notifications not_set_up and sends
// nothing. extra.pushReadyIos lets the app register an iPhone: it is the one switch to turn off if iPhones ever need
// another way (the fallback in design §2.13).
//
// The iPhone ringtone for calls: Apple plays a notification sound only when it is shorter than 30 seconds, and
// ring_long.wav (Android's calls channel) is 31. ring_ios.wav is the same ring cut to 28 seconds, at a pause. It goes
// into the iPhone build only (send-push asks for it by name), so the Android app doesn't carry it.
const fs = require('node:fs');
const path = require('node:path');

const IOS_SOUNDS = ['./assets/sounds/ring_ios.wav'];

// Expo's config plugins, loaded only when a build runs this file. Reading the app's settings elsewhere (the
// website's tests read app.config.js for the invite links) needs no Expo install, so without one the iPhone
// sounds step is left out: no build can run without Expo anyway.
function configPlugins() {
  try {
    return require('expo/config-plugins');
  } catch (e) {
    if (e.code === 'MODULE_NOT_FOUND' && String(e.message).includes('expo/config-plugins')) return null;
    throw e;
  }
}

// Copies each sound into the iPhone project and adds it to the app's files, the way expo-notifications does for
// the sounds in app.json.
function withIosSounds(config) {
  const plugins = configPlugins();
  if (!plugins) return config;
  const { IOSConfig, withXcodeProject } = plugins;
  return withXcodeProject(config, (config) => {
    const { projectRoot, projectName } = config.modRequest;
    if (!projectName) throw new Error('config/push.js: the iPhone project has no name.');
    const sourceRoot = IOSConfig.Paths.getSourceRoot(projectRoot);
    for (const sound of IOS_SOUNDS) {
      const name = path.basename(sound);
      fs.copyFileSync(path.resolve(projectRoot, sound), path.resolve(sourceRoot, name));
      if (!config.modResults.hasFile(`${projectName}/${name}`))
        config.modResults = IOSConfig.XcodeUtils.addResourceFileToGroup({
          filepath: `${projectName}/${name}`,
          groupName: projectName,
          isBuildFile: true,
          project: config.modResults,
        });
    }
    return config;
  });
}

module.exports = (config, { projectRoot }) => {
  const firebase = fs.existsSync(path.join(projectRoot, 'google-services.json'));
  return withIosSounds({
    ...config,
    android: { ...config.android, ...(firebase ? { googleServicesFile: './google-services.json' } : {}) },
    extra: { ...config.extra, pushReady: firebase, pushReadyIos: true },
  });
};
