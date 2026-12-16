// The invite link (R3, design-reach §3): a trainer's WhatsApp invite carries getvoltrix.app/i/<code>, which opens
// Voltrix with the invite when it is installed, or the invite page (site/) when it isn't. The same file in both
// apps; what differs between the two apps is chosen by the app's package name below.
//
// Voltrix (the client app) opens those links itself: the iPhone's associated domain and Android's App Links
// filter for https://getvoltrix.app/i/... A phone checks the website's /.well-known files before it lets the app
// open them (site/lib/well-known.mjs writes them from site/config.json); until then a tap opens the invite page
// in the browser, which still works. Voltrix Coach opens no links in version 1.

// Where invite links start. Voltrix Coach puts the link in its WhatsApp invite (lib/whatsapp.ts) and says so in the
// invite sheet. Set on 16 December 2026, when getvoltrix.app went live with the invite page; builds made from then
// on carry it. Set it back to null only if the invite page goes away: the message then goes back to the download
// links and the code.
const INVITE_BASE = 'https://getvoltrix.app/i/';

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
