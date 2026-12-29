# tx-st. Sesotho (`st`), the usual-price placeholder: report

Base 2c85946. Handover commit: 7b6f32d308dd31b970f01ae194caf6a6b9636e2b (the checks below ran on its content).

## 1. What changed

One key of `i18n/tr/st/coach/calendar.json`; `h` and `by: "mt"` as they were. No English change.

| Key | Before | After | Longest branch, of `max` |
|---|---|---|---|
| `coach.calendar.form.price.usual` | `{cost, select, free {{@format.app.money.free} · theko ya kamehla} other {{amount} · theko ya kamehla}}` | `{cost, select, free {{@format.app.money.free} · ya kamehla} other {{amount} · ya kamehla}}` | 25, now 19, of 24 |

On screen: "Mahala · ya kamehla", "400 · ya kamehla".

## 2. Why these words

- "Mahala · " takes 9 graphemes and leaves 15; the glossary's "theko ya kamehla" has 16. The field's label is "Theko"
  (`form.price.label`), so the placeholder need not repeat the noun.
- "ya kamehla" is "the usual (one)": the glossary term without its noun, whose "ya" agrees with "theko" (class 9). The
  client's price sheet already says it so: `coach.money.priceSheet.usual`, "Ya kamehla ({amount})".
- The English "your" stays out, as it was before: "ya hao ya kamehla" would make 26, and "theko ya hao" (21) would lose
  "usual", the word that tells this line from the client's own price (`form.price.theirs`).

## 3. Checks (29 December 2026, 06:04 UTC)

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale st` | pass: 4385 translated, 0 errors (1 on the base), 473 warnings (472 on the base) | 6 s |
| `node i18n/tools/check.mjs --locale st --group 2` | pass: 660 translated, 0 errors, 51 warnings | 4 s |
| `node i18n/tools/check.mjs` | pass: 4475 English messages, English locked, 0 errors, 0 warnings | 4 s |

The one new warning is `[glossary]` on this key: it lacks the whole term "theko ya kamehla", which cannot fit.

## 4. Left

Nothing. Not read by a native speaker, nor looked at on screen here: "ya kamehla" leaning on the label "Theko" is a
point for rv-st-g2 and the native check.

## 5. For the conductor

- The new glossary warning on `form.price.usual` is accepted for the reason above; "ya kamehla" could become a form of
  `usualPrice` in `i18n/glossary/st.json` (not this package's file), which would clear it.
- The commits carry the Opus trailer of the agent that ran, instead of the task's Fable line, as "Notes for Train 5" allows.
