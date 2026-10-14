// Store builds (R1, design-reach §2): what Google Play, the App Store and the Microsoft Store need from the app's
// settings. The same file in Voltrix and Voltrix Coach; what differs between the two apps is chosen by the app's
// package name below.
//
// Every build gets these settings, so the tester APKs and the web app match the store builds. The one thing only a
// store build has is extra.storeBuild: true when the build is made with VOLTRIX_STORE_BUILD=1, which only the store
// workflows and the production profile in eas.json set. The apps read it to leave out what a store doesn't allow
// (an update from GitHub instead of the store, prices with no in-app purchase).

// What each app keeps about people, for Apple's privacy manifest: the same answers as store/app-privacy.md
// (scripts/store-check.mjs checks that the two agree). All of it is linked to the person's account, none of it is
// used for tracking, and all of it is there for the app to work.
const COLLECTED = {
  'com.voltrix.client': [
    'Name',
    'EmailAddress',
    'PhoneNumber',
    'OtherUserContactInfo',
    'Health',
    'Fitness',
    'CoarseLocation',
    'SensitiveInfo',
    'EmailsOrTextMessages',
    'PhotosorVideos',
    'OtherUserContent',
    'UserID',
    'DeviceID',
    'ProductInteraction',
    'OtherDataTypes',
  ],
  'com.voltrix.coach': [
    'Name',
    'EmailAddress',
    'PhoneNumber',
    'Health',
    'Fitness',
    'OtherFinancialInfo',
    'CoarseLocation',
    'EmailsOrTextMessages',
    'PhotosorVideos',
    'OtherUserContent',
    'UserID',
    'DeviceID',
    'ProductInteraction',
    'OtherDataTypes',
  ],
};

// The "required reason" APIs that the apps' libraries use, with Apple's reason codes: everything listed in the
// privacy manifests that React Native and the Expo libraries ship (React Native, AsyncStorage, expo-application,
// expo-constants, expo-device, expo-file-system, expo-media-library, expo-notifications, expo-system-ui). The apps'
// own code calls none of these APIs. React Native also merges those files into the app's own manifest when the
// iPhone build installs its libraries; listing them here too keeps the app's manifest complete even where Apple
// doesn't read a library's file. scripts/store-check.mjs fails when a library starts using one that isn't here.
const ACCESSED_APIS = {
  NSPrivacyAccessedAPICategoryUserDefaults: ['CA92.1'],
  NSPrivacyAccessedAPICategoryFileTimestamp: ['C617.1', '0A2A.1', '3B52.1'],
  NSPrivacyAccessedAPICategoryDiskSpace: ['E174.1', '85F4.1'],
  NSPrivacyAccessedAPICategorySystemBootTime: ['35F9.1'],
};

// Android permissions the apps never ask for, each with the reason. store/permissions-<app>.txt lists what a store
// build may ask for, and the store workflow checks the finished app against it.
const BLOCKED_PERMISSIONS = [
  // Google Play's photo and video policy: an app that picks a photo or video now and then uses the system photo
  // picker, which needs no permission. Voltrix picks profile photos, progress photos, chat photos, posts and workout
  // videos one at a time (expo-image-picker), so it never needs to see the whole gallery.
  'android.permission.READ_MEDIA_IMAGES',
  'android.permission.READ_MEDIA_VIDEO',
  'android.permission.READ_MEDIA_VISUAL_USER_SELECTED',
  // Nothing reads music or other sound files.
  'android.permission.READ_MEDIA_AUDIO',
  // The older (Android 12 and earlier) way to read the whole gallery: picking doesn't need it, and saving a
  // workout video only adds to the gallery. WRITE_EXTERNAL_STORAGE stays: on Android 10 and earlier, saving a video
  // and taking a photo with the camera need it, and the libraries already limit it to those versions.
  'android.permission.READ_EXTERNAL_STORAGE',
  // Precise location. The apps ask for "balanced" accuracy and round every position to about 1 km before using it,
  // so approximate location (ACCESS_COARSE_LOCATION) is all they need, and the store forms say so.
  'android.permission.ACCESS_FINE_LOCATION',
  // Playing in the background: videos and sounds stop when the app is closed, so this foreground service isn't
  // needed (and Google Play would ask for a video showing it).
  'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  // Drawing over other apps: only React Native's developer menu uses it.
  'android.permission.SYSTEM_ALERT_WINDOW',
];

const PLUGIN = './plugins/with-upload-signing.js';

module.exports = (config) => {
  const pkg = config.android?.package;
  if (!COLLECTED[pkg]) throw new Error(`config/stores.js: no store settings for the app ${pkg}`);
  const plugins = config.plugins ?? [];
  return {
    ...config,
    ios: {
      ...config.ios,
      // Version 1 is for iPhone only: no iPad layouts or iPad screenshots for Apple to review. An iPad can still run
      // it at iPhone size.
      supportsTablet: false,
      config: {
        ...config.ios?.config,
        // The apps use only the encryption built into iOS (HTTPS, and calls through the system's WebRTC), which is
        // exempt. This answers Apple's export question for every build.
        usesNonExemptEncryption: false,
      },
      infoPlist: {
        ...config.ios?.infoPlist,
        // Approximate location unless the person chooses otherwise: all the apps use (see ACCESS_FINE_LOCATION).
        NSLocationDefaultAccuracyReduced: true,
      },
      privacyManifests: {
        ...config.ios?.privacyManifests,
        NSPrivacyTracking: false,
        NSPrivacyTrackingDomains: [],
        NSPrivacyAccessedAPITypes: Object.entries(ACCESSED_APIS).map(([type, reasons]) => ({
          NSPrivacyAccessedAPIType: type,
          NSPrivacyAccessedAPITypeReasons: reasons,
        })),
        NSPrivacyCollectedDataTypes: COLLECTED[pkg].map((type) => ({
          NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${type}`,
          NSPrivacyCollectedDataTypeLinked: true,
          NSPrivacyCollectedDataTypeTracking: false,
          NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
        })),
      },
    },
    android: {
      ...config.android,
      blockedPermissions: [...new Set([...(config.android?.blockedPermissions ?? []), ...BLOCKED_PERMISSIONS])],
    },
    plugins: plugins.includes(PLUGIN) ? plugins : [...plugins, PLUGIN],
    extra: { ...config.extra, storeBuild: process.env.VOLTRIX_STORE_BUILD === '1' },
  };
};

module.exports.COLLECTED = COLLECTED;
module.exports.ACCESSED_APIS = ACCESSED_APIS;
module.exports.BLOCKED_PERMISSIONS = BLOCKED_PERMISSIONS;
