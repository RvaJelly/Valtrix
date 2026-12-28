# CLDR and format fixtures

| File | What |
|---|---|
| `golden.json` | the vectors the formatters must reproduce (DESIGN 4.3, 12.2): preferences, a call, the text it gives. `format-golden.test.mjs` reads them; pseudo builds copy them for the on-device check page |
| `append-golden.mjs` | adds vectors to `golden.json`. The way to add one today |
| `record-golden.mjs` | recorded the first 803 vectors. **It can no longer run** |
| `locales.json` | the language list `tools/cldr.mjs` needs, from before `i18n/locales.json`; `cldr-data.test.mjs` checks that both agree |
| `helpers.mjs` | paths, loaders and the CLDR version check the tests and both scripts share |

`record-golden.mjs` ran the apps' own `lib/format.ts`, `lib/units.ts` and `lib/money.ts` as they were before Release C
and wrote down what they showed. F5 rewrote those files over the core, so the code it recorded is gone. It stays as the
record of where the 803 vectors came from; they are never recorded again.

To add vectors, extend `append-golden.mjs` and run it from the repository root:

```
node i18n/tests/fixtures/cldr/append-golden.mjs
```

It keeps the 803 recorded vectors with their ids, writes its own after them (58 today, from PLAN M4c) and gives the same
bytes when run again. Add new vectors after the ones it already writes, since an id holds the vector's place in the list.
It needs a Node with CLDR 48 (`requireCldr48()`), and takes its expected texts from the recorded vectors or from Node's
Intl, never from the formatters under test.
