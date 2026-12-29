# tx-zu. isiZulu (`zu`), two price placeholders: report

Base 09d5f87. Handover commit: b430f13d061c201a35179bcede6c1f09baa9d2c3 (the checks below ran on its content).

## 1. What changed

Two keys of `i18n/tr/zu/coach/calendar.json`; `h` and `by: "mt"` as they were. No English change.

| Key (`coach.calendar.`) | Before | After | Longest branch, of `max` |
|---|---|---|---|
| `form.price.theirs` | `{cost, select, free {{@format.app.money.free} · intengo ka-{first}} other {{amount} · intengo ka-{first}}}` | `{cost, select, free {{@format.app.money.free} · eka-{first}} other {{amount} · eka-{first}}}` | 21, now 14, of 18 |
| `form.price.usual` | `{cost, select, free {{@format.app.money.free} · intengo evamile} other {{amount} · intengo evamile}}` | `{cost, select, free {{@format.app.money.free} · eyakho evamile} other {{amount} · eyakho evamile}}` | 25, now 24, of 24 |

## 2. Why these words

- "Mahhala · " alone takes 10 graphemes, so "intengo" (7) leaves no room for whose price it is. The field's label just above
  is "Intengo", so the placeholder need not repeat it.
- "eka-{first}" is "{first}'s (one)" and "eyakho evamile" is "your usual (one)": possessives used without their noun, whose
  e- agrees with "intengo" (class 9). The hyphen before the name is the style guide's; "evamile" is the glossary's form of
  `usualPrice`, and "eyakho" brings back the English "your", which the old line had dropped.
- On screen: "Mahhala · eka-Thabo", "400 · eka-Thabo", "Mahhala · eyakho evamile", "400 · eyakho evamile".

## 3. Checks (29 December 2026, 05:45 UTC)

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale zu` | pass: 4360 translated, 0 errors (2 on the base), 948 warnings (948 on the base, the same ones) | 5 s |
| `node i18n/tools/check.mjs --locale zu --group 2` | pass: 660 translated, 0 errors, 111 warnings | 4 s |
| `node i18n/tools/check.mjs` | pass: 4475 English messages, English locked, 0 errors, 0 warnings | 4 s |

## 4. Left

Nothing. For the reviewer (rv-zu-g2) or a native check: "eka-{first}" and "eyakho evamile" lean on the label "Intengo" above
the field; they were not read by a native speaker or looked at on screen here (step 5 does that).

## 5. For the conductor

- `form.price.usual` is exactly at its `max`: a longer isiZulu word for `format.app.money.free` would put it over again.
- gl-a-3 may add to `i18n/style/zu.md` the possessive without its noun, "eka-{first}" for a class 9 noun.
- The commits carry the Opus trailer of the agent that ran, instead of the task's Fable line, as "Notes for Train 5" allows.
