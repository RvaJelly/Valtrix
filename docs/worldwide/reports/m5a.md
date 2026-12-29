# M5a. Before step 1: the harness: report

- **Package.** M5a (docs/worldwide/PLAN.md "#### M5a." under "## Train 5."; TRAINS.md at `6f57f41`: "## Train 5" and Train 4's
  "Follow-ups").
- **Branch.** `worldwide-m5a`, from `6f57f41`.
- **Handover commit.** `68367de223be2fda14017dd36eeff455abd0415a`. Every check below ran on it unless the table says otherwise.
- **Files.** All on M5a's Owns list: `e2e/lib`, `e2e/fixtures`, `e2e/screens`, `e2e/tests`. No app code, no catalogue, no English.
  `e2e/known.json` and `e2e/snapshots/**` are untouched.

## 1. The five items

1. **`english` stops when the browser closes** (`e2e/lib/english.mjs`). At the first screen that fails with "Target page, context or
   browser has been closed", or fails while the browser is disconnected, the run stops. It reports one failure
   (`english-stopped`), lists the screens still to run by app and width, and prints the command that runs them. The screens compared
   before stand. That command gives the screens by name, without `--shard`, so it can repeat a width that was already compared.
   `--write` leaves alone the snapshot file of a screen it had not recorded at every width.
   *Tests* (`english-base.test.mjs`): Chromium is closed on the third screen with one worker, and on the sixth with two. One failure,
   nothing opened after it, and every screen is either compared or listed. A step that throws for its own reason stops nothing.
2. **A build is made under a lock** (`e2e/lib/export.mjs`, new `e2e/lib/lock.mjs`). The second run says which process it waits for, then
   takes the finished build. A killed run's lock is taken over. This covers every command that exports, not only `english`.
   *Tests* (new `export-lock.test.mjs`): two processes start the same base export together with an empty cache and make one build. With
   the lock taken out, the test fails. The coach diff below was also started this way: cache emptied, both shards in the same second.
3. **Leftover `.gone` markers** (`lock.mjs`, `english.mjs`). A marker names the process that made it. When that process is gone, the
   marker is removed, with a line in the log, and the base folder is taken. A marker of a live process is left. The `.pid` files now
   also hold when their process started, so an id used again after a restart no longer looks alive (Linux only; elsewhere the id
   alone decides, as before).
   *Tests* (`english-base.test.mjs`): a dead marker, a marker of a marker, a live one, one with no `.pid` beside it, and a reused id.
4. **The clash check: the states wait for the answer.** I chose this over a second recording of text, which could hide a real change.
   The cause: the form asks 400 ms after it is filled in, about as long as the harness waits for quiet. If the question goes out just
   then, the harness's jump of the page's clock to the recording moment runs out the app's 15 s request limit, and the form says it
   couldn't check. On the real coach build, jumping while the question was open gave "Couldn't check for clashes"; with the wait, "No
   clashes in the next 12 weeks." Three other states had the same gap and wait too: `calendar-book-repeat-zone`,
   `calendar-book-until` and `calendar-book-until-day`.
   *Tests* (new `clash-states.test.mjs`, on a stand-in page): the five states that show "No clashes" on the way have the answer before the jump, and
   the jump without the wait gives the failure.
5. **The missing states**, section 2.

Also: the test "runs that start together over a dead run's process id", which failed once under load in wave 4.1, had a race of its own.
Its processes ended after answering, so a slower one could take their folders as a dead run's. They now stay until the test ends. I
found this by reading; I did not reproduce the failure.

## 2. New screen states (for the snapshots)

| App | Screen id | Shows |
|---|---|---|
| coach | `money-prices-own-free` | Prices: the one client with a price of their own trains for free ("Naledi Khoza, Free") |
| client | `booking-home-invite-nameless` | Home: an invite from a trainer with no name and no business name |
| client | `progress-check-in-reply-nameless` | Check-in: replies from a trainer with no name |
| client | `progress-check-in-reply-arabic` | Check-in: replies from a trainer named ليلى حسن |
| client | `progress-reply-nameless` | Progress: the same replies on its check-in card |
| client | `progress-reply-arabic` | Progress: the same, Arabic name |

Each at 360, 390 and 1280 px: 3 coach and 15 client screens. They change the rows by a hook or a step, so no existing screen changes.
I looked at 360 px screenshots of all six in `en`, and of the invite and the two Arabic-name states in `ar-XB`. In `en`, the
Arabic name stands first and the date after it.

## 3. Checks

Other packages shared the machine throughout (load 15 to 27 on 4 CPUs), so times are long. Installs were linked, not made.

| Check | Result | Time |
|---|---|---|
| `node --test 'e2e/tests/*.test.mjs'` | 153 passed, 1 skipped (it needs an app without snapshots) | 1 min 29 s |
| `node e2e/run.mjs sweep --app coach --screens 'money-prices-own-free,calendar-book-*'`, `en`, `en-XA`, `ar-XB`, three widths | 198 ok (on `8b876c4`; only two comments changed after it) | about 12 min for both apps |
| the same, `--app client`, the five new states and `chats-invite-nameless` | 54 ok (on `8b876c4`) | (above) |
| `node e2e/run.mjs english --base 6f57f41 --id m5a --app coach --workers 2 --shard 1/2`, `2/2` | 2,382 same (1,191 each), 0 DIFF, 0 flaky | 93 min 21 s, 93 min 01 s |
| the same, `--app client` | 1,974 same (987 each), 0 DIFF, 0 flaky | 74 min 35 s, 74 min 10 s |
| `node i18n/tools/check.mjs` | 4,463 messages, English locked, 0 errors, 0 warnings | 5 s |
| `node i18n/tools/provenance.mjs --base 6f57f41 --files "i18n/en/*/*.json"` | 0 added or changed texts | seconds |
| `node i18n/tools/literals.mjs --check` | passed, 514 files | 3 s |
| `node scripts/worldwide-gate.mjs --train --strict --workers 2`, in parts (below) | every check passed | |
| part 1: steps 1 to 4, the smokes, suites and coverage | passed, nothing skipped | 31 min 58 s |
| `--only english` (`english --train`) | 4,338 same, 18 new (section 2's), 0 DIFF | 145 min 13 s |
| `--shards 8 --only sweep-1of8` to `8of8` | 13,068 ok, 116 `known:` lines, no failure | 37 to 62 min each |

The gate ran as `--only` parts with the sweep in eight shards, as the conductor ran wave 4.3's, not as one command: together the parts
hold all its checks. The machine's Node is 22.23.5, not `.nvmrc`'s 22.23.4; the gate notes it and passes.

`english --base` opens this checkout's states on both builds, so it calls the new ones "same"; `english --train` calls them "new".
Both builds have the same inputs, since no app or catalogue file changed.

## 4. English changes

None, and no english-changes file.

## 5. For the conductor

1. Write the six new states' snapshots at the merge (`english --write`), section 2.
2. `sweep` does not stop when its browser closes: it still fails every later screen. The spec names `english.mjs` only, so I left it;
   `browserGone()` can be used there.
3. The launcher's advice to start an app's second shard a minute late is no longer needed.

## 6. Left

Nothing of the spec.
