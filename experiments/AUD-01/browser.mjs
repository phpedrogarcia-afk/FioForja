import { chromium } from 'playwright';
import { preview } from 'vite';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const server = await preview({ configFile: resolve('vite.mobile.config.ts'), preview: { port: 8983, host: '127.0.0.1', strictPort: true } });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage(); const results = [];
try {
  await page.addInitScript(() => {
    const Original = window.AudioContext;
    window.__aud = { contexts: [], starts: 0 };
    window.AudioContext = class extends Original {
      constructor(...args) { super(...args); window.__aud.contexts.push(this); }
      createBufferSource() { const source = super.createBufferSource(), start = source.start.bind(source); source.start = (...args) => { window.__aud.starts++; return start(...args); }; return source; }
    };
    window.__visible = true;
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__visible ? 'visible' : 'hidden' });
  });
  await page.goto('http://127.0.0.1:8983'); await page.getByRole('button', { name: 'Forja', exact: true }).click();
  await page.getByRole('button', { name: 'Começar a fabricar', exact: true }).click();
  await page.waitForFunction(() => window.__aud.contexts[0]?.state === 'running');
  const state = () => page.evaluate(() => ({ contexts: window.__aud.contexts.length, state: window.__aud.contexts[0].state, starts: window.__aud.starts }));
  results.push({ foreground: await state() });
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => { window.__visible = false; document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForFunction(() => window.__aud.contexts[0].state === 'suspended');
    const a = await state(); await page.waitForTimeout(350); assert.deepEqual(await state(), a);
    await page.evaluate(() => { window.__visible = true; document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForFunction(() => window.__aud.contexts[0].state === 'running');
  }
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await page.waitForFunction(() => window.__aud.contexts[0].state === 'suspended');
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow'))); await page.waitForFunction(() => window.__aud.contexts[0].state === 'running');
  await page.getByRole('button', { name: 'Silenciar', exact: true }).click(); await page.waitForFunction(() => window.__aud.contexts[0].state === 'suspended');
  assert.equal((await state()).contexts, 1); results.push({ afterCyclesAndMute: await state(), result: 'PASS', visibilityEvents: 'synthetic; real browser AudioContext' });
  await page.reload(); await page.getByRole('button', { name: 'Retomar ponto salvo', exact: true }).click();
  assert.equal(await page.evaluate(() => window.__aud.contexts.length), 0);
  await page.getByRole('button', { name: 'Ativar som', exact: true }).click();
  await page.waitForFunction(() => window.__aud.contexts[0]?.state === 'running');
  results.push({ mutePersistsAcrossReload: true, legitimateGestureRecovery: true });
} finally { writeFileSync('experiments/AUD-01/evidence/browser.json', JSON.stringify(results, null, 2)); await browser.close(); await new Promise(r => server.httpServer.close(r)); }
console.log(results);
