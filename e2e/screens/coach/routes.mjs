// Every route of Voltrix Coach (apps/coach/src/app) except the owner centre, opened by URL with the base fixtures,
// in its default state (PLAN F2a). Area packages add further states in their own files (e2e/screens/coach/<area>.mjs).
//
// A state: { name, route (the route file, from src/app), path, as (who is signed in: a fixtures/base.mjs person, or
// null), fixtures (more fixture modules, base is always first), hooks (lib/hooks.mjs: the fake answering otherwise),
// storage (lib/phone.mjs: what the phone kept), act (optional: steps after the screen is ready), masks (optional:
// selectors whose pixels are not compared) }.
import { ids, people } from '../../fixtures/base.mjs';
import { call } from '../../fixtures/call-ringing.mjs';
import { languageSaved } from '../../fixtures/shared-language.mjs';
import { olderDatabase, profileUnreachable } from '../../lib/hooks.mjs';
import { termsKnown, termsPending } from '../../lib/phone.mjs';
import { STORY_BARS } from '../../lib/record.mjs';

const thandi = people.thandi;

export default [
  // Start-up gates (lib/root-gates.ts), each with the person whose account opens it.
  // Signed out, a phone with no language saved meets the language gate first (DESIGN 2.1; the state `language` of
  // e2e/screens/coach/language.mjs), so the signed-out screens start with English chosen on this phone.
  { name: 'welcome', route: '(auth)/index.tsx', path: '/', as: null, storage: languageSaved('en') },
  { name: 'sign-in', route: '(auth)/sign-in.tsx', path: '/sign-in', as: null, storage: languageSaved('en') },
  { name: 'sign-up', route: '(auth)/sign-up.tsx', path: '/sign-up', as: null, storage: languageSaved('en') },
  { name: 'forgot-password', route: '(auth)/forgot-password.tsx', path: '/forgot-password', as: null, storage: languageSaved('en') },
  { name: 'setup', route: '(setup)/index.tsx', path: '/', as: people.nomsa },
  { name: 'paywall', route: '(paywall)/index.tsx', path: '/', as: people.david },
  { name: 'hold', route: 'hold.tsx', path: '/', as: people.ruan },
  { name: 'terms', route: 'terms.tsx', path: '/', as: people.zanele },
  { name: 'wrong-app', route: 'wrong-app.tsx', path: '/', as: people.sipho },
  { name: 'connecting', route: 'connecting.tsx', path: '/', as: thandi, hooks: profileUnreachable, storage: termsKnown(ids.thandi) },
  // A database older than this build: the Terms were accepted on this phone while it had no Terms columns.
  { name: 'update-pending', route: 'update-pending.tsx', path: '/', as: thandi, hooks: olderDatabase, storage: termsPending(ids.thandi, { olderDb: true }) },
  // A password email's link (lib/links.ts): the fake takes `e2e:<person>` as the token.
  { name: 'new-password', route: 'new-password.tsx', path: `/?token_hash=e2e:${ids.thandi}&type=recovery`, as: null },
  { name: 'not-found', route: '+not-found.tsx', path: '/no-such-page', as: thandi },

  // The tabs.
  { name: 'home', route: '(app)/(tabs)/index.tsx', path: '/', as: thandi },
  { name: 'calendar', route: '(app)/(tabs)/calendar.tsx', path: '/calendar', as: thandi },
  { name: 'clients', route: '(app)/(tabs)/clients.tsx', path: '/clients', as: thandi },
  { name: 'messages', route: '(app)/(tabs)/messages.tsx', path: '/messages', as: thandi },
  { name: 'programs', route: '(app)/(tabs)/programs.tsx', path: '/programs', as: thandi },
  { name: 'reels', route: '(app)/(tabs)/reels.tsx', path: '/reels', as: thandi, masks: ['video'] },

  // Screens inside the app.
  { name: 'admin', route: '(app)/admin.tsx', path: '/admin', as: thandi },
  { name: 'call', route: '(app)/call.tsx', path: `/call?id=${call}&incoming=1&chat=${ids.linkSipho}&name=Sipho%20Ndlovu`, as: thandi, fixtures: ['call-ringing'] },
  { name: 'chat', route: '(app)/chat/[id].tsx', path: `/chat/${ids.linkSipho}`, as: thandi },
  { name: 'client', route: '(app)/clients/[id]/index.tsx', path: `/clients/${ids.linkSipho}`, as: thandi },
  { name: 'client-health', route: '(app)/clients/[id]/health.tsx', path: `/clients/${ids.linkSipho}/health`, as: thandi },
  { name: 'client-money', route: '(app)/clients/[id]/money.tsx', path: `/clients/${ids.linkLerato}/money`, as: thandi },
  { name: 'client-sessions', route: '(app)/clients/[id]/sessions.tsx', path: `/clients/${ids.linkSipho}/sessions`, as: thandi },
  { name: 'client-new', route: '(app)/clients/new.tsx', path: '/clients/new', as: thandi },
  { name: 'earnings', route: '(app)/earnings.tsx', path: '/earnings', as: thandi },
  { name: 'exercises', route: '(app)/exercises/index.tsx', path: '/exercises', as: thandi },
  { name: 'exercise-new', route: '(app)/exercises/new.tsx', path: '/exercises/new', as: thandi },
  { name: 'needs-you', route: '(app)/needs-you.tsx', path: '/needs-you', as: thandi },
  { name: 'news', route: '(app)/news.tsx', path: '/news', as: thandi },
  { name: 'nutrition-check', route: '(app)/nutrition/check.tsx', path: `/nutrition/check?client=${ids.linkSipho}`, as: thandi },
  { name: 'nutrition-scan', route: '(app)/nutrition/scan.tsx', path: '/nutrition/scan', as: thandi, masks: ['video'] },
  { name: 'owed', route: '(app)/owed.tsx', path: '/owed', as: thandi },
  { name: 'post-new', route: '(app)/posts/new.tsx', path: '/posts/new?kind=reel', as: thandi },
  { name: 'program', route: '(app)/programs/[id].tsx', path: `/programs/${ids.program}`, as: thandi },
  { name: 'program-new', route: '(app)/programs/new.tsx', path: '/programs/new', as: thandi },
  { name: 'reel', route: '(app)/reel/[id].tsx', path: `/reel/${ids.reel}`, as: thandi, masks: ['video'] },
  { name: 'requests', route: '(app)/requests.tsx', path: '/requests', as: thandi },
  { name: 'rules', route: '(app)/rules.tsx', path: '/rules', as: thandi },
  { name: 'session', route: '(app)/sessions/[id].tsx', path: `/sessions/${ids.sessionToday}`, as: thandi },
  { name: 'session-new', route: '(app)/sessions/new.tsx', path: '/sessions/new', as: thandi },
  { name: 'settings', route: '(app)/settings/index.tsx', path: '/settings', as: thandi },
  { name: 'settings-account', route: '(app)/settings/account.tsx', path: '/settings/account', as: thandi },
  { name: 'settings-appearance', route: '(app)/settings/appearance.tsx', path: '/settings/appearance', as: thandi },
  { name: 'settings-booking', route: '(app)/settings/booking.tsx', path: '/settings/booking', as: thandi },
  { name: 'settings-calendar', route: '(app)/settings/calendar.tsx', path: '/settings/calendar', as: thandi },
  { name: 'settings-help', route: '(app)/settings/help.tsx', path: '/settings/help', as: thandi },
  { name: 'settings-legal', route: '(app)/settings/legal/[doc].tsx', path: '/settings/legal/terms', as: thandi },
  { name: 'settings-messages', route: '(app)/settings/messages.tsx', path: '/settings/messages', as: thandi },
  { name: 'settings-notifications', route: '(app)/settings/notifications.tsx', path: '/settings/notifications', as: thandi },
  { name: 'settings-prices', route: '(app)/settings/prices.tsx', path: '/settings/prices', as: thandi },
  { name: 'settings-privacy-policy', route: '(app)/settings/privacy-policy.tsx', path: '/settings/privacy-policy', as: thandi },
  { name: 'settings-privacy', route: '(app)/settings/privacy.tsx', path: '/settings/privacy', as: thandi },
  { name: 'settings-profile', route: '(app)/settings/profile.tsx', path: '/settings/profile', as: thandi },
  { name: 'settings-units', route: '(app)/settings/units.tsx', path: '/settings/units', as: thandi },
  { name: 'stories', route: '(app)/stories/[author].tsx', path: `/stories/${ids.thandi}`, as: thandi, masks: [STORY_BARS] },
  // The plan is for a trainer in the free trial (Thandi already pays).
  { name: 'subscribe', route: '(app)/subscribe.tsx', path: '/subscribe', as: people.lindiwe },
  { name: 'template', route: '(app)/templates/[slug].tsx', path: '/templates/beginner-full-body', as: thandi },
  { name: 'workout', route: '(app)/workouts/[id].tsx', path: `/workouts/${ids.workoutA}`, as: thandi },
  { name: 'workout-new', route: '(app)/workouts/new.tsx', path: '/workouts/new', as: thandi },
];
