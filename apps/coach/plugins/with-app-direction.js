// "Allow RTL" off natively, before the first screen (design-worldwide §2.6, §2.7, §5.1).
//
// React Native mirrors an app by the phone's language while "allow RTL" is on, and it is on by default on both
// platforms (ReactAndroid .../modules/i18nmanager/I18nUtil.kt, React/Modules/RCTI18nUtil.m). Voltrix decides the
// direction from the app's own language instead: with "allow" off, only I18nManager.forceRTL (which the app writes
// and then reloads, src/i18n/direction.tsx) decides it. expo-localization has no option that sets "allow" alone
// (its supportsRTL also writes forceRTL(false) at every start on iOS), so this plugin writes one line on each
// platform:
//   Android  MainApplication.onCreate, after super.onCreate():  I18nUtil.instance.allowRTL(this, false)
//   iOS      AppDelegate, before the React Native factory is made:  RCTI18nUtil.sharedInstance().allowRTL(false)
// The flag is a stored preference on both platforms, so writing it at every start costs nothing and also covers a
// phone that ran an older build.
//
// The same file in Voltrix and Voltrix Coach; config/i18n.js adds it to the plugins.
const { withMainApplication, withAppDelegate } = require('expo/config-plugins');

const MARK = 'voltrix: app direction';

function addAndroid(contents, allowRTL) {
  if (contents.includes(MARK)) return contents;
  const out = contents.replace(
    /(override fun onCreate\(\) \{\s*\n(\s*)super\.onCreate\(\)\n)/,
    `$1$2// ${MARK}\n$2com.facebook.react.modules.i18nmanager.I18nUtil.instance.allowRTL(this, ${allowRTL})\n`,
  );
  // Stop loudly if a new template moved things: better a failed build than an app the phone mirrors.
  if (!out.includes(MARK)) {
    throw new Error(
      'with-app-direction: MainApplication.kt no longer looks the way this plugin expects. Update the plugin.',
    );
  }
  return out;
}

function addIos(contents, allowRTL) {
  if (contents.includes(MARK)) return contents;
  const out = contents.replace(
    /(\n(\s*)let delegate = ReactNativeDelegate\(\))/,
    `\n$2// ${MARK}\n$2RCTI18nUtil.sharedInstance().allowRTL(${allowRTL})$1`,
  );
  if (!out.includes(MARK)) {
    throw new Error(
      'with-app-direction: AppDelegate.swift no longer looks the way this plugin expects. Update the plugin.',
    );
  }
  return out;
}

module.exports = function withAppDirection(config, options = {}) {
  const allowRTL = options.allowRTL === true;
  config = withMainApplication(config, (c) => {
    if (c.modResults.language !== 'kt') {
      throw new Error('with-app-direction: MainApplication is not Kotlin any more. Update the plugin.');
    }
    c.modResults.contents = addAndroid(c.modResults.contents, allowRTL);
    return c;
  });
  return withAppDelegate(config, (c) => {
    if (c.modResults.language !== 'swift') {
      throw new Error('with-app-direction: the AppDelegate is not Swift any more. Update the plugin.');
    }
    c.modResults.contents = addIos(c.modResults.contents, allowRTL);
    return c;
  });
};

module.exports.addAndroid = addAndroid;
module.exports.addIos = addIos;
