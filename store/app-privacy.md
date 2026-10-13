# Apple: App Privacy answers

The answers for App Store Connect, App Privacy, one set for each app. They match the apps at commit ff35ab3, the companies that help run Voltrix from Release B+1, and the Privacy Policy the apps and the website show (written in `scripts/legal/content/privacy.mjs`).

How Apple counts things:

- **Collected** means the data leaves the phone and is kept longer than it takes to answer the request. Something used once and dropped straight away (like a food lookup) is not collected.
- **Linked to the person** means it is tied to their account. In Voltrix everything collected is tied to the account.
- **Tracking** means using data with other companies' data for advertising, or sharing it with data brokers. Voltrix never tracks anyone.

## Questions asked once for each app

| Question                                                        | Answer                                                                                                                                                                                  |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Do you or your third-party partners collect data from this app? | Yes                                                                                                                                                                                     |
| Is any data used to track people?                               | No, for every data type                                                                                                                                                                 |
| Is the data linked to the person's identity?                    | Yes, for every data type                                                                                                                                                                |
| Purposes                                                        | App Functionality only, for every data type. Apple counts security and fraud prevention as App Functionality. Nothing is used for analytics, advertising, marketing or personalisation. |
| Privacy Policy URL                                              | `https://getvoltrix.app/privacy`                                                                                                                                                        |

## Voltrix (com.voltrix.client)

| Apple data type                       | Collected | What it is in Voltrix                                                                                                                                                                                                                   |
| ------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contact Info: Name                    | Yes       | The account name.                                                                                                                                                                                                                       |
| Contact Info: Email Address           | Yes       | Sign-in and account emails.                                                                                                                                                                                                             |
| Contact Info: Phone Number            | Yes       | The number someone chooses to send when asking a trainer to train them.                                                                                                                                                                 |
| Contact Info: Other User Contact Info | Yes       | The emergency contact on the health form.                                                                                                                                                                                               |
| Contact Info: Physical Address        | No        |                                                                                                                                                                                                                                         |
| Health & Fitness: Health              | Yes       | Health form answers, weight, body measurements, the food diary and check-in answers.                                                                                                                                                    |
| Health & Fitness: Fitness             | Yes       | Workouts, sets, personal bests, habits and sessions.                                                                                                                                                                                    |
| Financial Info                        | No        | Clients never see prices or payments.                                                                                                                                                                                                   |
| Location: Precise Location            | No        | The app never sends a location finer than about 1 km (two decimal places).                                                                                                                                                              |
| Location: Coarse Location             | Yes       | When someone sorts trainers by "Nearest to me", the phone sends its location rounded to about 1 km to work out the distances. It isn't kept, so Apple would allow leaving it out, but it is declared because the app asks for location. |
| Sensitive Info                        | Yes       | The health form asks whether the person is pregnant or has given birth in the last 6 months (`supabase/migrations/20261011120000_round3.sql`). Apple lists pregnancy as sensitive information.                                          |
| Contacts                              | No        | The app never reads the phone's contacts.                                                                                                                                                                                               |
| User Content: Emails or Text Messages | Yes       | Chat messages, the note sent when asking a trainer, and the note added when booking a session. Apple puts in-app messages here.                                                                                                         |
| User Content: Photos or Videos        | Yes       | Profile photo, progress photos, chat photos, stories and reels.                                                                                                                                                                         |
| User Content: Audio Data              | No        | Calls go straight between the two phones, or through a call relay when they can't, encrypted end to end either way, and are never recorded.                                                                                             |
| User Content: Customer Support        | No        | Questions to Voltrix go by email, outside the app.                                                                                                                                                                                      |
| User Content: Other User Content      | Yes       | Captions, comments, check-in wins and struggles, and reports with their notes.                                                                                                                                                          |
| Browsing History                      | No        |                                                                                                                                                                                                                                         |
| Search History                        | No        | Food lookups go straight to Open Food Facts and Voltrix doesn't keep them. Open Food Facts has no code inside the app, so it isn't a "third-party partner" in Apple's sense.                                                            |
| Identifiers: User ID                  | Yes       | The account's id.                                                                                                                                                                                                                       |
| Identifiers: Device ID                | Yes       | A coded (one-way) copy of an id the app makes and of the iPhone's own id for the app (identifierForVendor), used to stop suspended people coming back. Never the advertising identifier.                                                |
| Purchases                             | No        | Nothing can be bought in the app.                                                                                                                                                                                                       |
| Usage Data: Product Interaction       | Yes       | Likes, when a chat was last read, call records (who called whom, voice or video, start and end) and each Terms acceptance.                                                                                                              |
| Usage Data: Advertising Data          | No        |                                                                                                                                                                                                                                         |
| Diagnostics                           | No        | No crash or analytics tools are in the app.                                                                                                                                                                                             |
| Surroundings, Body                    | No        |                                                                                                                                                                                                                                         |
| Other Data Types                      | Yes       | The phone's model, system version and app version, and when it was first and last used, kept for safety.                                                                                                                                |

## Voltrix Coach (com.voltrix.coach)

| Apple data type                                               | Collected | What it is in Voltrix Coach                                                                                               |
| ------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------- |
| Contact Info: Name                                            | Yes       | The trainer's name and business name, and the names of clients the trainer adds.                                          |
| Contact Info: Email Address                                   | Yes       | Sign-in, account emails, and clients' email addresses the trainer adds.                                                   |
| Contact Info: Phone Number                                    | Yes       | Clients' phone numbers the trainer adds, for WhatsApp invites.                                                            |
| Contact Info: Physical Address, Other User Contact Info       | No        | The profile shows a city, not an address.                                                                                 |
| Health & Fitness: Health                                      | Yes       | Notes about clients (for example injuries), the date a client's doctor gave the OK, and nutrition targets.                |
| Health & Fitness: Fitness                                     | Yes       | Programs, workouts, exercises and sessions.                                                                               |
| Financial Info: Other Financial Info                          | Yes       | The trainer's own records of prices, packs, payments and what clients owe. Voltrix moves no money.                        |
| Financial Info: Payment Info, Credit Info                     | No        |                                                                                                                           |
| Location: Coarse Location                                     | Yes       | The trainer's location, rounded to about 1 km and kept on the profile, so clients can see how far away the trainer is.    |
| Location: Precise Location                                    | No        |                                                                                                                           |
| Sensitive Info                                                | No        | Trainers read a client's health form in this app but never enter or change the answers, so this app doesn't collect them. |
| Contacts                                                      | No        |                                                                                                                           |
| User Content: Emails or Text Messages                         | Yes       | Chat messages and replies to check-ins.                                                                                   |
| User Content: Photos or Videos                                | Yes       | Profile photo, chat photos, exercise demo videos, workout videos, stories and reels.                                      |
| User Content: Audio Data, Customer Support                    | No        |                                                                                                                           |
| User Content: Other User Content                              | Yes       | Program and workout names and notes, session notes, client goals, captions, comments, and reports with their notes.       |
| Browsing History, Search History                              | No        |                                                                                                                           |
| Identifiers: User ID                                          | Yes       | The account's id.                                                                                                         |
| Identifiers: Device ID                                        | Yes       | The same coded phone ids as in Voltrix.                                                                                   |
| Purchases                                                     | No        |                                                                                                                           |
| Usage Data: Product Interaction                               | Yes       | Likes, when a chat was last read, call records and each Terms acceptance.                                                 |
| Usage Data: Advertising Data, Diagnostics, Surroundings, Body | No        |                                                                                                                           |
| Other Data Types                                              | Yes       | Phone model, system version, app version, first and last used.                                                            |

## Notes

- **Notifications on iPhone** aren't built yet (package R10). When they are, the push token is a Device ID, which is already declared, so nothing above changes. The Privacy Policy already names Apple's Push Notification service (Release B+1).
- **Companies that work for us** (Supabase, Resend for account emails, Cloudflare's call relay, Apple's and Google's push services) have no code in the app and use the data only for us, so they don't change any answer above. Cloudflare's relay sees internet addresses and times, never the call.
- **Face ID and Touch ID** happen on the iPhone. Voltrix never receives a face or fingerprint, so nothing is declared for them.
- **Why Search History differs from Google:** Google counts anything that leaves the phone, so `data-safety.md` declares food lookups. Apple counts only what Voltrix, or code from another company inside the app, can keep. Food lookups go straight to Open Food Facts, which has no code in the app, so they are not declared here.
- **The iPhone privacy manifest** (`PrivacyInfo.xcprivacy`, made by package R1) must list the same data types as this page, with tracking off.
- **Correction to the design notes:** the design (§2.9) put chat messages under "Other User Content" and left out Sensitive Info. The table above uses Apple's own types: "Emails or Text Messages", and Sensitive Info for the pregnancy question.
