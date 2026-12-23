// The Settings and social states of Voltrix Coach (PLAN C7, coach areas 10 and 11), beside routes.mjs's `settings`,
// `settings-account`, `settings-appearance`, `settings-help`, `settings-privacy`, `settings-profile`, `reels`, `reel`,
// `post-new` and `stories`: Settings for a trainer on her free trial, with free access, as the owner, with messages
// from Voltrix unseen, no price, the calendar link on, ghost mode on, another look, and each switch and Delete
// account; a password too short and one changed; the look chosen and saved; what clients see when the week is
// hidden or couldn't be loaded, blocked people, unblocking and its failure; the profile with no photo or location,
// with a photo and specialties, too many specialties, fields left wrong and saved; the Reels tab empty or not loaded;
// a reel that is gone or not loaded; a new story or reel before and after the Community rules, a photo chosen, a
// photo or a WebM video for a reel, and a video that couldn't be shared; and stories: someone else's, liked, one by a
// person with no name, one that has ended, stories not loaded, and one's own with one like, many, or likes not
// loaded; ghost mode's note on Home; and the app lock over a page. The rows and steps are e2e/fixtures/coach-settings.mjs. Every state is named
// settings.<what>, so `--screens 'settings*'` takes them all with routes.mjs's settings pages, while `settings-*`
// stays routes.mjs's own 13 (e2e/tests/run.test.mjs).
import { ids, people } from '../../fixtures/base.mjs';
import {
  answers,
  blocked,
  callFails,
  chooseFile,
  combine,
  BROKEN_PNG,
  dialogShown,
  expectShown,
  failing,
  expectFailed,
  failingCall,
  geolocation,
  linkOn,
  LOCATION_GLYPH,
  manyLikes,
  MEDIA,
  oneLike,
  PHOTO,
  photoUploadFails,
  press,
  pressAfter,
  pressIcon,
  profileUnreadable,
  settingsIds as s,
  tableFails,
  thandiWith,
  typeInField,
  unblockFails,
  unseenNotices,
  visibilityFails,
  visibilitySaveFails,
} from '../../fixtures/coach-settings.mjs';
import { justBeforeRecording, toastShown } from '../../fixtures/shared-blocks.mjs';
import { appLocked } from '../../lib/phone.mjs';
import { STORY_BARS } from '../../lib/record.mjs';

const thandi = people.thandi;
const fixtures = ['coach-settings'];
// Each route is written out whole, as `run.mjs coverage` reads it.
const screen = (route, path, more = {}) => ({ route, path, as: thandi, fixtures, ...more });
const settings = (more) => screen('(app)/settings/index.tsx', '/settings', more);
const account = (more) => screen('(app)/settings/account.tsx', '/settings/account', more);
const appearance = (more) => screen('(app)/settings/appearance.tsx', '/settings/appearance', more);
const calendar = (more) => screen('(app)/settings/calendar.tsx', '/settings/calendar', more);
const privacy = (more) => screen('(app)/settings/privacy.tsx', '/settings/privacy', more);
const profile = (more) => screen('(app)/settings/profile.tsx', '/settings/profile', more);
const reels = (more) => screen('(app)/(tabs)/reels.tsx', '/reels', { masks: ['video'], ...more });
const reel = (reelId, more) => screen('(app)/reel/[id].tsx', `/reel/${reelId}`, { masks: ['video'], ...more });
const newPost = (kind, more) => screen('(app)/posts/new.tsx', `/posts/new?kind=${kind}`, more);
const stories = (author, more) =>
  screen('(app)/stories/[author].tsx', `/stories/${author}`, { masks: [STORY_BARS], ...more });

// The Community rules agreed to before, on this phone (lib/posts.ts RULES_KEY).
const rulesAgreed = { 'valtrix.communityRules': 'yes' };
// Settings kept on this phone (lib/settings.tsx STORAGE_KEY): Auto with the teal button.
const autoTeal = { 'valtrix.settings': JSON.stringify({ appearance: 'system', accent: 'teal', units: 'kg', lengths: 'cm', reminder: 60, biometric: false }) };

// A toggle pressed, and the toast it raises.
async function toggleToast(page, testId) {
  await justBeforeRecording(page);
  await press(page, testId);
  await toastShown(page);
}

// Thandi's specialties as Voltrix Coach saves them (lib/specialties.ts): two of the list's.
const twoSpecialties = { specialties: ['Strength', 'Weight loss'] };
// Six already, the most a trainer can pick.
const sixSpecialties = { specialties: ['Strength', 'Weight loss', 'Muscle gain', 'HIIT', 'Running', 'Mobility'] };

export default [
  // ---------- Settings ----------
  // Lindiwe on her free trial: her plan's days left, the Subscription row that opens the plan.
  { name: 'settings.trial', ...settings({ as: people.lindiwe }) },
  { name: 'settings.free', ...settings({ hooks: thandiWith({ free_access: true }) }) },
  // The Voltrix owner: the owner centre's row, and no Delete account (nothing in the owner's inbox).
  { name: 'settings.owner', ...settings({ hooks: combine(thandiWith({ is_admin: true }), answers({ owner_badge: { open_reports: 0, urgent_reports: 0 } })) }) },
  // Two messages from Voltrix unseen; the calendar link on.
  { name: 'settings.unseen', ...settings({ hooks: combine(unseenNotices, linkOn) }) },
  // No price set, and no business name to show under her name: her email.
  { name: 'settings.no-price', ...settings({ hooks: thandiWith({ session_price_cents: null, business_name: null }) }) },
  // Ghost mode on and the week hidden: both switches.
  { name: 'settings.ghost', ...settings({ hooks: thandiWith({ ghost: true, show_week: false }) }) },
  // Each switch turned, with its toast; a switch that didn't save.
  { name: 'settings.ghost-on', ...settings(), act: (page) => toggleToast(page, 'visibility-ghost') },
  { name: 'settings.ghost-off', ...settings({ hooks: thandiWith({ ghost: true }) }), act: (page) => toggleToast(page, 'visibility-ghost') },
  { name: 'settings.week-off', ...settings(), act: (page) => toggleToast(page, 'visibility-week') },
  { name: 'settings.week-on', ...settings({ hooks: thandiWith({ show_week: false }) }), act: (page) => toggleToast(page, 'visibility-week') },
  {
    name: 'settings.visibility-failed',
    ...settings({ hooks: visibilitySaveFails }),
    act: async (page) => {
      await press(page, 'visibility-ghost');
      await page.waitForTimeout(500);
    },
  },
  // Auto with the teal button, kept on this phone: the Appearance row says so.
  { name: 'settings.look', ...settings({ storage: autoTeal }) },
  // Delete account, asked first.
  {
    name: 'settings.delete',
    ...settings(),
    act: async (page, st) => {
      await press(page, 'settings-delete-account', 'Delete account');
      await dialogShown(page, st, 'asking to delete the account');
    },
  },

  // ---------- The app lock ----------
  // Voltrix Coach locked with Face ID (components/app-lock.tsx) over a short page, which stays under it.
  { name: 'settings.app-lock', ...calendar({ storage: appLocked() }) },

  // ---------- Account and password ----------
  {
    name: 'settings.account-short',
    ...account(),
    act: async (page) => {
      await typeInField(page, 'password-new', 'New password', 'short');
      await press(page, 'password-change', 'Change password');
    },
  },
  {
    name: 'settings.account-changed',
    ...account(),
    act: async (page) => {
      await typeInField(page, 'password-new', 'New password', 'a long new password');
      await justBeforeRecording(page);
      await press(page, 'password-change', 'Change password');
      await toastShown(page);
    },
  },

  // ---------- Appearance ----------
  { name: 'settings.appearance-teal', ...appearance({ storage: autoTeal }) },
  {
    name: 'settings.appearance-saved',
    ...appearance(),
    act: (page) => press(page, 'accent-blue', 'Blue'),
  },

  // ---------- Privacy ----------
  { name: 'settings.privacy-week-hidden', ...privacy({ hooks: thandiWith({ show_week: false }) }) },
  { name: 'settings.privacy-failed', ...privacy({ hooks: visibilityFails }) },
  { name: 'settings.privacy-blocked', ...privacy({ hooks: blocked }) },
  { name: 'settings.privacy-blocked-failed', ...privacy({ hooks: failingCall('my_blocks') }) },
  {
    name: 'settings.privacy-unblocked',
    ...privacy({ hooks: blocked }),
    act: async (page) => {
      await justBeforeRecording(page);
      await press(page, `unblock-${s.musa}`, 'Unblock Musa Dube');
      await toastShown(page);
    },
  },
  {
    name: 'settings.privacy-unblock-failed',
    ...privacy({ hooks: combine(blocked, unblockFails) }),
    act: async (page) => {
      await press(page, `unblock-${s.musa}`, 'Unblock Musa Dube');
      await page.waitForTimeout(500);
    },
  },

  // ---------- Profile ----------
  // No photo, no location, nothing optional filled in.
  {
    name: 'settings.profile-empty',
    ...profile({ hooks: thandiWith({ latitude: null, longitude: null, city: null, years_experience: null, bio: null, specialties: [] }) }),
  },
  // A photo, and two specialties picked.
  { name: 'settings.profile-photo', ...profile({ hooks: thandiWith({ avatar_url: PHOTO, ...twoSpecialties }) }) },
  // A seventh specialty, when six are picked.
  {
    name: 'settings.profile-too-many',
    ...profile({ hooks: thandiWith(sixSpecialties) }),
    act: (page) => press(page, 'specialty-boxing', 'Boxing'),
  },
  // The name and business name left empty and years out of range, then Save.
  {
    name: 'settings.profile-wrong',
    ...profile(),
    act: async (page) => {
      await typeInField(page, 'profile-name', 'Your name', '');
      await typeInField(page, 'profile-business', 'Business name', '');
      await typeInField(page, 'profile-years', 'Years of experience', '61');
      await press(page, 'profile-save', 'Save profile');
    },
  },
  {
    name: 'settings.profile-saved',
    ...profile(),
    act: async (page) => {
      await justBeforeRecording(page);
      await press(page, 'profile-save', 'Save profile');
      await toastShown(page);
    },
  },

  // The profile can't be read from the server after the app opened on the phone's copy: the page's wait fails, with
  // Try again (ProfileWait).
  {
    name: 'settings.profile-wait-failed',
    ...profile(),
    act: async (page) => {
      await profileUnreadable(page);
      await expectShown(page, 'profile-wait-failed');
    },
    expectConsole: expectFailed,
  },
  // Use my location, with the browser saying no, and with no position coming.
  {
    name: 'settings.profile-location-denied',
    ...profile({ hooks: thandiWith({ latitude: null, longitude: null }) }),
    act: async (page) => {
      await geolocation(page, 'denied');
      await pressAfter(page, LOCATION_GLYPH, 'Use my location');
      await expectShown(page, 'profile-location-error');
    },
  },
  {
    name: 'settings.profile-location-failed',
    ...profile({ hooks: thandiWith({ latitude: null, longitude: null }) }),
    act: async (page) => {
      await geolocation(page, 'unavailable');
      await pressAfter(page, LOCATION_GLYPH, 'Use my location');
      await expectShown(page, 'profile-location-error');
    },
  },
  // A new photo chosen, whose upload fails: the photo isn't saved.
  {
    name: 'settings.profile-photo-failed',
    ...profile(),
    act: async (page) => {
      await photoUploadFails(page);
      await expectShown(page, 'profile-photo-error');
    },
    expectConsole: [/status of 500/],
  },

  // ---------- Reels ----------
  { name: 'settings.reels-empty', ...reels({ hooks: answers({ feed_reels_v2: [] }) }) },
  { name: 'settings.reels-failed', ...reels({ hooks: callFails('feed_reels_v2', 'feed_reels') }) },
  { name: 'settings.reels-offline', ...reels({ hooks: failingCall('feed_reels_v2') }) },
  { name: 'settings.reel-gone', ...reel(s.missingReel) },
  { name: 'settings.reel-failed', ...reel(ids.reel, { hooks: failingCall('reels_by_ids') }) },

  // ---------- A new story or reel ----------
  // A story before the Community rules are agreed to; a story and a reel after.
  { name: 'settings.post-story-rules', ...newPost('story') },
  { name: 'settings.post-story', ...newPost('story', { storage: rulesAgreed }) },
  { name: 'settings.post-reel', ...newPost('reel', { storage: rulesAgreed }) },
  // A photo chosen for a story: its preview and Share to your story.
  {
    name: 'settings.post-story-picked',
    ...newPost('story', { storage: rulesAgreed }),
    act: (page) => chooseFile(page, MEDIA.photo),
  },
  // A photo, then a WebM video, chosen for a reel: both turned away.
  { name: 'settings.post-reel-photo', ...newPost('reel', { storage: rulesAgreed }), act: (page) => chooseFile(page, MEDIA.photo) },
  { name: 'settings.post-reel-webm', ...newPost('reel', { storage: rulesAgreed }), act: (page) => chooseFile(page, MEDIA.webm) },
  // An MP4 chosen for a reel: its preview, the caption and Share reel.
  {
    name: 'settings.post-reel-picked',
    ...newPost('reel', { storage: rulesAgreed }),
    masks: ['video'],
    act: (page) => chooseFile(page, MEDIA.mp4),
  },
  // A file that isn't a picture chosen for a story: the app can't open it.
  {
    name: 'settings.post-story-unreadable',
    ...newPost('story', { storage: rulesAgreed }),
    act: async (page) => {
      await chooseFile(page, BROKEN_PNG);
      await page.waitForTimeout(500);
    },
  },
  // A story that couldn't be shared (the server refused the post after its photo was uploaded).
  {
    name: 'settings.post-story-failed',
    ...newPost('story', {
      storage: rulesAgreed,
      hooks: tableFails('posts', 'POST'),
    }),
    act: async (page) => {
      await chooseFile(page, MEDIA.photo);
      await press(page, 'post-share', 'Share to your story');
      await page.waitForTimeout(500);
    },
  },

  // ---------- Stories ----------
  { name: 'settings.story-theirs', ...stories(ids.johan) },
  { name: 'settings.story-liked', ...stories(ids.johan), act: (page) => pressIcon(page, 'heartOutline', 'Like story') },
  { name: 'settings.story-nameless', ...stories(s.nameless) },
  // Someone with no story left: the story has ended.
  { name: 'settings.story-ended', ...stories(ids.kagiso) },
  { name: 'settings.story-failed', ...stories(ids.thandi, { hooks: callFails('feed_stories') }) },
  // One's own story: one like, 1,234 likes (compact), and the likes not loaded.
  { name: 'settings.story-one-like', ...stories(ids.thandi, { hooks: oneLike }) },
  { name: 'settings.story-many-likes', ...stories(ids.thandi, { hooks: manyLikes }) },
  { name: 'settings.story-likes-unknown', ...stories(ids.thandi, { hooks: failingCall('post_counts') }) },

  // ---------- Ghost mode's note on Home ----------
  {
    name: 'settings.home-ghost',
    ...screen('(app)/(tabs)/index.tsx', '/', { hooks: thandiWith({ ghost: true }) }),
    act: (page) => expectShown(page, 'home-ghost-note'),
  },
];
