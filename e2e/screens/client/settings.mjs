// The Settings, Chats tab and social states of Voltrix (PLAN K5, client areas 9, 10, 11, 14, 15 and 16), beside
// routes.mjs's `settings`, `settings-account`, `settings-appearance`, `settings-calendar`, `settings-help`,
// `settings-privacy`, `settings-profile`, `chats`, `reels`, `reel`, `post-new` and `stories`: Settings with no trainer,
// archived by a trainer, the trainers not loaded, the account not loaded, a trainer's account, the owner, unseen
// messages, a signed health form and the calendar link on, another look, and Delete account (asked, and stopped when
// the progress photos can't be removed); the reminder off and blocked; a password too short and one changed, and a
// trainer's account page; the look chosen and saved; the calendar link for a trainer and not loaded; privacy with no
// trainer, blocked people, unblocking and its failure; the profile with a photo, a name left empty, saved, not loaded,
// and a photo that didn't save; the Chats tab with one invite, two, one from a trainer with no name, a trainer and no
// chats, and nobody; Join video call on Home and Sessions; the Reels tab empty or not loaded; a reel that is gone or
// not loaded; a new story or reel before and after the Community rules, a photo chosen, a photo or a WebM video for a
// reel, a file that isn't a picture, and a story that couldn't be shared; and stories: a client's, liked, one by a
// person with no name, one that has ended, stories not loaded, and one's own with one like, many, or likes not
// loaded; and the app lock over a page. The rows and steps are e2e/fixtures/client-settings.mjs (and the generic steps of
// e2e/fixtures/coach-settings.mjs).
//
// Settings states are named settings.<what>, as Voltrix Coach's are (e2e/tests/run.test.mjs pins `settings-*` to
// routes.mjs's own); the others are named after their screen (chats-, reels-, reel-, post-new-, stories-), so the
// sweep 'settings*,chats*,reel*,post-new*,stories*' takes them all.
import { ids, people } from '../../fixtures/base.mjs';
import {
  archived,
  blocked as blockedPeople,
  clientSettingsIds as s,
  healthSigned,
  invitesFor,
  linkOn,
  manyLikes,
  oneLike,
  onlineNow,
  PHOTO,
  profileUnreadable,
  profileWith,
  progressPhotosFail,
  STORY_PNG,
  unseenNotices,
} from '../../fixtures/client-settings.mjs';
import {
  answers,
  BROKEN_PNG,
  callFails,
  chooseFile,
  combine,
  dialogShown,
  expectShown,
  failingCall,
  MEDIA,
  press,
  pressIcon,
  tableFails,
  typeInField,
} from '../../fixtures/coach-settings.mjs';
import { justBeforeRecording, toastShown } from '../../fixtures/shared-blocks.mjs';
import { appLocked } from '../../lib/phone.mjs';
import { STORY_BARS } from '../../lib/record.mjs';

const sipho = people.sipho;
const fixtures = ['client-settings'];
// Each route is written out whole, as `run.mjs coverage` reads it.
const screen = (route, path, more = {}) => ({ route, path, as: sipho, fixtures, ...more });
const settings = (more) => screen('(app)/settings/index.tsx', '/settings', more);
const account = (more) => screen('(app)/settings/account.tsx', '/settings/account', more);
const appearance = (more) => screen('(app)/settings/appearance.tsx', '/settings/appearance', more);
const calendar = (more) => screen('(app)/settings/calendar.tsx', '/settings/calendar', more);
const notifications = (more) => screen('(app)/settings/notifications.tsx', '/settings/notifications', more);
const privacy = (more) => screen('(app)/settings/privacy.tsx', '/settings/privacy', more);
const profile = (more) => screen('(app)/settings/profile.tsx', '/settings/profile', more);
const chats = (more) => screen('(app)/(tabs)/chats.tsx', '/chats', more);
const reels = (more) => screen('(app)/(tabs)/reels.tsx', '/reels', { masks: ['video'], ...more });
const reel = (reelId, more) => screen('(app)/reel/[id].tsx', `/reel/${reelId}`, { masks: ['video'], ...more });
const newPost = (kind, more) => screen('(app)/posts/new.tsx', `/posts/new?kind=${kind}`, more);
const stories = (author, more) =>
  screen('(app)/stories/[author].tsx', `/stories/${author}`, { masks: [STORY_BARS], ...more });

// The Community rules agreed to before, on this phone (lib/posts.ts RULES_KEY).
const rulesAgreed = { 'valtrix.communityRules': 'yes' };
// Settings kept on this phone (lib/settings.tsx STORAGE_KEY): Auto with the teal button.
const look = (fields) => ({
  'valtrix.settings': JSON.stringify({ appearance: 'system', accent: 'teal', units: 'kg', lengths: 'cm', reminder: 30, biometric: false, ...fields }),
});
const autoTeal = look({});

// A press, and the toast it raises.
async function pressToast(page, testId, english) {
  await justBeforeRecording(page);
  await press(page, testId, english);
  await toastShown(page);
}

export default [
  // ---------- Settings ----------
  // Kagiso has no trainer yet: "No trainer yet", and Join a trainer with a code.
  { name: 'settings.no-trainer', ...settings({ as: people.kagiso }) },
  // Thandi archived Sipho for now: her row says so, with its pill.
  { name: 'settings.archived', ...settings({ hooks: archived }) },
  // The trainers couldn't be loaded.
  { name: 'settings.trainers-failed', ...settings({ hooks: callFails('my_trainers_v2') }) },
  // The account details couldn't be loaded and the phone has no copy: Try again.
  { name: 'settings.profile-retry', ...settings({ hooks: profileUnreadable }) },
  // Thandi, a trainer, signed in here: the calendar link is Voltrix Coach's, and her account is deleted there.
  { name: 'settings.trainer', ...settings({ as: people.thandi }) },
  // The Voltrix owner: the owner centre's row, and no Delete account.
  {
    name: 'settings.owner',
    ...settings({ hooks: combine(profileWith({ is_admin: true }), answers({ owner_badge: { open_reports: 0, urgent_reports: 0 } })) }),
  },
  // Two messages from Voltrix unseen; the health form signed; the calendar link on.
  { name: 'settings.unseen', ...settings({ hooks: combine(unseenNotices, healthSigned, linkOn) }) },
  // Auto with the teal button, and no name: the Appearance row says so, and the profile row says "Your profile".
  { name: 'settings.look', ...settings({ storage: autoTeal, hooks: profileWith({ full_name: null }) }) },
  // Delete account, asked first.
  {
    name: 'settings.delete',
    ...settings(),
    act: async (page, st) => {
      await press(page, 'settings-delete-account', 'Delete account');
      await dialogShown(page, st, 'asking to delete the account');
    },
  },
  // Deleting stops when the progress photos can't be removed. The dialog is answered Yes.
  {
    name: 'settings.delete-photos-failed',
    ...settings({ hooks: { expectConsole: [/status of 500/] } }),
    act: async (page) => {
      await progressPhotosFail(page);
      page.removeAllListeners('dialog');
      page.on('dialog', (d) => d.accept().catch(() => {}));
      await press(page, 'settings-delete-account', 'Delete account');
      await expectShown(page, 'delete-account-error', 'Your progress photos couldn’t be removed. Check your connection and try again.');
    },
  },

  // ---------- The app lock ----------
  // Voltrix locked with Face ID (components/app-lock.tsx) over a short page, which stays under it.
  { name: 'settings.app-lock', ...calendar({ storage: appLocked() }) },

  // ---------- Before each session (Settings › Notifications) ----------
  { name: 'settings.reminder-off', ...notifications({ storage: look({ accent: 'orange', reminder: 0 }) }) },
  // A time picked while the browser blocks notifications.
  {
    name: 'settings.reminder-blocked',
    ...notifications(),
    act: async (page) => {
      // Picking a time saves it ("Saved", a toast) before the browser's answer: held on screen on both builds.
      await pressToast(page, 'reminder-60', '1 hour');
      await expectShown(page, 'reminder-blocked', 'Notifications are blocked in this browser. Allow them for this site, then pick a time again.');
    },
  },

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
      await pressToast(page, 'password-change', 'Change password');
    },
  },
  { name: 'settings.account-trainer', ...account({ as: people.thandi }) },

  // ---------- Appearance ----------
  { name: 'settings.appearance-teal', ...appearance({ storage: autoTeal }) },
  { name: 'settings.appearance-saved', ...appearance(), act: (page) => press(page, 'accent-blue', 'Blue') },

  // ---------- Calendar link ----------
  { name: 'settings.calendar-trainer', ...calendar({ as: people.thandi }) },
  { name: 'settings.calendar-wait-failed', ...calendar({ hooks: profileUnreadable }) },

  // ---------- Privacy ----------
  { name: 'settings.privacy-no-trainer', ...privacy({ as: people.kagiso }) },
  { name: 'settings.privacy-blocked', ...privacy({ hooks: blockedPeople }) },
  { name: 'settings.privacy-blocked-failed', ...privacy({ hooks: failingCall('my_blocks') }) },
  {
    name: 'settings.privacy-unblocked',
    ...privacy({ hooks: blockedPeople }),
    act: (page) => pressToast(page, `unblock-${s.musa}`, 'Unblock Musa Dube'),
  },
  {
    name: 'settings.privacy-unblocked-nameless',
    ...privacy({ hooks: blockedPeople }),
    act: (page) => pressToast(page, `unblock-${s.nameless}`, 'Unblock Voltrix member'),
  },
  {
    name: 'settings.privacy-unblock-failed',
    ...privacy({ hooks: combine(blockedPeople, tableFails('user_blocks', 'DELETE')) }),
    act: async (page) => {
      await press(page, `unblock-${s.musa}`, 'Unblock Musa Dube');
      await page.waitForTimeout(500);
    },
  },

  // ---------- Profile ----------
  { name: 'settings.profile-photo', ...profile({ hooks: profileWith({ avatar_url: PHOTO }) }) },
  // The name left empty, then Save name.
  {
    name: 'settings.profile-no-name',
    ...profile(),
    act: async (page) => {
      await typeInField(page, 'profile-name', 'Your name', '');
      await typeInField(page, 'profile-name', 'Your name', ' ');
      await press(page, 'profile-save', 'Save name');
    },
  },
  {
    name: 'settings.profile-saved',
    ...profile(),
    act: async (page) => {
      await typeInField(page, 'profile-name', 'Your name', 'Sipho M. Ndlovu');
      await pressToast(page, 'profile-save', 'Save name');
    },
  },
  { name: 'settings.profile-wait-failed', ...profile({ hooks: profileUnreadable }) },
  // The photo removed.
  {
    name: 'settings.profile-photo-removed',
    ...profile({ hooks: profileWith({ avatar_url: PHOTO }) }),
    act: (page) => pressToast(page, 'profile-photo-remove', 'Remove'),
  },
  // A new photo chosen, whose upload fails: the photo isn't saved.
  {
    name: 'settings.profile-photo-failed',
    ...profile({ hooks: { expectConsole: [/status of 500/] } }),
    act: async (page) => {
      await page.route(
        (u) => u.pathname.startsWith('/storage/v1/object/avatars/'),
        (route) =>
          route.request().method() === 'POST'
            ? route.fulfill({
                status: 500,
                headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
                body: JSON.stringify({ statusCode: '500', error: 'internal', message: 'internal error' }),
              })
            : route.fallback(),
      );
      const chooser = page.waitForEvent('filechooser', { timeout: 10000 }).catch(() => null);
      await press(page, 'profile-photo-change', 'Add a photo');
      const picker = await chooser;
      if (picker) await picker.setFiles(STORY_PNG).catch(() => {});
      await expectShown(page, 'profile-photo-error', 'The photo could not be saved.');
    },
  },

  // ---------- The Chats tab with no chats yet ----------
  { name: 'chats-invite', ...chats({ as: people.kagiso, hooks: invitesFor() }) },
  { name: 'chats-invites', ...chats({ as: people.kagiso, hooks: invitesFor({ two: true }) }) },
  { name: 'chats-invite-nameless', ...chats({ as: people.kagiso, hooks: invitesFor({ nameless: true }) }) },
  { name: 'chats-none', ...chats({ as: people.kagiso }) },
  // A trainer and no chats: Lerato's chat with Thandi has no messages yet in this state.
  {
    name: 'chats-trainer',
    ...chats({ as: people.lerato, hooks: answers({ my_chats: [] }) }),
  },

  // ---------- Join video call ----------
  { name: 'chats-join-home', ...screen('(app)/(tabs)/index.tsx', '/', { as: people.lerato, hooks: onlineNow }) },
  { name: 'chats-join-sessions', ...screen('(app)/sessions.tsx', '/sessions', { as: people.lerato, hooks: onlineNow }) },

  // ---------- Reels ----------
  { name: 'reels-empty', ...reels({ hooks: answers({ feed_reels_v2: [] }) }) },
  { name: 'reels-failed', ...reels({ hooks: callFails('feed_reels_v2', 'feed_reels') }) },
  { name: 'reels-offline', ...reels({ hooks: failingCall('feed_reels_v2') }) },
  { name: 'reel-gone', ...reel(s.missingReel) },
  { name: 'reel-failed', ...reel(ids.reel, { hooks: failingCall('reels_by_ids') }) },

  // ---------- A new story or reel ----------
  // A story before the Community rules are agreed to; a story and a reel after.
  { name: 'post-new-story-rules', ...newPost('story') },
  { name: 'post-new-story', ...newPost('story', { storage: rulesAgreed }) },
  { name: 'post-new-reel', ...newPost('reel', { storage: rulesAgreed }) },
  // A photo chosen for a story: its preview and Share to your story.
  { name: 'post-new-story-picked', ...newPost('story', { storage: rulesAgreed }), act: (page) => chooseFile(page, MEDIA.photo) },
  // A photo, then a WebM video, chosen for a reel: both turned away.
  { name: 'post-new-reel-photo', ...newPost('reel', { storage: rulesAgreed }), act: (page) => chooseFile(page, MEDIA.photo) },
  { name: 'post-new-reel-webm', ...newPost('reel', { storage: rulesAgreed }), act: (page) => chooseFile(page, MEDIA.webm) },
  // An MP4 chosen for a reel: its preview, the caption and Share reel.
  {
    name: 'post-new-reel-picked',
    ...newPost('reel', { storage: rulesAgreed }),
    masks: ['video'],
    act: (page) => chooseFile(page, MEDIA.mp4),
  },
  // A file that isn't a picture chosen for a story: the app can't open it.
  {
    name: 'post-new-story-unreadable',
    ...newPost('story', { storage: rulesAgreed }),
    act: async (page) => {
      await chooseFile(page, BROKEN_PNG);
      await page.waitForTimeout(500);
    },
  },
  // A story that couldn't be shared (the server refused the post after its photo was uploaded).
  {
    name: 'post-new-story-failed',
    ...newPost('story', { storage: rulesAgreed, hooks: tableFails('posts', 'POST') }),
    act: async (page) => {
      await chooseFile(page, MEDIA.photo);
      await press(page, 'post-share', 'Share to your story');
      await page.waitForTimeout(500);
    },
  },

  // ---------- Stories ----------
  // A client's story (Lerato's), liked; a person with no name; a trainer's (routes.mjs's `stories`, Thandi's).
  { name: 'stories-theirs', ...stories(ids.lerato) },
  { name: 'stories-liked', ...stories(ids.lerato), act: (page) => pressIcon(page, 'heartOutline', 'Like story') },
  { name: 'stories-nameless', ...stories(s.nameless) },
  // Someone with no story left: the story has ended.
  { name: 'stories-ended', ...stories(ids.kagiso) },
  { name: 'stories-failed', ...stories(ids.sipho, { hooks: callFails('feed_stories') }) },
  // One's own story: no likes, one like, 1,234 likes (compact), and the likes not loaded.
  { name: 'stories-mine', ...stories(ids.sipho) },
  { name: 'stories-one-like', ...stories(ids.sipho, { hooks: oneLike }) },
  { name: 'stories-many-likes', ...stories(ids.sipho, { hooks: manyLikes }) },
  { name: 'stories-likes-unknown', ...stories(ids.sipho, { hooks: failingCall('post_counts') }) },
];
