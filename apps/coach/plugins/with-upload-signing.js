// Store builds sign the Android app with Voltrix's upload key; every other build is exactly as before.
//
// Google Play keeps the key that signs the app people install (Play App Signing). We sign what we upload with a
// second key, the upload key, which lives only in GitHub's secrets (design-reach §2.2). The store workflow
// (.github/workflows/store-android.yml) hands the key to Gradle as four project properties, through
// ORG_GRADLE_PROJECT_<NAME> environment variables, so no password is ever on a command line or in a file here:
//   VOLTRIX_UPLOAD_STORE_FILE      the keystore file, decoded into the runner's temporary folder
//   VOLTRIX_UPLOAD_STORE_PASSWORD  its password
//   VOLTRIX_UPLOAD_KEY_ALIAS       the key's name in it
//   VOLTRIX_UPLOAD_KEY_PASSWORD    the key's password
// Without them (the tester APKs from android-apps.yml, the build check, a build on a computer), release builds
// keep the template's test signing, so those builds don't change at all. With the first one but not the
// others, Gradle stops with the missing property's name: a store build is never signed with the test key.
//
// The same file in Voltrix and Voltrix Coach; config/stores.js adds it to the plugins.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// voltrix: upload signing';

function addUploadSigning(gradle) {
  if (gradle.includes(MARK)) return gradle;
  let out = gradle.replace(
    /signingConfigs \{/,
    `signingConfigs {
        ${MARK}
        upload {
            if (project.hasProperty('VOLTRIX_UPLOAD_STORE_FILE')) {
                storeFile file(project.property('VOLTRIX_UPLOAD_STORE_FILE'))
                storePassword project.property('VOLTRIX_UPLOAD_STORE_PASSWORD')
                keyAlias project.property('VOLTRIX_UPLOAD_KEY_ALIAS')
                keyPassword project.property('VOLTRIX_UPLOAD_KEY_PASSWORD')
            }
        }`,
  );
  // The template's release build type says "signingConfig signingConfigs.debug" (checked on a prebuild of
  // Expo SDK 57). Only that line changes, and only for builds that pass the upload key.
  out = out.replace(
    /(buildTypes \{[\s\S]*?release \{[^}]*?)signingConfig signingConfigs\.debug/,
    `$1signingConfig project.hasProperty('VOLTRIX_UPLOAD_STORE_FILE') ? signingConfigs.upload : signingConfigs.debug`,
  );
  // Stop loudly if a new template moved things: better a failed build than a store build with the test key.
  if (!out.includes(MARK) || !out.includes('? signingConfigs.upload : signingConfigs.debug')) {
    throw new Error(
      'with-upload-signing: android/app/build.gradle no longer looks the way this plugin expects. Update the plugin.',
    );
  }
  return out;
}

module.exports = function withUploadSigning(config) {
  return withAppBuildGradle(config, (c) => {
    if (c.modResults.language !== 'groovy') {
      throw new Error('with-upload-signing: android/app/build.gradle is not Groovy any more. Update the plugin.');
    }
    c.modResults.contents = addUploadSigning(c.modResults.contents);
    return c;
  });
};

module.exports.addUploadSigning = addUploadSigning;
