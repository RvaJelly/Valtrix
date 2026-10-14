// The invite link (R3, design-reach §3): a trainer's WhatsApp invite carries getvoltrix.app/i/<code>, which opens
// Voltrix with the invite when it is installed, or the invite page (site/) when it isn't. The same file in both
// apps; what differs between the two apps is chosen by the app's package name below.
//
// Voltrix (the client app) opens those links itself: the iPhone's associated domain and Android's App Links
// filter for https://getvoltrix.app/i/... A phone checks the website's /.well-known files before it lets the app
// open them (site/lib/well-known.mjs writes them from site/config.json); until then a tap opens the invite page
// in the browser, which still works. Voltrix Coach opens no links in version 1.

// Where invite links start. Voltrix Coach puts the link in its WhatsApp invite (lib/whatsapp.ts) once this is set,
// and keeps today's message (the download links and the code) while it is null. RYAN: set it to
// 'https://getvoltrix.app/i/' once getvoltrix.app is live with the invite page, then make new builds.
const INVITE_BASE = null;

const HOST = 'getvoltrix.app';

module.exports = (config) => {
  const client = config.android?.package === 'com.voltrix.client';
  if (!client) return { ...config, extra: { ...config.extra, inviteBase: INVITE_BASE } };
  return {
    ...config,
    ios: { ...config.ios, associatedDomains: [...(config.ios?.associatedDomains ?? []), `applinks:${HOST}`] },
    android: {
      ...config.android,
      intentFilters: [
        ...(config.android?.intentFilters ?? []),
        {
          action: 'VIEW',
          autoVerify: true,
          category: ['BROWSABLE', 'DEFAULT'],
          data: [{ scheme: 'https', host: HOST, pathPrefix: '/i/' }],
        },
      ],
    },
    extra: { ...config.extra, inviteBase: INVITE_BASE },
  };
};
