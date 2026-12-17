// Health Connect's privacy link opens Settings > Health (PLAN.md H1, decision 8; TRAINS.md "After H1's first review").
//
// react-native-health-connect 5.2.0's own plugin (node_modules/react-native-health-connect/app.plugin.js) points two
// system links at MainActivity:
//   Android 13 and older  the intent filter for androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE (the privacy link in
//                         Health Connect's permission screen)
//   Android 14 and later  the activity-alias ViewPermissionUsageActivity, action
//                         android.intent.action.VIEW_PERMISSION_USAGE, category HEALTH_PERMISSIONS
// Both arrive with no URL, so React Native's Linking (IntentModule.getInitialURL, ReactHostImpl.onNewIntent: only an
// ACTION_VIEW intent with data counts) sees a plain start and Expo Router opens Home. This plugin turns either intent
// into ACTION_VIEW with the data voltrix:///settings/health in MainActivity:
//   onCreate      before super.onCreate, for a cold start (the Linking initial URL)
//   onNewIntent   before super.onNewIntent, for a running app (MainActivity is singleTask, so Health Connect's link
//                 reaches the open activity there, the usual case right after the app asked for the permission)
// Settings > Health links to the Privacy Policy, which is what Play's Health apps review expects behind the link.
//
// Written so running it again changes nothing; it stops the build loudly if a new Expo template moved onCreate.
// Unit test: tests/health-rationale.test.ts (on a copy of SDK 57's MainActivity.kt).
const { withMainActivity } = require('expo/config-plugins');

const MARK = 'voltrix: health rationale';
const LINK = 'voltrix:///settings/health';
const ACTIONS = ['androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE', 'android.intent.action.VIEW_PERMISSION_USAGE'];

const helper = (indent) =>
  [
    `${indent}// ${MARK}: Health Connect's privacy link and Android 14's permission-usage link open Settings > Health.`,
    `${indent}private fun voltrixHealthRationale(intent: android.content.Intent?) {`,
    `${indent}  if (intent == null) return`,
    `${indent}  if (intent.action == "${ACTIONS[0]}" ||`,
    `${indent}      intent.action == "${ACTIONS[1]}") {`,
    `${indent}    intent.action = android.content.Intent.ACTION_VIEW`,
    `${indent}    intent.data = android.net.Uri.parse("${LINK}")`,
    `${indent}  }`,
    `${indent}}`,
    '',
    `${indent}override fun onNewIntent(intent: android.content.Intent) {`,
    `${indent}  voltrixHealthRationale(intent) // ${MARK}`,
    `${indent}  super.onNewIntent(intent)`,
    `${indent}}`,
    '',
    '',
  ].join('\n');

function addRationale(contents) {
  if (contents.includes(MARK)) return contents;
  if (/override fun onNewIntent\(/.test(contents)) {
    throw new Error('health-rationale: MainActivity.kt already has an onNewIntent. Update the plugin.');
  }
  // In onCreate, right before super.onCreate(...).
  let out = contents.replace(
    /(override fun onCreate\(savedInstanceState: Bundle\?\) \{[\s\S]*?\n)([ \t]*)(super\.onCreate\()/,
    `$1$2voltrixHealthRationale(intent) // ${MARK}\n$2$3`,
  );
  // The helper and onNewIntent, before getMainComponentName's comment block.
  out = out.replace(
    /\n([ \t]*)(\/\*\*[ \t]*\n[ \t]*\* Returns the name of the main component)/,
    (_, indent, rest) => `\n${helper(indent)}${indent}${rest}`,
  );
  const count = out.split(MARK).length - 1;
  if (count !== 3) {
    throw new Error('health-rationale: MainActivity.kt no longer looks the way this plugin expects. Update the plugin.');
  }
  return out;
}

module.exports = function withHealthRationale(config) {
  return withMainActivity(config, (c) => {
    if (c.modResults.language !== 'kt') {
      throw new Error('health-rationale: MainActivity is not Kotlin any more. Update the plugin.');
    }
    c.modResults.contents = addRationale(c.modResults.contents);
    return c;
  });
};

module.exports.addRationale = addRationale;
module.exports.MARK = MARK;
module.exports.LINK = LINK;
module.exports.ACTIONS = ACTIONS;
