# Making the Voltrix code private

This note is for Ryan and for whoever does the build work. It explains why the GitHub repository
(RvaJelly/Valtrix) goes private, what still depends on it being public, what Ryan needs to click, and the
order to do it all in so that nobody's install link breaks.

## 1. Why it goes private

Some old saves (commits) in the code's history hold Ryan's home address. While the repository is public,
GitHub shows every one of them to anyone on the internet. Once it is private, only people signed in to
GitHub who have been invited to the project can see anything, and those old commits are hidden along with
the rest of the code.

## 2. What depends on it being public today

**The Android install links.** Test builds of the apps have been downloaded from GitHub Releases. On a
private repository those links stop working for everyone else. They are used by:

- the apps' "Update Voltrix" screen and the WhatsApp invite a trainer sends a client;
- the download buttons on the website, getvoltrix.app;
- the update links on Ryan's Controls page (stored in the database, in private.app_controls);
- section 8 of the Terms ("Getting the apps, and early versions"), which said to install only from GitHub.

The "downloads" branch moves all of these to Voltrix's own download site, downloads.getvoltrix.app (a
Cloudflare R2 storage bucket). Both Android workflows upload there: **Android apps**
(`.github/workflows/android-apps.yml`, the test builds) and **Store builds (Android)**
(`.github/workflows/store-android.yml`, Google Play's own copies, which take over the newest download once
they exist). GitHub Releases stay as a spare copy while the repository is public.

**Four Supabase functions:** send-push, owner-actions, turn-credentials and clean-expired-stories. Each was
deployed as a one-line wrapper that imports its real code from
`raw.githubusercontent.com/RvaJelly/valtrix/a372cae2807bfc0b96e3b662a19c44fa294d90e6/supabase/functions/<name>/index.ts`.
Supabase bundles that code when the function is deployed, so they **keep running** after the switch. But a
wrapper can't be deployed again once the repository is private. Before (or instead of) any later
redeploy, deploy each function with its files inline from the repository. The files are (from
`git ls-files supabase/functions`, test files left out):

- send-push: `index.ts`, `send.ts`, `apns.ts`
- owner-actions: `index.ts`, `handler.ts`
- turn-credentials: `index.ts`, `handler.ts`
- clean-expired-stories: `index.ts`

**The owner-folder sync on Ryan's PC** (`owner/sync/Update-VoltrixFolder.ps1`, on the owner-folder
branch). It uses git with Ryan's stored GitHub login first, and that keeps working on a private repository.
Its backup way, an anonymous zip download from GitHub, stops working.

## 3. Ryan's clicks (Cloudflare and GitHub)

1. **Make the storage bucket.** In the Cloudflare dashboard: **R2 Object Storage**, **Create bucket**. Name
   it `voltrix-downloads` and leave the location on **Automatic**. The first time, Cloudflare asks you to
   turn on R2 and add a card (or PayPal). Nothing is charged within the free allowance in section 6.
2. **Give it its web address.** Open the bucket, then **Settings**, **Custom Domains**, **Add**, and type
   `downloads.getvoltrix.app`. Cloudflare sets up the address itself, because getvoltrix.app is already on
   Cloudflare.
3. **Let GitHub upload to it.** Click your picture (top right), **My Profile**, **API Tokens**, then the
   token named **GitHub** (the one the website already uses), **Edit**. Under Permissions add a row:
   **Account**, **Workers R2 Storage**, **Edit**, and save. The token's value stays the same, so nothing
   needs copying into GitHub. (Only if no "GitHub" token is there, look under **Manage account**, **Account
   API tokens**. Don't make a new token: that would mean replacing the secret in GitHub too.)
4. **Tell GitHub the bucket's name.** On GitHub, in the repository: **Settings**, **Secrets and variables**,
   **Actions**, the **Variables** tab, **New repository variable**. Name `R2_DOWNLOADS_BUCKET`, value
   `voltrix-downloads`.

That is all Ryan needs to do before the switch. The build thread does the rest.

## 4. The switch, in order (for the build thread)

Do these one after another, and stop if a step doesn't work.

1. Merge the "downloads" branch into main.
2. Run the Android workflow on main (Actions, **Android apps**, **Run workflow**). Its summary should say
   the build is the newest download on downloads.getvoltrix.app. If a Google Play build already exists (a
   store-<number> release), this run only fills its own android-<number>/ folder: run **Store builds
   (Android)** instead, and its summary says the same. Don't run the two at the same time.
3. Check that both links serve an APK:
   `curl -sI https://downloads.getvoltrix.app/voltrix-coach.apk` and
   `curl -sI https://downloads.getvoltrix.app/voltrix.apk` should both answer `200` with
   `content-type: application/vnd.android.package-archive`.
4. Apply `supabase/migrations/20261216200000_download_links.sql` on the live database (it changes the
   Controls page links only where they still point at GitHub).
5. Get the test group onto the new build. App builds already on phones still have the GitHub link built in
   (the WhatsApp invite in Voltrix Coach and the Terms update screen in both apps), and those links fail
   after the switch. Only the "Update Voltrix" hold screen reads the link from the database, which step 4
   fixed. So on the Controls page, raise the minimum Android versions (Voltrix Coach, Android and Voltrix,
   Android) to the build number from step 2: everyone on an older build is held and sent to the new link.
   Then ask a trainer to send a test invite and check it carries the downloads.getvoltrix.app link.
6. Redeploy the four Supabase functions inline from the repository files (section 2), and check each still
   answers.
7. Ryan makes the repository private, or the build thread does it with his go-ahead: on GitHub,
   **Settings**, **General**, **Danger Zone**, **Change visibility**, **Private**.
8. Check again: both download links, the website's download buttons, the web apps (app.getvoltrix.app and
   coach.getvoltrix.app), and the owner-folder sync log on Ryan's PC (it should say it updated with git).

## 5. What changes once it is private

- **GitHub Actions minutes are no longer unlimited.** The Free plan gives 2,000 minutes a month for private
  repositories. One Android build run uses about 25 minutes, a Website run about 1, and a Web apps run about
  2. That is plenty for normal work, but many Android builds in a month add up.
- **GitHub keeps less of each run.** A private repository on the Free plan gets 500 MB for files kept on
  runs (artifacts), and one Android run's two APKs are about 160 MB. So the Android workflows now keep a
  run's APKs for one day only (they are uploaded to the download site in the same run), and a Google Play
  bundle for 30 days only when it has to be uploaded by hand.
- **The old GitHub links stop.** Anyone who saved a GitHub Releases link (an old invite, an old app build)
  gets an error instead of a download. Builds from this branch on link to downloads.getvoltrix.app.

## 6. What the download site costs

Cloudflare R2 is free for the first 10 GB stored each month, and downloads are never charged. Each build adds
about 160 MB (both apps), because every build is kept in its own folder (android-1/, android-2/ and so on, and
store-<n>/ for Google Play builds) next to the newest copies. That is around 60 builds before reaching 10 GB,
so delete old build folders in the bucket now and then (keep the newest two or three). The two files at the
top of the bucket are the ones people install, so never delete those.
