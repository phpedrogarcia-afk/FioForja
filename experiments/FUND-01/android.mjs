// Disposable, read-only AVD and synthetic data only. Never target a physical device.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { defaultSaveData } from '../../src/game/save.ts';
import { DEFAULT_DESIGN, calculateSwordAttributes } from '../../src/game/catalog.ts';

const candidate = process.argv[2];
if (!candidate) throw Error('Informe o caminho absoluto do APK candidato.');
const adb = 'C:/Users/phped/AppData/Local/Android/Sdk/platform-tools/adb.exe';
const serial = 'emulator-5562', app = 'com.projetofio.fioforja';
assert.match(serial, /^emulator-\d+$/);
const run = (...args) => execFileSync(adb, ['-s', serial, ...args], { encoding: 'utf8' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hash = value => createHash('sha256').update(value).digest('hex');
const dir = 'experiments/FUND-01/evidence'; mkdirSync(dir, { recursive: true });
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
    } catch { /* WebView may still be starting. */ }
    await sleep(500);
  }
  throw Error('WebView indisponível no AVD.');
}
async function tap(locator) {
  await locator.waitFor({ timeout: 10000 });
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox(), dpr = await page.evaluate(() => devicePixelRatio);
  assert.ok(box, 'Botão sem área de toque');
  run('shell', 'input', 'tap', String(Math.round((box.x + box.width / 2) * dpr + offset.screenX)), String(Math.round((box.y + box.height / 2) * dpr + offset.screenY)));
}
const readSave = () => page.evaluate(() => JSON.parse(localStorage.getItem('a-forja-save')));
try {
  for (let i = 0; i < 90; i++) {
    try { if (run('shell', 'getprop', 'sys.boot_completed').trim() === '1') break; } catch { /* Device starting. */ }
    if (i === 89) throw Error('AVD não terminou a inicialização.');
    await sleep(1000);
  }
  result.baselineInstall = run('install', '-r', 'C:/Users/phped/Documents/FioForja/APK/FioForja-UX-RESET-01-v0.2.12.apk');
  await connect();
  const fixture = structuredClone(defaultSaveData);
  fixture.wallet = { gold: 5000, rubies: 200, diamonds: 20 };
  fixture.inventory.materials.catalyst_astral = 2;
  fixture.inventory.components = [{ id:'fund-legacy-piece', name:'Guarda legada', category:'guard', componentKey:'guard_cross', rarity:'Rara', icon:'🛡', description:'Apenas teste', acquiredAt:1 }];
  fixture.gallery = [70, 75, 80, 85].map((quality, i) => {
    const design = { ...DEFAULT_DESIGN, name: `Doadora teste ${i + 1}`, family: 'royal', profile: 'long', steel: 'steel' };
    const stats = calculateSwordAttributes(design, quality, .02, 85, 85, 85);
    return { id:`fund-donor-${i+1}`, forgeRunId:`fund-run-${i+1}`, design, quality, grade:'Mestre', heatScore:85, forgeScore:85, quenchScore:85, warp:.02, createdAt:i+1, rarity:'Rara', ...stats };
  });
  await page.evaluate(save => {
    localStorage.setItem('a-forja-save', JSON.stringify(save));
    localStorage.setItem('fund01-upgrade-marker', 'FUND-01-only-synthetic');
  }, fixture);
  await page.reload();
  run('shell', 'input', 'keyevent', '3'); await sleep(1500);
  const before = await page.evaluate(() => ({ save: localStorage.getItem('a-forja-save'), marker: localStorage.getItem('fund01-upgrade-marker') }));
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
  const after = await page.evaluate(() => ({ save: localStorage.getItem('a-forja-save'), marker: localStorage.getItem('fund01-upgrade-marker') }));
  assert.deepEqual(after, before, 'Dados do save mudaram durante a atualização');
  result.upgrade = { preservedExactly: true, saveSha256: hash(before.save), marker: after.marker };
  result.checks.push('Atualização sobre UX-RESET-01 preservou save sintético byte a byte');

  await tap(page.getByRole('navigation', { name:'Seções principais' }).getByRole('button', { name:'Fundição', exact:true }));
  await page.getByText('Junte quatro espadas da mesma raridade.').waitFor({ timeout:10000 });
  await page.screenshot({ path:`${dir}/android-foundry.png` });
  await tap(page.getByRole('button', { name:'Selecionar espada 1' }));
  const picker = page.getByRole('dialog', { name:'Escolha as doadoras' });
  for (let i = 1; i <= 4; i++) await tap(picker.getByRole('button', { name:`Selecionar Doadora teste ${i}`, exact:true }));
  await tap(picker.getByRole('button', { name:'Usar seleção (4/4)' }));
  await picker.waitFor({ state:'hidden' });
  await tap(page.getByRole('button', { name:'Fundir espadas (4/4)' }));
  let review = page.getByRole('dialog', { name:'Confirmar as quatro doadoras' });
  await review.waitFor();
  assert.deepEqual(await readSave(), JSON.parse(before.save), 'A revisão não deve consumir recursos');
  run('shell', 'input', 'keyevent', '4');
  await review.waitFor({ state:'hidden', timeout:5000 });
  assert.deepEqual(await readSave(), JSON.parse(before.save), 'Voltar da confirmação não deve consumir recursos');
  result.checks.push('Seleção manual de quatro doadoras e Voltar físico sem consumo');
  await tap(page.getByRole('button', { name:'Fundir espadas (4/4)' }));
  review = page.getByRole('dialog', { name:'Confirmar as quatro doadoras' });
  await tap(review.getByRole('button', { name:'Confirmar fundição' }));
  const reveal = page.getByRole('region', { name:'Revelação do núcleo' });
  await reveal.waitFor({ timeout:10000 });
  const fused = await readSave();
  assert.equal(fused.gallery.length, 0);
  assert.equal(fused.inventory.fusionCores.length, 1);
  assert.equal(fused.inventory.components[0].id, 'fund-legacy-piece');
  assert.equal(fused.wallet.gold, fixture.wallet.gold - 450);
  assert.equal(fused.wallet.rubies, fixture.wallet.rubies - 12);
  await page.screenshot({ path:`${dir}/android-reveal.png` });
  result.checks.push('Confirmação por toque consome quatro espadas e cria um núcleo; componente legado permanece');
  await page.reload();
  const restored = await readSave();
  assert.equal(restored.inventory.fusionCores.length, 1);
  assert.equal(restored.inventory.fusionCores[0].id, fused.inventory.fusionCores[0].id);
  result.checks.push('Núcleo e componente sobrevivem à recarga');
  result.result = 'PASS_AVD_SYNTHETIC_SAVE';
} catch (error) { result.result = 'FAIL'; result.error = String(error); throw error; }
finally {
  writeFileSync(`${dir}/android.json`, JSON.stringify(result, null, 2));
  if (browser) await browser.close().catch(() => {});
  try { run('forward', '--remove', 'tcp:9235'); } catch { /* No forwarding was installed. */ }
}
console.log(JSON.stringify(result, null, 2));
