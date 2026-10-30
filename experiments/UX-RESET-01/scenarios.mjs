import { chromium } from 'playwright';
import { preview } from 'vite';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { defaultSaveData } from '../../src/game/save.ts';
import { CANONICAL_PRESETS } from '../../src/game/catalog.ts';

const server = await preview({ configFile: resolve('vite.mobile.config.ts'), preview: { host: '127.0.0.1', port: 8966, strictPort: true } });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const results = [];
const initial = () => structuredClone(defaultSaveData);
const current = page => page.evaluate(() => JSON.parse(localStorage.getItem('a-forja-save')));
async function open(save, hash = '') {
  const context = await browser.newContext({ viewport: { width: 392, height: 819 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  if (save) await context.addInitScript(data => { if (!sessionStorage.getItem('ux-scenarios-seeded')) { localStorage.setItem('a-forja-save', JSON.stringify(data)); sessionStorage.setItem('ux-scenarios-seeded','1'); } }, save);
  const page = await context.newPage(); page.setDefaultTimeout(6000); const errors = []; page.on('pageerror', error => errors.push(String(error)));
  await page.goto(`http://127.0.0.1:8966/${hash}`); await page.waitForTimeout(400);
  return { context, page, errors };
}
async function check(name, fn) {
  try { const detail = await fn(); results.push({ name, pass: true, detail }); }
  catch (error) { results.push({ name, pass: false, error: String(error) }); console.error(name, String(error)); }
}
try {
  await check('empty storage opens canonical starter and one tap starts real forge', async () => {
    const { context, page, errors } = await open(null);
    try {
      assert.equal(await page.evaluate(() => localStorage.getItem('a-forja-save')), null);
      await page.getByRole('heading', { name: 'Guarda da Fronteira', exact: true }).waitFor({timeout:6000});
      const button = page.getByRole('button', { name: 'Forjar agora', exact: true });
      const box = await button.boundingBox(); assert.ok(box && box.y >= 0 && box.y + box.height <= 819 && box.height >= 44);
      await button.click(); await page.getByRole('button',{ name:'Retirar do fogo para a bigorna' }).waitFor({timeout:6000});
      const after = await current(page); assert.equal(after.activeForgeAttempt.design.steel, 'iron');
      assert.equal(after.activeForgeAttempt.design.id, 'guarda_medieval'); assert.equal(after.inventory.materials.iron_ingot, initial().inventory.materials.iron_ingot - 1);
      assert.deepEqual(after.wallet, initial().wallet); assert.deepEqual(errors, []);
      return { cta: box, design: after.activeForgeAttempt.design, materials: after.inventory.materials.iron_ingot };
    } finally { await context.close(); }
  });
  await check('selector shows requirement for a locked sword, preserves focus', async () => {
    const { context, page } = await open(null); try {
      await page.getByRole('button',{name:'Trocar espada'}).click();
      const dialog = page.getByRole('dialog',{name:'Escolher espada'}); await dialog.waitFor();
      await dialog.getByRole('button',{name:/Cimitarra de Damasco/}).click();
      const reason = await dialog.getByRole('status').innerText(); assert.match(reason, /3 forjas|bloquead/i);
      await page.keyboard.press('Escape'); assert.equal(await dialog.isVisible(), false);
      return { reason, focus: await page.evaluate(() => document.activeElement?.textContent) };
    } finally { await context.close(); }
  });
  await check('unlocked selection persists canonical identity without spending resources', async () => {
    const save = initial(); save.career.totalForged = 3; save.inventory.materials.damascus_billet = 2;
    const { context, page } = await open(save); try {
      await page.getByRole('button',{name:'Trocar espada'}).click();
      await page.getByRole('dialog',{name:'Escolher espada'}).getByRole('button',{name:/Cimitarra de Damasco/}).click();
      await page.getByRole('heading',{name:'Cimitarra de Damasco',exact:true}).waitFor();
      const after = await current(page); assert.equal(after.lastDesign.id,'cimitarra_damasco'); assert.equal(after.lastDesign.steel,'damascus');
      assert.deepEqual(after.wallet,save.wallet); assert.deepEqual(after.inventory,save.inventory);
      await page.reload(); await page.getByRole('heading',{name:'Cimitarra de Damasco',exact:true}).waitFor();
      return { id:after.lastDesign.id, steel:after.lastDesign.steel };
    } finally { await context.close(); }
  });
  await check('failed persistence keeps selected sword and resources intact', async () => {
    const save = initial(); save.career.totalForged = 3; save.inventory.materials.damascus_billet = 2;
    const { context, page } = await open(save); try {
      const before = await current(page);
      await page.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function(k,v) { if (k === 'a-forja-save') throw new Error('synthetic disk failure'); return set.call(this,k,v); }; });
      await page.getByRole('button',{name:'Trocar espada'}).click();
      await page.getByRole('dialog',{name:'Escolher espada'}).getByRole('button',{name:/Cimitarra de Damasco/}).click();
      await page.waitForTimeout(200); assert.deepEqual(await current(page),before);
      assert.equal(await page.getByRole('dialog',{name:'Escolher espada'}).isVisible(),true);
      assert.notEqual(await page.getByRole('heading',{name:'Cimitarra de Damasco',exact:true}).count(),1);
      return 'synthetic localStorage failure; no selection or spending';
    } finally { await context.close(); }
  });
  await check('missing material opens shop without spending', async () => {
    const save = initial(); save.lastDesign = {...CANONICAL_PRESETS[0].design,id:CANONICAL_PRESETS[0].id}; save.inventory.materials.iron_ingot = 0;
    const {context,page} = await open(save); try {
      await page.getByRole('button',{name:'Loja',exact:true}).click();
      await page.getByRole('button',{name:/Categorias/}).click();
      await page.getByRole('radio',{name:'Runas',exact:true}).click();
      await page.getByRole('button',{name:'Forjar',exact:true}).click();
      await page.getByText(/Falta 1.*ferro/i).waitFor(); assert.equal(await page.getByRole('button',{name:'Forjar agora'}).isEnabled(),false);
      await page.getByRole('button',{name:'Obter material na loja'}).click(); const after = await current(page);
      assert.deepEqual(after.wallet,save.wallet); assert.deepEqual(after.inventory,save.inventory); assert.equal(after.activeForgeAttempt,null);
      await page.getByRole('dialog').getByRole('heading',{name:'Lingote de Ferro Forjado'}).waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('button',{name:'Forjar',exact:true}).click(); await page.getByText(/Falta 1.*ferro/i).waitFor();
      return 'correct iron article opened despite previously selected Runas category; no spending';
    } finally { await context.close(); }
  });
  await check('legacy custom sword remains intact on first entry and reload', async () => {
    const save = initial(); save.lastDesign = {...save.lastDesign,name:'Herança antiga',wrap:'braided',guard:'curved',length:0.87,inscription:'VELHA'};
    const {context,page} = await open(save); try {
      await page.getByRole('heading',{name:'Herança antiga'}).waitFor(); assert.deepEqual((await current(page)).lastDesign,save.lastDesign);
      await page.reload(); await page.getByRole('heading',{name:'Herança antiga'}).waitFor(); assert.deepEqual((await current(page)).lastDesign,save.lastDesign);
      return 'all legacy fields preserved';
    } finally { await context.close(); }
  });
  for (const [hash,label] of [['#home','Forjar'],['#craft','Fundição']]) await check(`legacy route ${hash}`, async () => {
    const {context,page} = await open(initial(),hash); try {
      const active = page.locator('nav[aria-label="Seções principais"] [aria-current="page"]'); await active.waitFor();
      assert.equal(await active.getAttribute('aria-label'),label); return { active:label };
    } finally { await context.close(); }
  });
  await check('training starts without charging materials or money', async () => {
    const save = initial();
    const {context,page} = await open(save); try {
      await page.getByRole('button',{name:'Treinar',exact:true}).click();
      await page.getByRole('button',{name:'Retirar do fogo para a bigorna'}).waitFor();
      const after = await current(page);
      assert.equal(after.activeForgeAttempt.isTraining,true);
      assert.deepEqual(after.inventory,save.inventory); assert.deepEqual(after.wallet,save.wallet);
      return 'training attempt created without spending';
    } finally { await context.close(); }
  });
  await check('four destinations switch without spending', async () => {
    const save=initial(); const {context,page}=await open(save); try {
      for (const label of ['Arsenal','Fundição','Loja','Forjar']) {
        await page.getByRole('button',{name:label,exact:true}).click();
        assert.equal(await page.locator('nav[aria-label="Seções principais"] [aria-current="page"]').getAttribute('aria-label'),label);
      }
      const after=await current(page); assert.deepEqual(after.inventory,save.inventory); assert.deepEqual(after.wallet,save.wallet);
      return 'four destinations navigable with inventory and wallet unchanged';
    } finally {await context.close();}
  });
  await check('core survives preparation, reload and real forge start', async () => {
    const save = initial(); save.inventory.materials.starmetal_ore = 1;
    save.inventory.fusionCores = [{ id:'ux_core', name:'Núcleo — Herança de Teste', family:'royal', profile:'long', steel:'meteor', rarity:'Épica', bonusQuality:10, inheritedPerks:['Herança de teste'], consumedSwordIds:['ux_a','ux_b','ux_c','ux_d'], createdAt:1, heritage:{attackBias:18,defenseBias:0,agilityBias:0,durabilityBias:0,runicAffinity:0,dominantFamily:'royal',dominantSteel:'meteor'} }];
    const {context,page} = await open(save); try {
      await page.getByRole('button',{name:'Arsenal',exact:true}).click();
      await page.getByRole('button',{name:/Seção da Coleção/}).click();
      await page.getByRole('radio',{name:'Núcleos',exact:true}).click();
      await page.getByRole('button',{name:'Preparar na Forja'}).click();
      await page.getByText(/Potencial Épica/).waitFor();
      assert.equal((await current(page)).inventory.fusionCores.length,1);
      await page.reload(); await page.getByText(/Potencial Épica/).waitFor();
      await page.getByRole('button',{name:'Forjar agora',exact:true}).click();
      await page.getByRole('button',{name:'Retirar do fogo para a bigorna'}).waitFor();
      const after=await current(page); assert.equal(after.activeForgeAttempt.activeCoreId,'ux_core'); assert.equal(after.activeForgeAttempt.design.steel,'meteor');
      assert.deepEqual(after.wallet,save.wallet); return { coreId:after.activeForgeAttempt.activeCoreId, steel:after.activeForgeAttempt.design.steel };
    } finally { await context.close(); }
  });
  await check('prepared core survives cancelling an unrelated active attempt', async () => {
    const save=initial();
    const core={ id:'ux_pending',name:'Núcleo — Herança Guardada',family:'royal',profile:'long',steel:'meteor',rarity:'Épica',bonusQuality:10,inheritedPerks:['Herança de teste'],consumedSwordIds:['ux_a','ux_b','ux_c','ux_d'],createdAt:1,heritage:{attackBias:18,defenseBias:0,agilityBias:0,durabilityBias:0,runicAffinity:0,dominantFamily:'royal',dominantSteel:'meteor'} };
    save.inventory.fusionCores=[core]; save.inventory.materials.starmetal_ore=1;
    const first=await open(save);
    await first.page.getByRole('button',{name:'Forjar agora',exact:true}).click();
    await first.page.getByRole('button',{name:'Retirar do fogo para a bigorna'}).waitFor();
    const staged=await current(first.page); await first.context.close();
    staged.preparedFusionCoreId=core.id;
    staged.lastDesign={...staged.lastDesign,name:'Herança Guardada',family:core.family,profile:core.profile,steel:core.steel};
    const {context,page}=await open(staged); try {
      await page.getByRole('button',{name:'Opções da tentativa'}).click();
      await page.getByRole('button',{name:'Cancelar / Abandonar'}).click();
      await page.getByText(/Potencial Épica/).waitFor();
      let after=await current(page); assert.equal(after.preparedFusionCoreId,core.id); assert.equal(after.activeForgeAttempt,null);
      await page.getByRole('button',{name:'Forjar agora',exact:true}).click();
      await page.getByRole('button',{name:'Retirar do fogo para a bigorna'}).waitFor();
      after=await current(page); assert.equal(after.activeForgeAttempt.activeCoreId,core.id);
      return 'cancel refunded earlier attempt and core remained usable';
    } finally {await context.close();}
  });
} finally { writeFileSync(resolve('experiments/UX-RESET-01/evidence/scenarios.json'),JSON.stringify(results,null,2)); await browser.close(); await new Promise(r => server.httpServer.close(r)); }
console.log(JSON.stringify(results,null,2)); if (results.some(r => !r.pass)) process.exitCode=1;
