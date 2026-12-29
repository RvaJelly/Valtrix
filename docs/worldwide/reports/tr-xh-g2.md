# tr-xh-g2. isiXhosa, group g2: report

- **Package.** tr-xh-g2 (PLAN.md "Trains 5 to 8", step 2; Train 5, wave A).
- **Branch.** `worldwide-tr-xh-g2`, from e29db85.
- **Handover commit.** `1c615bd1e84f5b4c484be0ede2ca45398f2635af`.
- **Files.** `i18n/tr/xh/coach/{booking,calendar,clients,exercises,frame,home}.json`: six new files, 660 keys (561 different
  texts), all `by: "mt"`. Nothing else changed; no English change.

**How sure this is.** A machine translation from knowledge of the language, with the glossary and style guide; no dictionary
or speaker was consulted.

## 1. Checks

29 December 2026, on the handover commit.

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale xh --group 2` | pass: 660 translated, 0 missing, 0 errors, 164 warnings | 4 s |
| `node i18n/tools/check.mjs` | pass | 4 s |

## 2. Hard choices

1. **`calendar.tab.week`.** isiXhosa dates put the month first ("Novemba 22"), so "16–22 November" would read "16–Novemba 22".
   Every shape shows both days whole: "Nov 16 – Nov 22". The check wants `{firstDay}` shown somewhere, so it stands only in the
   `other` branch, which never shows: all four codes have a branch of their own.
2. **Greeting.** "Molo" at all three times of day. It is the everyday greeting; "good afternoon" has no equally natural form.
3. **"Book at least" and "Book up to".** "Bhukisha kusele" (book with ... left) and "Bhukisha phambili" (book ahead), so the
   values beside them are plain lengths ("Iiyure eziyi-12") without "ahead".
4. **No-shows in counts** use the noun "ukungafiki: 2", which needs no agreement. The status stays "Akafikanga", and a sentence that
   marks a session quotes it: "Iphawulwe “Akafikanga”".
5. **Names that may be a title.** Where `{name}` can be a session's title ("Admin"), no prefix: "Oku kungqubana nale nto: {name}".
6. **"A client" beside a name.** The verb takes i- after "iklayenti" and u- after a name, so it moved into the `who` branches.
7. **Unknown person ("they").** "Lo mntu", because u- alone could be read as "you".
8. **Android's warning.** Android has no isiXhosa, as far as I know, so “More details” and “Install anyway” stay in English, quoted.
9. **Country names** carry a locative prefix in CLDR's isiXhosa ("EMzantsi Afrika"), so `invite.number.bad` puts `{country}` after
   a colon.
10. **"Undo"** is "Buyisa": "Buyisela" is Restore and "Rhoxisa" is Withdraw. **"Off"** is "Kuvaliwe", since "cima" is Delete.
11. **Home** is quoted in sentences, as the glossary asks: "ku-“Ikhaya”".

## 3. Warnings left, for the fixer

**Same as English (4).** `exercises.library.line`, `exercises.muscle.fullBody`, `frame.title.units`, `home.sheet.busy`: only
references to other keys. Those that point outside g2 go when the other groups are merged; `library.line` too.

**Glossary (95).** None is a different word chosen for a term, except where said.
- References to keys not yet translated: `exercises.equipment.*`, `muscle.*`, `library.line`, `frame.title.notifications`,
  `privacy`, `settings`, `units`, `home.settings`, and "Home" and "invite code" in `clients.invite.*`.
- The term is there with a fused prefix the stem match cannot see: "yeklayenti", "leklayenti", "kweeseshoni", "leseshoni", "le
  seshoni", "nezimemo", "kususwe", "ziyasuswa", "iyacinywa", "ngephakheji", "lo mthambo", "lemithambo", "yekhalenda",
  "nobungcali", "yakhe yezempilo", "ibhukisha", "ngomyalezo", "uyimeme".
- Another sense of the English word: "block time" is "vala ixesha", not "vimba" (4); "a free day" is not a free trial day;
  "the session's share of the pack"; "plan their training" is "cwangcisa".

**Length (65).** Most are body texts that wrap, a little over because isiXhosa words are long ("Akukwazekanga ukugcina. Zama
kwakhona."). To look at on screen: `frame.title.booking`, `frame.title.earnings`, `frame.title.subscription` (headers);
`calendar.client.show.cancelled` (chip, 10.4 of 10); `calendar.form.book.count`, `calendar.session.bookAgain`,
`clients.form.add` (buttons); `home.need.pack`, `home.need.inviteSent`, `calendar.repeat.span` (rows).

## 4. For the conductor

1. **Glossary, missing words** that every group needs. Used here: app "i-app", password "iphaswedi", email "i-imeyile", tap "cofa",
   notes "amanqaku", price of nothing "akukho xabiso", undo "buyisa", optional "akunyanzelekanga".
2. **Glossary, false warnings.** Adding the forms "yeklayenti", "leklayenti", "kweklayenti", "leseshoni", "kweeseshoni", "le
   seshoni", "nezimemo" and "suswa" would clear most of the glossary warnings in every xh group.
3. **`form.price.usual`** is exactly 24 of 24 characters if `format.app.money.free` is "Simahla" (g1 or its owner). A longer word there
   breaks `max`; `form.price.theirs` has one to spare.
4. **`calendar.tab.week`**: other languages whose dates start with the month meet the same problem as in 2.1.
5. **Commit trailer.** My commits name Claude Opus 5.6, the model that ran, as the session's attribution setting says.
