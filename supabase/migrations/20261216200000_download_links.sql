-- The owner's update links move to Voltrix's own download site (docs/private-repo.md).
--
--   * private.app_controls holds the links the "Update Voltrix" screen opens (update_url_coach and
--     update_url_client, which the owner can change on the Controls page). 20261015090000_owner_centre seeded them
--     with the GitHub release links, and those stop working once the repository is made private.
--   * The Android workflow (.github/workflows/android-apps.yml) now also puts each build on
--     downloads.getvoltrix.app, a Cloudflare R2 bucket, and the apps link there already. This points the stored
--     links at the same two files.
--   * Only a link that still points at github.com is changed: a link the owner set himself stays as it is.
--
-- Apply it live only once https://downloads.getvoltrix.app/voltrix-coach.apk and .../voltrix.apk serve the APKs,
-- or the Update screen would open a link that doesn't work yet. Additive: two values in one row; nothing is
-- dropped, and older app builds read the new links the same way.

update private.app_controls
   set update_url_coach = 'https://downloads.getvoltrix.app/voltrix-coach.apk', updated_at = now()
 where update_url_coach ~* '^https://(www\.)?github\.com/';

update private.app_controls
   set update_url_client = 'https://downloads.getvoltrix.app/voltrix.apk', updated_at = now()
 where update_url_client ~* '^https://(www\.)?github\.com/';
