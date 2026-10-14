# Notes for the app reviewers

Paste-ready notes for Apple App Review and Google Play's App access form, one set per app. Before pasting, replace every `[IN SQUARE BRACKETS]` placeholder with the real detail. `node store/check.mjs` keeps each block within the store's length limit and lists the placeholders still to fill.

## Before you submit

1. Make two demo accounts on the live service, with a strong password each:
   - a **demo trainer** in Voltrix Coach who has finished set-up, has free access that won't run out during review, and has a few clients, a program, sessions (one online), chats and money records;
   - a **demo client** in Voltrix, connected to that demo trainer, with a program, a booked session, a food diary, progress entries and a filled-in health form.
2. Sign in to both once yourself and accept the Terms, so you know the accounts work.
3. Don't use the owner account for either. Owner accounts can't be deleted in the app, and reviewers will try.
4. Apple's sign-in fields take the email and password separately. Paste them there as well as in the notes.

## Voltrix: Apple App Review notes

```text apple-notes-client
ABOUT THE APP
Voltrix is the client half of a two-app service for personal training. Clients use Voltrix (this app) to follow the plan their personal trainer sets, book sessions, keep a food diary and track their progress. Trainers run their business in a separate app, Voltrix Coach. The two apps serve different people with different jobs, like a rider app and a driver app. Trainers can also sign in here with the same account; a client account can't use Voltrix Coach.

DEMO ACCOUNT
A client connected to a demo trainer, with a program, a booked session, chats and progress.
Email: [REVIEW CLIENT EMAIL]
Password: [REVIEW CLIENT PASSWORD]

FIRST SCREEN AFTER SIGN-IN
"Before you start" shows the key points of our Terms. Tick the three boxes (18 or older; Terms and Community Rules; Health and Safety Notice) and tap "Agree and continue". It shows again only when our Terms change.

WHERE TO FIND THINGS
- Home: today's workout (tap Start), habits, the weekly check-in, and shortcuts to Progress, Habits and History. The gear at the top opens Settings.
- Plan tab: Workouts (the trainer's program, and Workout history) and Sessions (tap "Book a session").
- Nutrition tab: the food diary. Scan a barcode, search, or add your own food. Food data comes from Open Food Facts.
- Chats tab: chat with the trainer. The video and voice call buttons are at the top of a chat. A call connects only when the other person answers, so testing one needs the demo trainer signed in to Voltrix Coach on a second device.
- Reels tab: stories and reels from everyone on Voltrix. Posts, comments and people can be reported and blocked.
- Settings: Health form, Calendar link, Notifications, Appearance, Privacy, Help (Terms and Privacy Policy) and "Join a trainer with a code".
- Find a trainer shows on Home, Plan and Chats for a client with no trainer yet. A new account you create sees it straight away. Sorting by distance asks for location, which is rounded to about 1 km and never kept.

ACCOUNT DELETION
Settings, scroll to the bottom, "Delete account", then confirm. The same link is on the "Before you start" screen. Anyone who can't sign in can use https://getvoltrix.app/delete-account.

PAYMENTS
Voltrix is free for clients and nothing can be bought in the app. Clients pay their trainer directly, outside the app, for personal training.

SAFETY
Everyone must be 18 or older and agree to our Terms and Community Rules, which have zero tolerance for objectionable content and abusive users. Stories, reels, comments and people can be reported, and people can be blocked. Several reports hide a post automatically until we review it, and we can remove posts and suspend accounts.

HEALTH
Voltrix gives no medical advice. People accept a Health and Safety Notice before using the app, and the health form tells them to check with their doctor when an answer suggests a risk.

CONTACT
[REVIEW CONTACT NAME], [REVIEW CONTACT EMAIL], [REVIEW CONTACT PHONE]
```

## Voltrix Coach: Apple App Review notes

```text apple-notes-coach
ABOUT THE APP
Voltrix Coach is the trainer half of a two-app service for personal training. Personal trainers use it to run their business: clients, programs, calendar, bookings, money records and chat. Their clients use a separate app, Voltrix, to follow the plan, book sessions, log food and track progress. The two apps serve different people with different jobs, like a driver app and a rider app. A client account can't use this app; it sees "This is a client account".

DEMO ACCOUNT
A trainer with clients, programs, sessions, chats and money records, and full access.
Email: [REVIEW TRAINER EMAIL]
Password: [REVIEW TRAINER PASSWORD]

FIRST SCREEN AFTER SIGN-IN
"Before you start" shows the key points of our Terms. Tick the three boxes (18 or older; Terms and Community Rules; Health and Safety Notice) and tap "Agree and continue". It shows again only when our Terms change.

WHERE TO FIND THINGS
- Home: today's sessions, Needs you, requests, updates and earnings. The shortcuts add a client, book a session, build a workout, open the exercise library and open Reels. The gear at the top opens Settings.
- Clients tab: every client. Open one for their Overview, Plan and Progress, their sessions, health form and money. "Add client" then sends an invite by WhatsApp or any other app.
- Programs tab: programs, workouts, Voltrix templates and the exercise library.
- Calendar tab: sessions in person or online, blocked time and weekly repeats.
- Chat tab: chats with clients. The video and voice call buttons are at the top of a chat. A call connects only when the other person answers, so testing one needs the demo client signed in to Voltrix on a second device.
- Reels: stories and reels from everyone on Voltrix, from the Home shortcuts. Posts, comments and people can be reported and blocked.
- Settings: profile, Sessions and prices, Online booking, Calendar link, Appearance, Privacy, Help, and the ghost mode switch.

ACCOUNT DELETION
Settings, scroll to the bottom, "Delete account", then confirm. The same link is on the "Before you start" screen and on the set-up screen. Anyone who can't sign in can use https://getvoltrix.app/delete-account.

PAYMENTS
Nothing can be bought in the app, and the app takes no payments. The money screens are the trainer's own records of what clients paid them directly, outside the app, for personal training.

SAFETY
Everyone must be 18 or older and agree to our Terms and Community Rules, which have zero tolerance for objectionable content and abusive users. Stories, reels, comments and people can be reported, and people can be blocked. Several reports hide a post automatically until we review it, and we can remove posts and suspend accounts.

HEALTH
Voltrix gives no medical advice. People accept a Health and Safety Notice before using the app. Trainers see a client's health form only while they train together.

CONTACT
[REVIEW CONTACT NAME], [REVIEW CONTACT EMAIL], [REVIEW CONTACT PHONE]
```

## Voltrix: Google Play App access instructions

```text play-access-client
Sign in with the demo client account. On "Before you start", tick the three boxes and tap "Agree and continue". Email: [REVIEW CLIENT EMAIL] Password: [REVIEW CLIENT PASSWORD]. To delete the account: Settings (gear at the top of Home), bottom of the page, "Delete account".
```

## Voltrix Coach: Google Play App access instructions

```text play-access-coach
Sign in with the demo trainer account. On "Before you start", tick the three boxes and tap "Agree and continue". Email: [REVIEW TRAINER EMAIL] Password: [REVIEW TRAINER PASSWORD]. To delete the account: Settings (gear at the top of Home), bottom of the page, "Delete account".
```

## If a reviewer asks

- **Why two apps?** Trainers and clients do different jobs. Putting a business tool and a client app into one app would give each person screens they never use. Each app works on its own with a real account, and the client app is useful from the first day: the food diary, habits, progress and the Trainers list need no trainer.
- **Calls:** calls are made with WebRTC inside a web view, and go straight between the two phones. When a network blocks that, and the call relay is set up, a call goes through Cloudflare's relay instead, still encrypted end to end. Nothing is recorded.
- **Location:** only "Nearest to me" in the Trainers list (Voltrix) and the trainer's own profile location (Voltrix Coach) use it, and both round it to about 1 km.
