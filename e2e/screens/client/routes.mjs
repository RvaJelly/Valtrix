// Every route of Voltrix (apps/client/src/app) except the owner centre, opened by URL with the base fixtures, in its
// default state (PLAN F2a). Area packages add further states in their own files (e2e/screens/client/<area>.mjs).
//
// A state: { name, route (the route file, from src/app), path, as (who is signed in: a fixtures/base.mjs person, or
// null), fixtures (more fixture modules, base is always first), hooks (lib/hooks.mjs: the fake answering otherwise),
// storage (lib/phone.mjs: what the phone kept), act (optional: steps after the screen is ready), masks (optional:
// selectors whose pixels are not compared) }.
import { ids, people } from '../../fixtures/base.mjs';
import { call } from '../../fixtures/call-ringing.mjs';
import { startedAtSetTime } from '../../fixtures/client-workouts.mjs';
import { languageSaved } from '../../fixtures/shared-language.mjs';
import { STORY_BARS } from '../../lib/record.mjs';

const sipho = people.sipho;
const kagiso = people.kagiso;

export default [
  // Start-up gates (lib/root-gates.ts), each with the person whose account opens it.
  // Signed out, a phone with no language saved meets the language gate first (DESIGN 2.1; the state `language` of
  // e2e/screens/client/language.mjs), so the signed-out screens start with English chosen on this phone.
  { name: 'welcome', route: '(auth)/index.tsx', path: '/', as: null, storage: languageSaved('en') },
  { name: 'sign-in', route: '(auth)/sign-in.tsx', path: '/sign-in', as: null, storage: languageSaved('en') },
  { name: 'sign-up', route: '(auth)/sign-up.tsx', path: '/sign-up', as: null, storage: languageSaved('en') },
  { name: 'forgot-password', route: '(auth)/forgot-password.tsx', path: '/forgot-password', as: null, storage: languageSaved('en') },
  { name: 'hold', route: 'hold.tsx', path: '/', as: people.ayesha },
  { name: 'terms', route: 'terms.tsx', path: '/', as: people.thabo },
  // A password email's link (lib/links.ts): the fake takes `e2e:<person>` as the token.
  { name: 'new-password', route: 'new-password.tsx', path: `/?token_hash=e2e:${ids.sipho}&type=recovery`, as: null },
  // A trainer's invite link (getvoltrix.app sends people to /i/<code>): Pieter's code, kept for the Welcome screen.
  { name: 'invite-link', route: 'i/[...code].tsx', path: '/i/K7QM2XJ9', as: null, storage: languageSaved('en') },
  { name: 'invite-link-cut', route: 'i/index.tsx', path: '/i', as: null, storage: languageSaved('en') },
  { name: 'not-found', route: '+not-found.tsx', path: '/no-such-page', as: sipho },

  // The tabs.
  { name: 'home', route: '(app)/(tabs)/index.tsx', path: '/', as: sipho },
  { name: 'chats', route: '(app)/(tabs)/chats.tsx', path: '/chats', as: sipho },
  { name: 'nutrition', route: '(app)/(tabs)/nutrition.tsx', path: '/nutrition', as: sipho },
  { name: 'plan', route: '(app)/(tabs)/plan.tsx', path: '/plan', as: sipho },
  { name: 'reels', route: '(app)/(tabs)/reels.tsx', path: '/reels', as: sipho, masks: ['video'] },

  // Screens inside the app.
  { name: 'book', route: '(app)/book.tsx', path: `/book?trainer=${ids.thandi}`, as: sipho },
  { name: 'call', route: '(app)/call.tsx', path: `/call?id=${call}&chat=${ids.linkSipho}&name=Thandi%20Mokoena`, as: sipho, fixtures: ['call-ringing'] },
  { name: 'chat', route: '(app)/chat/[id].tsx', path: `/chat/${ids.linkSipho}`, as: sipho },
  { name: 'habits', route: '(app)/habits.tsx', path: '/habits', as: sipho },
  { name: 'health', route: '(app)/health.tsx', path: '/health', as: sipho },
  { name: 'nutrition-custom', route: '(app)/nutrition/custom.tsx', path: '/nutrition/custom', as: sipho },
  { name: 'nutrition-scan', route: '(app)/nutrition/scan.tsx', path: '/nutrition/scan', as: sipho, masks: ['video'] },
  { name: 'nutrition-search', route: '(app)/nutrition/search.tsx', path: '/nutrition/search', as: sipho },
  { name: 'post-new', route: '(app)/posts/new.tsx', path: '/posts/new?kind=story', as: sipho },
  { name: 'progress', route: '(app)/progress/index.tsx', path: '/progress', as: sipho },
  { name: 'progress-check-in', route: '(app)/progress/check-in.tsx', path: '/progress/check-in', as: sipho },
  { name: 'progress-photos', route: '(app)/progress/photos.tsx', path: '/progress/photos', as: sipho },
  { name: 'reel', route: '(app)/reel/[id].tsx', path: `/reel/${ids.reel}`, as: sipho, masks: ['video'] },
  { name: 'rules', route: '(app)/rules.tsx', path: '/rules', as: sipho },
  { name: 'sessions', route: '(app)/sessions.tsx', path: '/sessions', as: sipho },
  { name: 'settings', route: '(app)/settings/index.tsx', path: '/settings', as: sipho },
  { name: 'settings-account', route: '(app)/settings/account.tsx', path: '/settings/account', as: sipho },
  { name: 'settings-appearance', route: '(app)/settings/appearance.tsx', path: '/settings/appearance', as: sipho },
  { name: 'settings-calendar', route: '(app)/settings/calendar.tsx', path: '/settings/calendar', as: sipho },
  { name: 'settings-help', route: '(app)/settings/help.tsx', path: '/settings/help', as: sipho },
  { name: 'settings-legal', route: '(app)/settings/legal/[doc].tsx', path: '/settings/legal/terms', as: sipho },
  { name: 'settings-messages', route: '(app)/settings/messages.tsx', path: '/settings/messages', as: sipho },
  { name: 'settings-notifications', route: '(app)/settings/notifications.tsx', path: '/settings/notifications', as: sipho },
  { name: 'settings-privacy-policy', route: '(app)/settings/privacy-policy.tsx', path: '/settings/privacy-policy', as: sipho },
  { name: 'settings-privacy', route: '(app)/settings/privacy.tsx', path: '/settings/privacy', as: sipho },
  { name: 'settings-profile', route: '(app)/settings/profile.tsx', path: '/settings/profile', as: sipho },
  { name: 'settings-trainer', route: '(app)/settings/trainer/[id].tsx', path: `/settings/trainer/${ids.thandi}`, as: sipho },
  { name: 'settings-units', route: '(app)/settings/units.tsx', path: '/settings/units', as: sipho },
  { name: 'stories', route: '(app)/stories/[author].tsx', path: `/stories/${ids.thandi}`, as: sipho, masks: [STORY_BARS] },
  // Finding a trainer is for people without one.
  { name: 'trainers', route: '(app)/trainers/index.tsx', path: '/trainers', as: kagiso },
  { name: 'trainer', route: '(app)/trainers/[id].tsx', path: `/trainers/${ids.thandi}`, as: kagiso },
  { name: 'workout', route: '(app)/workouts/[id].tsx', path: `/workouts/${ids.planItemA}`, as: sipho },
  { name: 'workout-history', route: '(app)/workouts/history.tsx', path: '/workouts/history', as: sipho },
  // Started at a set moment of the page's time (M3a), so the stopwatch reads the same on every run.
  {
    name: 'workout-live',
    route: '(app)/workouts/live.tsx',
    path: `/workouts/live?plan=${ids.planItemA}`,
    as: sipho,
    act: (page) => startedAtSetTime(page),
  },
  { name: 'workout-log', route: '(app)/workouts/log/[id].tsx', path: `/workouts/log/${ids.log}`, as: sipho },
];
