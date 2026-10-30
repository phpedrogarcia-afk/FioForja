import { chromium } from 'playwright';
import { preview } from 'vite';
import { resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { defaultSaveData } from '../../src/game/save.ts';

const mode = process.argv[2] || 'candidate';
const root = mode === 'baseline' ? 'C:/Users/phped/.codex/worktrees/audio-lifecycle-aud01/FioForja' : process.cwd();
const dir = resolve('experiments/UX-RESET-01/evidence'); mkdirSync(dir, { recursive: true });
const server = await preview({ configFile: resolve(root, 'vite.mobile.config.ts'), preview: { host: '127.0.0.1', port: 8965, strictPort: true } });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const findings = [];
const seed = structuredClone(defaultSaveData);
async function newPage(width, height, initialSave = seed, route = '/') {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 600, hasTouch: width < 600, reducedMotion: 'reduce' });
  if (initialSave) await context.addInitScript(save => { if (!sessionStorage.getItem('ux-seeded')) { localStorage.setItem('a-forja-save', JSON.stringify(save)); sessionStorage.setItem('ux-seeded', '1'); } }, initialSave);
  const page = await context.newPage(); const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:8965${route}`); await page.waitForTimeout(700);
  return { context, page, errors };
}
try {
  for (const [width,height] of [[360,800],[392,819],[1366,768],[819,392]]) {
    const { context, page, errors } = await newPage(width,height,null);
    await page.screenshot({ path: resolve(dir, `${mode}-${width}x${height}.png`) });
    const metrics = await page.evaluate(() => ({
      text: document.body.innerText,
      overflowX: document.documentElement.scrollWidth - innerWidth,
      overflowY: document.documentElement.scrollHeight - innerHeight,
      scrollable: [...document.querySelectorAll('*')].filter(e => e.scrollHeight - e.clientHeight > 3 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map(e => ({ tag: e.tagName, className: String(e.className), height: e.clientHeight, scrollHeight: e.scrollHeight })),
      buttons: [...document.querySelectorAll('button')].filter(b => b.getBoundingClientRect().width > 0).map(b => ({ text: b.innerText, aria: b.getAttribute('aria-label'), box: b.getBoundingClientRect().toJSON() })),
      canvas: [...document.querySelectorAll('canvas')].map(c => c.getBoundingClientRect().toJSON()),
    }));
    findings.push({ mode, width, height, metrics, errors });
    assert.equal(metrics.overflowX, 0, `${width} horizontal overflow`);
    assert.deepEqual(errors, []);
    await context.close();
  }
  const { context, page, errors } = await newPage(392,819,null);
  const before = (await page.evaluate(() => JSON.parse(localStorage.getItem('a-forja-save')))) ?? seed;
  if (mode === 'baseline') {
    await page.getByRole('button', { name: 'Forja', exact: true }).click();
    await page.getByRole('button', { name: 'Começar a fabricar', exact: true }).click();
  } else {
    await page.getByRole('button', { name: /forjar agora/i }).click();
  }
  await page.getByRole('button', { name: 'Retirar do fogo para a bigorna' }).waitFor();
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('a-forja-save')));
  assert.ok(after.activeForgeAttempt, 'real forge transaction creates an attempt');
  assert.deepEqual(after.wallet,before.wallet, 'starting a forge does not debit currencies');
  findings.push({ mode, flow: 'fresh-one-touch-real-forge', pass: true, beforeMaterials: before.inventory.materials, afterMaterials: after.inventory.materials, design: after.activeForgeAttempt.design, errors });
  await page.reload(); await page.getByRole('button', { name: mode === 'baseline' ? 'Retomar ponto salvo' : 'Retomar forja' }).waitFor({ timeout: 6000 });
  findings.push({ mode, flow: 'recovery-prompt-after-reload', pass: true });
  assert.deepEqual(errors, []); await context.close();
} catch (error) { findings.push({ mode, failure: String(error), stack: error.stack }); throw error; }
finally { writeFileSync(resolve(dir, `${mode}-checks.json`), JSON.stringify(findings,null,2)); await browser.close(); await new Promise(r => server.httpServer.close(r)); }
console.log(`${mode}: ${findings.length} checks captured`);
