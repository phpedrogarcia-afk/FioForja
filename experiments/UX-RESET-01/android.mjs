// Disposable read-only AVD only. Never run against the owner's phone.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { defaultSaveData } from '../../src/game/save.ts';

const candidate = process.argv[2];
if (!candidate) throw Error('Informe o caminho absoluto do APK candidato.');
const adb = 'C:/Users/phped/AppData/Local/Android/Sdk/platform-tools/adb.exe';
const serial = 'emulator-5562', app = 'com.projetofio.fioforja';
assert.ok(serial.startsWith('emulator-'));
const run = (...args) => execFileSync(adb, ['-s', serial, ...args], { encoding: 'utf8' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hash = value => createHash('sha256').update(value).digest('hex');
const dir = 'experiments/UX-RESET-01/evidence'; mkdirSync(dir, { recursive: true });
const result = { scope: 'READ_ONLY_AVD_SYNTHETIC_SAVE', serial, candidate, checks: [] };
let browser, page, offset;
async function connect() {
  run('shell', 'input', 'keyevent', '224'); run('shell', 'wm', 'dismiss-keyguard');
  run('shell', 'am', 'start', '-W', '-n', `${app}/.MainActivity`);
  for (let i = 0; i < 35; i++) {
    try {
      const pid = run('shell', 'pidof', app).trim();
      run('forward', 'tcp:9235', `localabstract:webview_devtools_remote_${pid}`);
      browser = await chromium.connectOverCDP('http://127.0.0.1:9235', { noDefaults: true });
      page = browser.contexts()[0].pages()[0];
      if (page) {
        const targets = await (await fetch('http://127.0.0.1:9235/json/list')).json();
        offset = JSON.parse(targets.find(target => target.type === 'page').description);
        return;
      }
      await browser.close();
    } catch { /* Android can take a few seconds to start WebView. */ }
    await sleep(500);
  }
  throw Error('WebView indisponível no AVD.');
}
async function tap(locator) {
  await locator.waitFor({ timeout: 10000 });
  const box = await locator.boundingBox(), dpr = await page.evaluate(() => devicePixelRatio);
  assert.ok(box, 'Botão sem área de toque');
  run('shell', 'input', 'tap', String(Math.round((box.x + box.width / 2) * dpr + offset.screenX)), String(Math.round((box.y + box.height / 2) * dpr + offset.screenY)));
}
try {
  for (let i = 0; i < 90; i++) {
    try { if (run('shell', 'getprop', 'sys.boot_completed').trim() === '1') break; } catch { /* Device starting. */ }
    if (i === 89) throw Error('AVD não terminou a inicialização.');
    await sleep(1000);
  }
  result.baselineInstall = run('install', '-r', 'C:/Users/phped/Documents/FioForja/APK/FioForja-AUD-01-v0.2.11.apk');
  await connect();
  const fixture = structuredClone(defaultSaveData);
  fixture.wallet.gold = 713;
  fixture.lastDesign = { ...fixture.lastDesign, name: 'Lâmina antiga de teste', inscription: 'ANTIGA', length: 1.13 };
  await page.evaluate(save => {
    localStorage.setItem('a-forja-save', JSON.stringify(save));
    localStorage.setItem('ux-reset-upgrade-marker', 'UX-RESET-01-only-synthetic');
  }, fixture);
  await page.reload();
  run('shell', 'input', 'keyevent', '3'); await sleep(1500);
  const before = await page.evaluate(() => ({ save: localStorage.getItem('a-forja-save'), marker: localStorage.getItem('ux-reset-upgrade-marker') }));
  run('shell', 'am', 'force-stop', app); await browser.close().catch(() => {});
  result.upgradeInstall = run('install', '-r', candidate);
  run('shell', 'svc', 'wifi', 'disable'); run('shell', 'svc', 'data', 'disable');
  let network = '';
  for (let i = 0; i < 20; i++) {
    network = run('shell', 'dumpsys', 'connectivity').split('\n').find(line => line.includes('Active default network:')) || '';
    if (/none/i.test(network)) break;
    await sleep(500);
  }
  assert.match(network, /none/i, 'O emulador não confirmou estado offline');
  result.offline = network.trim();
  await connect();
  const after = await page.evaluate(() => ({ save: localStorage.getItem('a-forja-save'), marker: localStorage.getItem('ux-reset-upgrade-marker') }));
  assert.deepEqual(after, before, 'Dados do save mudaram durante a atualização');
  result.upgrade = { preservedExactly: true, saveSha256: hash(before.save), marker: after.marker };
  result.checks.push('Atualização sobre AUD-01 preservou save e marcador sintéticos');
  await page.screenshot({ path: `${dir}/android-home.png` });
  const nav = page.getByRole('navigation', { name: 'Seções principais' });
  for (const label of ['Forjar', 'Arsenal', 'Fundição', 'Loja']) assert.equal(await nav.getByRole('button', { name: label, exact: true }).count(), 1, label);
  assert.equal(await nav.getByRole('button').count(), 4);
  result.checks.push('Quatro seções acessíveis');
  const mainAction = page.getByRole('button', { name: /forjar agora/i });
  await tap(mainAction);
  await page.getByRole('button', { name: 'Retirar do fogo para a bigorna' }).waitFor({ timeout: 15000 });
  const started = await page.evaluate(() => JSON.parse(localStorage.getItem('a-forja-save')));
  assert.ok(started.activeForgeAttempt && !started.activeForgeAttempt.isTraining);
  result.attempt = { id: started.activeForgeAttempt.attemptId, material: started.activeForgeAttempt.materialConsumed };
  result.checks.push('Um toque iniciou tentativa real persistida');
  run('shell', 'input', 'keyevent', '4');
  await page.getByText('Sair da bigorna?', { exact: true }).waitFor({ timeout: 5000 });
  result.checks.push('Voltar físico abre saída segura durante a forja');
  await page.screenshot({ path: `${dir}/android-safe-back.png` });
  result.result = 'PASS_AVD_SYNTHETIC_SAVE';
} catch (error) { result.result = 'FAIL'; result.error = String(error); throw error; }
finally {
  writeFileSync(`${dir}/android.json`, JSON.stringify(result, null, 2));
  if (browser) await browser.close().catch(() => {});
  try { run('forward', '--remove', 'tcp:9235'); } catch { /* No forwarding was installed. */ }
}
console.log(JSON.stringify(result, null, 2));
