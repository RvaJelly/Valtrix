// App Links (Android) and Universal Links (iPhone): the two files that let getvoltrix.app/i/<code> open the
// client app instead of the page. Each is written only once there is something true to put in it: Play's
// app-signing fingerprints (never the public test key; config.mjs refuses it) and Apple's Team ID.

export function assetLinks(config) {
  const links = [];
  for (const app of [config.client, config.coach]) {
    if (!app.playSigningSha256.length) continue;
    links.push({
      relation: ['delegate_permission/common.handle_all_urls'],
      target: { namespace: 'android_app', package_name: app.package, sha256_cert_fingerprints: app.playSigningSha256 },
    });
  }
  return links.length ? links : null;
}

// Only the client app opens invite links in version 1 (the coach app gets none).
export function appleAppSiteAssociation(config) {
  if (!config.appleTeamId) return null;
  return {
    applinks: {
      details: [
        {
          appIDs: [`${config.appleTeamId}.${config.client.bundleId}`],
          components: [{ '/': '/i/*', comment: 'Invite links' }],
        },
      ],
    },
  };
}
