# Content rating answers

The same answers work for both apps unless a line says otherwise. Google Play and the Microsoft Store use the IARC questionnaire; Apple has its own.

Voltrix is for adults only. The Terms say "18 or older", and the store listings say it too. The questionnaires rate what is in the app, so the IARC result may come out lower than 18. That is normal: the 18+ rule comes from the Terms, the sign-up screen and the Play target audience setting (see `declarations.md`).

## IARC (Google Play and Microsoft Store)

| Question                                                                   | Answer                                  | Why                                                                                                                                                                                             |
| -------------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Email address for the rating certificate                                   | The public Voltrix email, once it works | Not set up yet.                                                                                                                                                                                 |
| Category                                                                   | All other app types (not a game)        | A personal training app: workouts, bookings, food diary, chat.                                                                                                                                  |
| Violence of any kind                                                       | No                                      |                                                                                                                                                                                                 |
| Fear or horror                                                             | No                                      |                                                                                                                                                                                                 |
| Sexual content or nudity                                                   | No                                      | Progress photos are private between a client and their trainers. The Community Rules ban sexual content and nudity in stories, reels and comments.                                              |
| Crude humour                                                               | No                                      |                                                                                                                                                                                                 |
| Bad language                                                               | No                                      | The app's own words never swear. User posts are covered by "users can interact" below.                                                                                                          |
| Drugs, alcohol or tobacco                                                  | No                                      | Nothing in the app shows or promotes them. The food database can return any product a person searches for, including drinks, with its calories; that is a plain nutrition lookup.               |
| Gambling, simulated gambling, contests, loot boxes                         | No                                      |                                                                                                                                                                                                 |
| Does the app let users interact or exchange content?                       | Yes                                     | Chat between a trainer and their clients, voice and video calls, and stories, reels and comments seen by everyone signed in.                                                                    |
| Does the app share the user's current location with other users?           | No                                      | No one sees anyone's location. Clients see how far away a trainer is, worked out from a location the trainer chose and rounded to about 1 km. A client's own location is never shown to anyone. |
| Does the app share personal information the user gives with third parties? | No                                      | Only with companies that work for Voltrix, such as hosting and notifications. Other people in the app see only what the person chooses to show them, such as a profile, posts and chats.        |
| Does the app allow digital purchases?                                      | No                                      | Nothing can be bought in either app.                                                                                                                                                            |
| Does the app give unrestricted internet access?                            | No                                      | No web browser inside the app. Links open outside it.                                                                                                                                           |
| Is it a web browser or search engine?                                      | No                                      |                                                                                                                                                                                                 |
| Is the app primarily a news or educational product?                        | No                                      |                                                                                                                                                                                                 |

The expected result is a low age rating with the interactive element "Users Interact".

## Apple age rating

Apple's questionnaire (App Information, Age Rating):

| Question                                           | Answer     | Why                                                                                                                                                               |
| -------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Parental controls                                  | No         |                                                                                                                                                                   |
| Age assurance                                      | No         | People confirm they are 18 or older when they accept the Terms.                                                                                                   |
| Unrestricted web access                            | No         | No browser inside the app.                                                                                                                                        |
| User-generated content                             | Yes        | Stories, reels, comments and chat photos.                                                                                                                         |
| Messaging and chat                                 | Yes        | Chat and calls between a trainer and their clients.                                                                                                               |
| Advertising                                        | No         | No ads.                                                                                                                                                           |
| Profanity or crude humour                          | None       |                                                                                                                                                                   |
| Horror or fear themes                              | None       |                                                                                                                                                                   |
| Alcohol, tobacco or drug use or references         | None       | Same reason as IARC above.                                                                                                                                        |
| Mature or suggestive themes                        | None       |                                                                                                                                                                   |
| Sexual content or nudity, graphic sexual content   | None       |                                                                                                                                                                   |
| Violence (cartoon, realistic, prolonged, graphic)  | None       |                                                                                                                                                                   |
| Guns or other weapons                              | None       |                                                                                                                                                                   |
| Medical or treatment information                   | None       | Voltrix gives no medical information. The health form asks about the person's health and tells them to check with their doctor; it doesn't give treatment advice. |
| Health or wellness topics                          | Yes        | Workouts, food and body measurements.                                                                                                                             |
| Simulated gambling, gambling, contests, loot boxes | None or No |                                                                                                                                                                   |
| Age rating override                                | **18+**    | Choose the higher rating so the App Store matches the Terms.                                                                                                      |
| Made for Kids                                      | No         |                                                                                                                                                                   |

## Why 18+

- The Terms (`legal-content.ts`) say the apps are only for people aged 18 or older, and the first screen after sign-up asks people to confirm it.
- Health forms, body measurements and progress photos are adult health information.
- Trainers and clients make agreements with each other, and only adults can make binding contracts in most countries.
