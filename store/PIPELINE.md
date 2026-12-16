# Store builds and the web apps

How Voltrix and Voltrix Coach get to Google Play, the App Store and the Microsoft Store, and what you set up once, click by click. Everything is built inside GitHub or on Expo's servers, so your computer never needs Java, a Mac or Android Studio.

**Rules:**

- **Never paste** a password, key, key file or token into a chat, an email or a file in the repository. Each one goes only where its step says.
- **Do send us** the public things when a step asks: your Expo account name and project IDs, the Apple Team ID, each app's Apple ID number, fingerprints, and the Microsoft Partner Center IDs.
- Menus move around. If a button has a slightly different name, pick the closest one.
- The store, upload key and web app workflows first check what is set up. While something is missing, each ends green with a note saying what is still needed, and changes nothing. So you can run any of them at any time without harm.

## What runs where

All of these are in GitHub, under the repository's **Actions** tab.

| Workflow                        | What it does                                                                                                                                                                                | When                                        |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| **Android apps**                | Test APKs for the test group, signed with Expo's test key, as today. Once the first Google Play build is out, these go to a `debug-<n>` release and never replace the Google Play download. | By hand                                     |
| **Android build check**         | Builds both Android apps on every pull request, then checks their permissions and 16 KB pages as a store build would. Nothing is kept.                                                      | Pull requests                               |
| **Make the Android upload key** | Makes the key that signs uploads to Google Play and saves it as four secrets that nobody ever sees. Once only.                                                                              | By hand, once                               |
| **Store builds (Android)**      | Builds both apps for Google Play, checks them, uploads them to Internal testing, then puts Google Play's own copy on downloads.getvoltrix.app as `voltrix.apk` and `voltrix-coach.apk`.     | By hand, from `main`                        |
| **Store builds (iPhone)**       | Checks both iPhone apps, then has Expo build them and send them to App Store Connect. They show up in TestFlight about an hour later.                                                       | By hand, from `main`                        |
| **Web apps**                    | Publishes the web apps to Cloudflare Pages: Voltrix at `app.getvoltrix.app` and Voltrix Coach at `coach.getvoltrix.app`. The Microsoft Store apps are these same web apps.                  | Each change to an app on `main`, or by hand |

To start one by hand: **Actions** → the workflow's name on the left → **Run workflow** → branch `main` → **Run workflow**. When it finishes, open the run and read the summary at the bottom of the page; it says what happened in plain words.

## Version numbers

- **The version** (like `1.0.0`) is the same in both apps, so support only ever asks "which version?" once. We change it in both `app.json` files before each store release: the last number for fixes (`1.0.1`), the middle one for new features (`1.1.0`). A store build stops if the two apps differ.
- **Google Play's version code** is worked out by the Android store workflow: one more than the highest Google Play already has. You never set it.
- **The iPhone build number** is counted up by Expo for each build. You never set it.
- **The release notes** for Google Play are in `whats-new/en.txt`, one block per app. We update them with the version.
- The Android store workflow tags the commit the stores got as `v<version>` (for example `v1.0.0`), once per version.

## Setting it up

Steps 1 to 4 need no company and can be done now. Steps 5 to 7 need the company's Google, Apple and Microsoft accounts (`design-reach.md` §5.2 to §5.5 has the sign-ups).

### 1. The web apps (15 minutes, free)

This uses the same Cloudflare token as the website. If the website already publishes from GitHub, skip to step 1.4.

1. dash.cloudflare.com → your picture → **My Profile** → **API Tokens** → **Create Token** → **Custom token** → **Get started**.
2. Name it "GitHub". Permissions: **Account** → **Cloudflare Pages** → **Edit**. Account resources: your account only. **Continue to summary** → **Create Token** → copy it.
3. GitHub → the Voltrix repository → **Settings** → **Secrets and variables** → **Actions**:
   1. **New repository secret** → name `CLOUDFLARE_API_TOKEN` → paste → **Add secret**.
   2. **Variables** tab → **New repository variable** → name `CLOUDFLARE_ACCOUNT_ID` → the **Account ID** from the right-hand column of the Cloudflare dashboard's home page (it isn't secret) → **Add variable**.
4. **Actions** → **Web apps** → **Run workflow**. The first run makes two Pages projects, `voltrix-app` and `voltrix-coach`, and publishes both apps.
5. Give each app its address. Cloudflare → **Workers & Pages** → **voltrix-app** → **Custom domains** → **Set up a custom domain** → `app.getvoltrix.app` → **Continue** → **Activate domain**. Then the same for **voltrix-coach** with `coach.getvoltrix.app`.
6. Let sign-in emails come back to the web apps. supabase.com → the Voltrix project → **Authentication** → **URL Configuration** → **Redirect URLs** → **Add URL**, twice: `https://app.getvoltrix.app/**` and `https://coach.getvoltrix.app/**` → **Save**.
7. Check: open `https://app.getvoltrix.app` on a computer. Chrome and Edge offer **Install** in the address bar; turn off the Wi-Fi and reload, and a "No connection" page shows instead of the browser's error.

From now on every change to an app on `main` reaches the web apps (and the Microsoft Store apps) by itself.

### 2. Expo, for the iPhone builds (10 minutes, free)

1. expo.dev → **Sign up** (a strong password and two-step login).
2. **Projects** → **Create a project**, twice: `voltrix` and `voltrix-coach`.
3. Send us your Expo account name and each project's **ID** (on the project's page; it isn't secret). We add them to the apps.
4. Your picture → **Account settings** → **Access tokens** → **Create token** → name "GitHub" → copy it.
5. GitHub → **Settings** → **Secrets and variables** → **Actions** → **New repository secret** → name `EXPO_TOKEN` → paste → **Add secret**.

### 3. The Android upload key (10 minutes, free)

You can do this before Google Play exists. One key serves both apps.

1. GitHub → your picture → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**:
   - name "upload key";
   - expiration **1 day**;
   - **Only select repositories** → the Voltrix repository;
   - **Repository permissions** → **Secrets** → **Read and write**;
   - **Generate token** → copy it.
2. The Voltrix repository → **Settings** → **Secrets and variables** → **Actions** → **New repository secret** → name `SECRETS_WRITER` → paste → **Add secret**.
3. **Actions** → **Make the Android upload key** → **Run workflow**. When it's green, open the run. The summary shows a fingerprint like `AB:CD:12:…`. It is public: copy it.
4. **Settings** → **Secrets and variables** → **Actions** → **Variables** tab → **New repository variable** → name `ANDROID_UPLOAD_SHA256` → paste the fingerprint → **Add variable**.
5. Clean up: **Settings** → **Secrets and variables** → **Actions** → `SECRETS_WRITER` → the bin icon → **Yes, remove this secret**. Then your picture → **Settings** → **Developer settings** → **Fine-grained tokens** → "upload key" → **Delete**.

The key itself is now four secrets (`ANDROID_UPLOAD_KEYSTORE_B64`, `ANDROID_UPLOAD_STORE_PASSWORD`, `ANDROID_UPLOAD_KEY_PASSWORD`, `ANDROID_UPLOAD_KEY_ALIAS`). Nobody has a copy, and nobody needs one: if it's ever lost or leaked, Google Play resets it (see "If something goes wrong").

### 4. Android notifications in store builds

Store builds get phone notifications the same way the test builds do: `google-services.json` from Firebase in each app's folder, and the `FCM_SERVICE_ACCOUNT` secret in Supabase (`supabase/RELEASE-B-DEPLOY.md`, step 8). If the file isn't there, a store build still works, but its summary warns that it can't get phone notifications.

### 5. Google Play (needs the company; US$25 once)

After the Play developer account is open and both apps are created (`design-reach.md` §5.3, steps 1 to 5):

1. **The upload access**, so GitHub can send builds to Play:
   1. console.cloud.google.com → **Select a project** → **New project** → name "voltrix-play" → **Create**.
   2. **APIs & Services** → **Enable APIs and services** → search **Google Play Android Developer API** → **Enable**.
   3. **IAM & Admin** → **Service Accounts** → **Create service account** → name `play-upload` → **Done**. Copy its email address (it ends in `iam.gserviceaccount.com`).
   4. Click the service account → **Keys** → **Add key** → **Create new key** → **JSON** → **Create**. A file downloads.
   5. Open the file in Notepad → select all → copy → GitHub → **New repository secret** → name `PLAY_SERVICE_ACCOUNT_JSON` → paste → **Add secret**. Then **delete the downloaded file** (and empty the recycle bin).
   6. Play Console → **Users and permissions** → **Invite new users** → paste the service account's email → **App permissions** → **Add app** → both apps → tick **Release to production, exclude devices, and use Play App Signing**, **Release apps to testing tracks**, **Manage testing tracks and edit tester lists**, **Manage store presence** and **View app information** → **Apply** → **Invite user** → **Send invite**.
2. Tell us "Play is ready" and we'll check the business details in the apps are filled in. Then **Actions** → **Store builds (Android)** → **Run workflow**. It takes under an hour.
3. **The first bundle goes in by hand.** Google Play takes an app's very first bundle only in Play Console, so the first run builds and checks both apps but uploads nothing, and its summary says "Google Play doesn't have this app yet". For each app:
   1. The run's page → **Artifacts** at the bottom → `client-<number>.aab` (Voltrix) or `coach-<number>.aab` (Voltrix Coach). A zip downloads: open it and drag `app-release.aab` onto the desktop.
   2. Play Console → the app → **Test and release** → **Testing** → **Internal testing** → **Create new release**.
   3. **Upload** → `app-release.aab` → wait until it shows the version → **Next** → **Save and publish**.
   4. Delete `app-release.aab` and the zip.

   Then run **Store builds (Android)** again. From now on it uploads by itself, and puts Google Play's own copy of each app on Voltrix's download site (https://downloads.getvoltrix.app/voltrix.apk and https://downloads.getvoltrix.app/voltrix-coach.apk). A GitHub release gets a copy too, only while the code on GitHub is public. Don't start **Android apps** while this is running.

4. **If a build is a draft.** Until an app has been published once, Google Play may take uploads only as drafts, and the summary says "in Internal testing as a draft". In Play Console, for that app: **Test and release** → **Testing** → **Internal testing** → the draft release → **Next** → **Save and publish**.
5. **The fingerprints for app links.** Each app → **Test and release** → **App integrity** → **App signing** → copy every **SHA-256 certificate fingerprint** under "App signing key certificate" into chat (they're public; there may be more than one). We put them in the website's settings, and the invite links start opening the app.
6. **Testers:** **Internal testing** → **Testers** → **Create email list** → your team's emails → **Save** → copy the **join link** to the team.
7. **Testers on the old test build** uninstall it once and install from the join link or the download site, https://downloads.getvoltrix.app/voltrix.apk (Voltrix) or https://downloads.getvoltrix.app/voltrix-coach.apk (Voltrix Coach); their data is kept on the server. From now on those two downloads are Google Play's own copies, so Google Play can update them.
8. **Going public,** when we agree it's ready: **Production** → **Countries / regions** → **Add countries / regions** (as decided in `countries.md`) → **Create new release** → **Add from library** → the build → **Next** → **Save** → **Send for review**. Google says reviews can take up to 7 days.

Each later release: we change the version and the release notes, then you run **Store builds (Android)** again. The new version lands in Internal testing straight away (no draft), ready to promote.

### 6. Apple (needs the company; US$99 a year)

After the Apple Developer Program membership is active (`design-reach.md` §5.4, steps 1 to 2):

1. **Team ID.** developer.apple.com → **Account** → **Membership details** → copy the **Team ID** (10 characters, public). GitHub → **Settings** → **Secrets and variables** → **Actions** → **Variables** → **New repository variable** → name `APPLE_TEAM_ID` → paste → **Add variable**. Send it to us too.
2. **The two apps.** appstoreconnect.apple.com → **Apps** → **+** → **New App**, twice:
   - Platform **iOS**; name "Voltrix: Personal Training" (or your choice) and "Voltrix Coach"; primary language English (U.K.) or (U.S.);
   - bundle ID `com.voltrix.client` and `com.voltrix.coach` (if one isn't listed, choose **Register a new bundle ID** and come back);
   - SKU `voltrix-client` and `voltrix-coach`; **Full Access** → **Create**.
   - Each app → **App Information** → copy the **Apple ID** (a number, public) into chat. We add both to the apps.
3. **The key that lets Expo build and upload.** App Store Connect → **Users and Access** → **Integrations** → **App Store Connect API** → **Team Keys** → **Generate API Key** (or **+**) → name "EAS" → access **Admin** → **Generate**. Note the **Key ID** and the **Issuer ID** shown on that page → **Download API Key** (Apple allows this once only).
   1. expo.dev → the `voltrix` project → **Credentials** → **iOS** → `com.voltrix.client` → **App Store Connect API Key** → **Add** → upload the `.p8` file → the Key ID and Issuer ID → **Save**. The same for `voltrix-coach`.
   2. GitHub → three **New repository secret**s: `ASC_API_KEY_P8` (open the `.p8` in Notepad, copy everything including the BEGIN and END lines, paste), `ASC_KEY_ID` and `ASC_ISSUER_ID`.
   3. Delete the downloaded `.p8` once both places have it. Apple can make a new one any time.
4. **iPhone notifications.** developer.apple.com → **Certificates, IDs & Profiles** → **Keys** → **+** → name "APNs" → tick **Apple Push Notifications service (APNs)** → **Continue** → **Register** → **Download** (once only). Note the **Key ID**. Then supabase.com → the Voltrix project → **Edge Functions** → **Secrets** → **Add new secret**, three times:
   - `APNS_KEY_P8`: open the `.p8` in Notepad, copy everything including the BEGIN and END lines, paste;
   - `APNS_KEY_ID`: the Key ID;
   - `APNS_TEAM_ID`: the Team ID from step 6.1.

   Then delete the file. Until these three are there, iPhones can turn notifications on but nothing is sent to them, and Android notifications are unaffected. This key goes only to Supabase, never to Firebase.

5. Tell us "Apple is ready". Once the Expo project IDs and Apple ID numbers are in the apps, **Actions** → **Store builds (iPhone)** → **Run workflow**. The run ends after a few minutes, once Expo has the builds; follow them on expo.dev → **Builds**. About an hour later they appear in App Store Connect → the app → **TestFlight**.
6. **TestFlight:** **Internal Testing** → **+** → a group → add yourself and the team. Later, for testers outside the company: **External Testing** → **+** → a group → add the build (Apple reviews the first one) → **Enable Public Link**.
7. **Check iPhone notifications** on a TestFlight install: sign in to a test account, allow notifications and close the app. Then, from the account it chats with (on another phone or the web app), send it a message. The notification should arrive within a minute. If it doesn't, tell us the time you sent it.
8. **Each app's settings** (App Information, App Privacy, Pricing and Availability, the EU trader details) and **Submit for Review** are in `design-reach.md` §5.4, steps 7, 8 and 11. In **Pricing and Availability**, untick the Mac and Apple Vision Pro boxes.

Each later release: we change the version, then you run **Store builds (iPhone)** again.

### 7. Microsoft Store (needs the company; free)

The Microsoft Store apps are the web apps from step 1, wrapped by Microsoft's free PWABuilder site. A change to the web app reaches Windows users the next time they open it, with no new package; only a new name or icon needs a new package.

1. Open the developer account and reserve both names (`design-reach.md` §5.5, steps 1 and 2).
2. Partner Center → **Apps and games** → each app → **Product management** → **Product identity**. Keep this page open: it shows the **Package/Identity/Name**, **Package/Identity/Publisher** and **Package/Properties/PublisherDisplayName**.
3. pwabuilder.com → enter `https://app.getvoltrix.app` → **Start**. It reads the web app's manifest and should show no red items.
4. **Package for stores** → **Windows** → **Generate package**. Fill in, copying each from Partner Center: **Package ID** (Package/Identity/Name), **Publisher ID** (Package/Identity/Publisher, starting `CN=`), **Publisher display name**. Keep the version numbers it suggests → **Download package**. A zip downloads with a `.msixbundle`, a `.classic.appxbundle` and a short guide.
5. Partner Center → the client app → **Start your submission**:
   - **Pricing and availability:** Free; the markets as decided in `countries.md`;
   - **Properties:** category **Health & fitness**; the privacy policy address;
   - **Age ratings:** the questionnaire, with the same answers as Google Play (`content-rating.md`);
   - **Packages:** drag in both files from the zip;
   - **Store listings:** English, the text from `listings/en.json` (`microsoft` fields) and the screenshots;
   - **Submit to the Store.** Microsoft usually certifies within 24 to 48 hours.
6. The same for Voltrix Coach with `https://coach.getvoltrix.app`.

A later package (only for a new name or icon) needs higher version numbers than the last one.

## Where every secret goes

| Name                                                                                                                      | What it is                                | Where                                                                                       | Step |
| ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------- | ---- |
| `CLOUDFLARE_API_TOKEN`                                                                                                    | Publishes the website and the web apps    | GitHub secret                                                                               | 1    |
| `CLOUDFLARE_ACCOUNT_ID`                                                                                                   | Which Cloudflare account (public)         | GitHub variable                                                                             | 1    |
| `EXPO_TOKEN`                                                                                                              | Starts the iPhone builds                  | GitHub secret                                                                               | 2    |
| `SECRETS_WRITER`                                                                                                          | One-day token that saves the upload key   | GitHub secret, **deleted straight after**                                                   | 3    |
| `ANDROID_UPLOAD_KEYSTORE_B64`, `ANDROID_UPLOAD_STORE_PASSWORD`, `ANDROID_UPLOAD_KEY_PASSWORD`, `ANDROID_UPLOAD_KEY_ALIAS` | The upload key                            | GitHub secrets, written by the workflow                                                     | 3    |
| `ANDROID_UPLOAD_SHA256`                                                                                                   | The upload key's fingerprint (public)     | GitHub variable                                                                             | 3    |
| `FCM_SERVICE_ACCOUNT`                                                                                                     | Sends Android notifications               | Supabase, Edge Functions, Secrets                                                           | 4    |
| `PLAY_SERVICE_ACCOUNT_JSON`                                                                                               | Uploads to Google Play                    | GitHub secret                                                                               | 5    |
| `APPLE_TEAM_ID`                                                                                                           | Your Apple team (public)                  | GitHub variable                                                                             | 6    |
| App Store Connect API key (`.p8`), Key ID, Issuer ID                                                                      | Lets Expo sign and upload the iPhone apps | Expo (both projects) **and** GitHub secrets `ASC_API_KEY_P8`, `ASC_KEY_ID`, `ASC_ISSUER_ID` | 6    |
| `APNS_KEY_P8`, `APNS_KEY_ID`, `APNS_TEAM_ID`                                                                              | Sends iPhone notifications                | Supabase, Edge Functions, Secrets                                                           | 6    |

Sent to us in chat (all public): the Expo account name and project IDs, the Apple ID number of each app, the Team ID, Google Play's app signing fingerprints, and the Partner Center IDs.

## If something goes wrong

- **A workflow ends green but built nothing.** Its summary says what's still needed. Add that and run it again.
- **"Store builds come from main only".** Choose `main` in the **Run workflow** box.
- **"Business details are empty".** A store build is for everyone, so it stops until the company name, address and email are in the apps. Tell us and we'll add them.
- **"The two apps have different versions".** Tell us; we'll give both apps the same version.
- **A permission check fails.** A library started asking for an Android permission that isn't in `permissions-client.txt` or `permissions-coach.txt`. Tell us: we either block it or, if it's really needed, add it to the list and update the Data safety answers.
- **A signature check fails.** The bundle wasn't signed with the upload key. Nothing was uploaded. Tell us.
- **The upload key is lost or leaked.** Delete the four `ANDROID_UPLOAD_…` secrets and do step 3 again, which makes a new key and a new fingerprint. Its summary also shows the new certificate: copy it into Notepad and save it as `upload_certificate.pem`. Then Play Console → each app → **Test and release** → **App integrity** → **App signing** → **Request upload key reset** → upload that file. Store builds work again once Google confirms by email. The apps people have installed are unaffected, because Google Play's own signing key never changes.
- **An iPhone build fails on Expo.** Open it on expo.dev → **Builds** and send us the link; nothing reaches Apple until a build succeeds.
- **iPhone notifications stop.** If the APNs key was revoked in Apple Developer, make a new one (step 6.4) and replace the three Supabase secrets. Notifications from while the key was wrong aren't sent later; new ones work as soon as the new key is in.
- **The web apps show an old version.** Run **Web apps** again; each visitor gets the new one the next time they open the app.
