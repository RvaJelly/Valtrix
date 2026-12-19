// Health Connect's privacy link opens Settings > Health (plugins/health-rationale.js, PLAN H1 decision 8). The mod runs
// on health-rationale.MainActivity.kt, a copy of SDK 57's MainActivity.kt (node_modules/expo/template.tgz,
// android/app/src/main/java/com/helloworld/MainActivity.kt, with the app's package name as prebuild writes it).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';

type ModConfig = { modResults: { language: string; contents: string }; modRequest: Record<string, unknown> };
type Plugin = ((config: Record<string, unknown>) => {
  mods: { android: { mainActivity: (config: ModConfig) => Promise<ModConfig> } };
}) & { addRationale: (contents: string) => string; MARK: string; LINK: string; ACTIONS: string[] };

const require = createRequire(import.meta.url);
const plugin: Plugin = require('../plugins/health-rationale.js');
const appJson = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
const SDK57 = readFileSync(new URL('./health-rationale.MainActivity.kt', import.meta.url), 'utf8');

async function runMod(contents: string, language = 'kt'): Promise<string> {
  const config = plugin({ name: 'Voltrix', slug: 'voltrix' });
  const out = await config.mods.android.mainActivity({
    ...config,
    modResults: { language, contents },
    modRequest: { platform: 'android', modName: 'mainActivity', projectRoot: '.', platformProjectRoot: '.', introspect: false },
  });
  return out.modResults.contents;
}

const lines = (text: string) => text.split('\n').map((line) => line.trim());

describe('the health rationale mod on SDK 57’s MainActivity.kt', () => {
  test('the two Health Connect actions are the ones react-native-health-connect 5.2.0’s plugin routes here', () => {
    const libraryPlugin = readFileSync(
      new URL('../node_modules/react-native-health-connect/app.plugin.js', import.meta.url),
      'utf8',
    );
    for (const action of plugin.ACTIONS) assert.ok(libraryPlugin.includes(`'${action}'`), action);
    assert.equal(plugin.LINK, `${appJson.expo.scheme}:///settings/health`);
  });

  test('onCreate rewrites the intent before super.onCreate', async () => {
    const out = lines(await runMod(SDK57));
    const at = out.indexOf('super.onCreate(null)');
    assert.ok(at > 0);
    assert.equal(out[at - 1], `voltrixHealthRationale(intent) // ${plugin.MARK}`);
    assert.equal(out[at - 2], 'setTheme(R.style.AppTheme);');
  });

  test('either action becomes ACTION_VIEW with the Settings > Health link; anything else is left alone', async () => {
    const out = lines(await runMod(SDK57));
    const at = out.indexOf('private fun voltrixHealthRationale(intent: android.content.Intent?) {');
    assert.ok(at > 0);
    assert.deepEqual(out.slice(at, at + 8), [
      'private fun voltrixHealthRationale(intent: android.content.Intent?) {',
      'if (intent == null) return',
      'if (intent.action == "androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" ||',
      'intent.action == "android.intent.action.VIEW_PERMISSION_USAGE") {',
      'intent.action = android.content.Intent.ACTION_VIEW',
      'intent.data = android.net.Uri.parse("voltrix:///settings/health")',
      '}',
      '}',
    ]);
  });

  test('a running app (singleTask) gets the same rewrite in onNewIntent, before super.onNewIntent', async () => {
    const out = lines(await runMod(SDK57));
    const at = out.indexOf('override fun onNewIntent(intent: android.content.Intent) {');
    assert.ok(at > 0);
    assert.deepEqual(out.slice(at, at + 4), [
      'override fun onNewIntent(intent: android.content.Intent) {',
      `voltrixHealthRationale(intent) // ${plugin.MARK}`,
      'super.onNewIntent(intent)',
      '}',
    ]);
  });

  test('the rest of the file is unchanged', async () => {
    const out = await runMod(SDK57);
    const kept = out
      .split('\n')
      .filter((line) => !line.includes('voltrixHealthRationale') && !line.includes(plugin.MARK));
    const removed = SDK57.split('\n').filter((line) => !kept.includes(line));
    assert.deepEqual(removed, []);
    assert.equal(out.split('\n').length - SDK57.split('\n').length, 16);
  });

  test('running it twice changes nothing', async () => {
    const once = await runMod(SDK57);
    assert.equal(await runMod(once), once);
    assert.equal(plugin.addRationale(once), once);
  });

  test('stops loudly on a MainActivity it does not recognise', async () => {
    await assert.rejects(runMod(SDK57, 'java'), /not Kotlin/);
    assert.throws(() => plugin.addRationale(SDK57.replace('super.onCreate(null)', 'super.create(null)')), /no longer looks/);
    assert.throws(
      () => plugin.addRationale(SDK57.replace('Returns the name of the main component', 'The main component')),
      /no longer looks/,
    );
    assert.throws(
      () => plugin.addRationale(SDK57.replace('override fun getMainComponentName', 'override fun onNewIntent(i: Intent) {}\n  override fun getMainComponentName')),
      /already has an onNewIntent/,
    );
  });

  test('app.json registers it after react-native-health-connect', () => {
    const names = appJson.expo.plugins.map((p: string | [string, unknown]) => (Array.isArray(p) ? p[0] : p));
    assert.ok(names.indexOf('./plugins/health-rationale.js') > names.indexOf('react-native-health-connect'));
  });
});
