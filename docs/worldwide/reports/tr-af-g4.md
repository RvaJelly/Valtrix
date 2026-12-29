# tr-af-g4. Afrikaans (`af`), group g4: report

Base e29db85. Handover commit: f476d07d887ad52e64d637bf42dfa56d414a4f02.

## 1. What changed

Eight new files, all `by: "mt"`: `i18n/tr/af/coach/` `settings`, `social`, `start` and `i18n/tr/af/client/` `booking`,
`food`, `health`, `home`, `progress`. They hold 846 messages, every one of the
group's 847 but one (752 different English texts; the 618 of `groups.json` leaves out more repeats, presumably those
already counted in earlier groups). `coach.start.plan.card.name` is `translate: false` and has no entry. No English change; nothing else touched.

## 2. Checks

| Check | Command | Result | Time (UTC) |
|---|---|---|---|
| The row's check | `node i18n/tools/check.mjs --locale af --group 4` | pass: 846 translated, 0 missing, 0 stale, 0 errors, 61 warnings | 05:05 |

Beyond the row, a scratch script rendered the messages with arguments through `i18n/core` with the `af` format pack, over
their main select branches and counts 1 and 5 (not every combination), and I read the output. No screen was looked at,
and no speaker, dictionary or corpus was consulted.

## 3. Hard choices

- **“left” and “over” for calories.** “oor” means both, so `client.home.today.kcal` is “Nog 300 kkal” and “300 kkal te
  veel”. Days left are “nog 5 dae” for the same reason.
- **kcal is “kkal”**, after the glossary (“written as the app's formats write it”; CLDR: “kkal.”), without CLDR's point.
  `shared/food.json`, `coach/nutrition.json` and any other group must choose the same.
- **Inches are “duim”** (CLDR's short form; “in” is a common Afrikaans word). Pounds and fluid ounces stay “lb” and “oz”,
  though the formats write “lb.” and “vl.oz.”.
- **Short dates end in a point** (“23 Okt.”), so no sentence ends on one: `photos.deleteBody` has the date in brackets.
  `row.month` has no point, as it stands alone in a date block.
- **Hours** are “6 u.” and “6 u. 30”, days ago “2 d.”, as the formats write them.
- **Photo poses** are “Voor”, “Sykant”, “Agter” on tabs (“Sy” alone also means “she”), “Foto: Voor” in titles, which
  must keep the reference, and “foto van voor / van die sykant / van agter” in sentences.
- **Check-in answers**: “Rof, Minder goed, Oukei, Goed, Puik”; sleep “Baie sleg” to “Puik”; stress in the middle “Matig”.
- **Sync** is “bygewerk” (“Nog nie bygewerk nie”, “Werk nou by”): “gesinkroniseer” is long and technical.
- **Set steps, Set sleep** are “Voer treë in”, “Voer slaap in”.
- **Bookings with a trainer**: “bespreek by”, “oefen by” as the glossary says; one session is “met {name}”.
- `coach.social.stories.unlike` is “Trek like terug”: “Hou nie meer van storie nie” did not fit.
- “Stuur boodskap aan {name}” (the glossary's button) is much longer than “Message {name}”; worth a look at 360 px, as
  are “Doen terugblik”, “Koolh. (g)” (a short form, three fields to a row) and “Spesialisgebiede · 2 van 6”.

## 4. Warnings left (61)

- **Split separable verbs** (glossary, 11): “Vee … uit”, “Trek … terug”, “Teken … aan”, “Meld … aan”, “hou … van” are the right word order, and
  the stem match misses them: `client.booking.waiting.withdraw`, `client.booking.waiting.withdrawTitle`, `client.home.withdraw.title`, `client.progress.photos.deleteTitle`, `client.progress.weight.log`, `coach.settings.delete.ask.confirm`, `coach.settings.delete.ask.title`, `coach.settings.delete.deleting`, `coach.settings.delete.row`, `coach.social.stories.likesSpokenUnknown`, `coach.start.lock.password`.
- **“Health Connect”** read as the term “connect” (glossary, 13): `client.health.card.connectNote`, `client.health.card.getHealthConnect`, `client.health.card.getHealthConnectNote`, `client.health.consent.read`, `client.health.page.healthConnect`, `client.health.page.missing`, `client.health.page.open`, `client.health.page.problem.missing`, `client.health.page.problem.permission`, `client.health.page.problem.read`, `client.health.page.statusOffNote`, `client.health.page.trainers`, `client.health.stop.message`.
- **References** to labels of other groups not translated on this branch, or only a reference (glossary, 14). Those
  whose label another group owns should clear once it merges: `client.food.search.credit`, `client.health.card.refused`, `client.health.consent.stop`, `client.health.page.privacy`, `client.home.frame.title.notifications`, `client.home.frame.title.privacy`, `client.home.frame.title.settings`, `client.home.frame.title.units`, `client.home.settings`, `coach.settings.rows.notifications`, `coach.settings.rows.units.title`, `coach.social.post.storyIntro`, `coach.start.save.notActive`.
- **Another sense of the word, or no room** (glossary, 7): “leave it empty”, “in progress”, “Step 1 of 2”, the short “Koolh.”,
  and “like” in the singular: `client.food.custom.badBarcode`, `client.food.custom.badServing`, `client.food.custom.macro`, `client.home.today.going.label`, `client.home.today.inProgress`, `coach.social.stories.unlike`, `coach.start.auth.step`.
- **same-as-english** (10): only units, numbers, references or “likes”: `client.health.page.privacy`, `client.home.frame.title.units`, `client.home.today.water.add`, `client.home.today.water.goal`, `client.progress.habits.waterChange`, `client.progress.habits.waterTargetRange`, `client.progress.habits.waterValue`, `coach.settings.rows.units.subtitle`, `coach.settings.rows.units.title`, `coach.social.stories.likes`.
- **punctuation** (3): `›` in a path of labels, which is no quotation mark (`client.health.card.refused`, `client.health.consent.stop`); the point of “d.” in
  `coach.social.ago.days`.
- **length** (3): `client.progress.checkIn.start` (“Doen terugblik”, set by the glossary, 10.4 of 10.0),
  `client.progress.photos.none` (26.0 of 20.8, wraps), `coach.settings.blocked.empty.message` (39.4 of 38.5, wraps).

## 5. For the conductor

1. Glossary `af`: say “kkal” or “kcal” outright under `calories`, and “duim”, “lb”, “oz” for the units, so the six groups
   agree.
2. The stem match cannot see split verbs. Either the check allows words between the parts of a two-word verb, or the
   fixer records these warnings.
3. The check could leave out kept names (“Health Connect”) before it looks for terms, and not count `›` as a quotation
   mark: this will come back in every language.
4. Style guide `af`: add that CLDR's short months and weekdays end in a point, so a sentence should not end on
   `dayMonthShort`, `medium` or `weekdayDayMonth`; and that “oor” should not stand for “left”.
5. The commits carry the co-author line my session gives (PLAN rule 11), not the one in the brief.
