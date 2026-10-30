import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { defaultSaveData } from '../../src/game/save.ts';
const mode = process.argv[2] || 'candidate';
const continuation = process.argv.includes('--continue');
const adb = 'C:/Users/phped/AppData/Local/Android/Sdk/platform-tools/adb.exe';
const serial = 'emulator-5562', app = 'com.projetofio.fioforja';
assert.ok(serial.startsWith('emulator-'));
const run = (...args) => execFileSync(adb, ['-s', serial, ...args], { encoding: 'utf8' });
const wait = ms => new Promise(r => setTimeout(r, ms));
const hash = value => createHash('sha256').update(value).digest('hex');
const result = { mode, scope: 'DISPOSABLE_AVD_SYNTHETIC_SAVE', checks: [] };
let browser, page, offset = { screenX: 0, screenY: 0 };
async function connect() {
  run('shell', 'input', 'keyevent', '224'); run('shell', 'wm', 'dismiss-keyguard');
  run('shell', 'am', 'start', '-W', '-n', app + '/.MainActivity');
  for (let i = 0; i < 30; i++) {
    try {
      const pid = run('shell', 'pidof', app).trim();
      run('forward', 'tcp:9233', `localabstract:webview_devtools_remote_${pid}`);
      browser = await chromium.connectOverCDP('http://127.0.0.1:9233', { noDefaults: true });
      page = browser.contexts()[0].pages()[0]; if (page) {
        const targets = await (await fetch('http://127.0.0.1:9233/json/list')).json();
        offset = JSON.parse(targets.find(target => target.type === 'page').description);
        return;
      }
      await browser.close(); await wait(500);
    } catch { await wait(500); }
  }
  throw Error('WebView not available');
}
const audio = () => page.evaluate(() => ({ contexts: window.__aud.contexts.length, state: window.__aud.contexts[0]?.state, time: window.__aud.contexts[0]?.currentTime, starts: window.__aud.starts, gain: window.__aud.gains[0]?.gain.value, visibility: document.visibilityState }));
async function waitAudioState(expected) {
  for (let i = 0; i < 50; i++) { if ((await audio()).state === expected) return; await wait(100); }
  throw Error(`Audio state did not become ${expected}: ${JSON.stringify(await audio())}`);
}
async function tap(name) {
  const button = page.getByRole('button', { name, exact: true }); await button.waitFor({ timeout: 6000 });
  const b = await button.boundingBox(), dpr = await page.evaluate(() => devicePixelRatio);
  run('shell', 'input', 'tap', String(Math.round((b.x + b.width / 2) * dpr + offset.screenX)), String(Math.round((b.y + b.height / 2) * dpr + offset.screenY)));
}
async function outside(label, seconds = 1) {
  const requested = Date.now();
  run('shell', 'input', 'keyevent', '3');
  if (mode === 'candidate') await waitAudioState('suspended');
  else await wait(600);
  const before = await audio();
  for (let elapsed = 0; elapsed < seconds; elapsed += 5) { await wait(Math.min(5, seconds - elapsed) * 1000); }
  const after = await audio();
  result.checks.push({ label, settledAfterMs: Date.now() - requested - seconds * 1000, before, after });
  if (mode === 'candidate') { assert.equal(after.state, 'suspended'); assert.equal(after.starts, before.starts); }
  run('shell', 'am', 'start', '-W', '-n', app + '/.MainActivity'); await wait(500);
  if (mode === 'candidate') await waitAudioState(await page.evaluate(() => JSON.parse(localStorage.getItem('a-forja-save')).muted) ? 'suspended' : 'running');
}
try {
  await connect();
  if (mode === 'candidate' && continuation) {
    const prior = JSON.parse(readFileSync('experiments/AUD-01/evidence/android-background-proof.json', 'utf8'));
    result.upgrade = prior.upgrade; result.checks.push(prior.checks[0]); result.continuedFrom = 'android-background-proof.json: same APK; suspended 30s and upgrade already proven; gain.value was an invalid silence assertion on a suspended context';
  } else if (mode === 'candidate') {
    run('shell', 'input', 'keyevent', '3'); await wait(1600);
    const before = await page.evaluate(() => ({ save: localStorage.getItem('a-forja-save'), marker: localStorage.getItem('aud-upgrade-marker') }));
    run('shell', 'am', 'force-stop', app); await browser.close().catch(() => {});
    result.install = run('install', '-r', 'C:/Users/phped/Documents/FioForja/APK/FioForja-AUD-01-v0.2.11.apk');
    await connect();
    const after = await page.evaluate(() => ({ save: localStorage.getItem('a-forja-save'), marker: localStorage.getItem('aud-upgrade-marker') }));
    assert.deepEqual(after, before); result.upgrade = { identicalSave: true, sha256: hash(before.save), marker: after.marker };
  } else {
    await page.evaluate(seed => { localStorage.setItem('a-forja-save', JSON.stringify(seed)); localStorage.setItem('aud-upgrade-marker', 'AUD01-synthetic-only'); }, structuredClone(defaultSaveData));
  }
  await page.addInitScript(() => {
    const Original = window.AudioContext;
    window.__aud = { contexts: [], gains: [], starts: 0 };
    window.AudioContext = class extends Original {
      constructor(...args) { super(...args); window.__aud.contexts.push(this); }
      createGain() { const n = super.createGain(); window.__aud.gains.push(n); return n; }
      createOscillator() { return this.observe(super.createOscillator()); }
      createBufferSource() { return this.observe(super.createBufferSource()); }
      observe(n) { const start = n.start.bind(n); n.start = (...args) => { window.__aud.starts++; return start(...args); }; return n; }
    };
  });
  await page.reload();
  if (mode === 'baseline') { await tap('Forja'); await tap('Começar a fabricar'); }
  else await tap('Retomar ponto salvo');
  await wait(700); result.foreground = await audio(); assert.equal(result.foreground.contexts, 1); assert.equal(result.foreground.state, 'running');
  if (!continuation) await outside('Home 30 seconds', 30);
  if (mode === 'candidate') {
    assert.equal((await audio()).contexts, 1); assert.equal((await audio()).state, 'running');
    for (let i = 0; i < 5; i++) await outside(`rapid cycle ${i + 1}`, 0);
    await tap('Silenciar'); await outside('muted return', 1); assert.equal((await audio()).state, 'suspended');
    await tap('Ativar som'); await wait(300); assert.equal((await audio()).state, 'running');
    run('shell', 'input', 'keyevent', '223');
    await waitAudioState('suspended');
    result.locked = await audio(); result.lockPower = run('shell', 'dumpsys', 'power').split('\n').find(line => line.includes('mWakefulness='));
    await wait(1000); assert.deepEqual(await audio(), result.locked);
    run('shell', 'input', 'keyevent', '224'); run('shell', 'wm', 'dismiss-keyguard');
    await waitAudioState('running'); assert.equal((await audio()).contexts, 1);
    await tap('Retirar do fogo para a bigorna'); await wait(300); const before = await page.evaluate(() => JSON.parse(localStorage.getItem('a-forja-save')));
    await outside('during active forge', 1); const after = await page.evaluate(() => JSON.parse(localStorage.getItem('a-forja-save')));
    assert.equal(after.activeForgeAttempt.forgeRunId, before.activeForgeAttempt.forgeRunId); assert.deepEqual(after.wallet, before.wallet); assert.deepEqual(after.inventory, before.inventory);
    result.forgePreserved = true;
    await page.screenshot({ path: 'experiments/AUD-01/evidence/android-forge.png' });
  }
  result.result = mode === 'baseline' ? 'BASELINE_RECORDED' : 'PASS_AVD_STATE_AND_SOURCE_OBSERVATIONS';
} catch (error) { result.result = 'FAIL'; result.error = String(error); throw error; }
finally { writeFileSync(`experiments/AUD-01/evidence/android-${mode}.json`, JSON.stringify(result, null, 2)); if (browser) await browser.close().catch(() => {}); }
console.log(JSON.stringify(result, null, 2));
