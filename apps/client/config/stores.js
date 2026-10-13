// Store builds: empty for now, so the config passes through unchanged. R1 (the store pipeline) fills it: the
// upload-signing plugin, android.blockedPermissions additions, ios.privacyManifests, extra.storeBuild and the other
// store settings (design-reach §2). The same file in both apps.
module.exports = (config) => config;
