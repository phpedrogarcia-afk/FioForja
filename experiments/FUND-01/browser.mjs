import { chromium } from 'playwright';
import { preview } from 'vite';
import { resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { defaultSaveData } from '../../src/game/save.ts';
import { calculateSwordAttributes } from '../../src/game/catalog.ts';
const dir=resolve('experiments/FUND-01/evidence'); mkdirSync(dir,{recursive:true});
export const fixture=()=>{
 const s=structuredClone(defaultSaveData); s.wallet={gold:5000,rubies:200,diamonds:20}; s.inventory.materials.catalyst_astral=3;
 s.gallery=[72,78,85,92].map((quality,i)=>{const design={name:`Doadora ${i+1}`,family:'royal',profile:'long',steel:'steel',guard:'cross',pommel:'disc',wrap:'leather',inscription:'',runes:false,length:1}; const stats=calculateSwordAttributes(design,quality,.02,85,85,85);return {id:`donor_${i}`,design,quality,grade:'Mestre',heatScore:85,forgeScore:85,quenchScore:85,warp:.02,createdAt:1,damage:stats.damage,defense:stats.defense,agility:stats.agility,durability:stats.durability,baseDamage:stats.damage,baseDefense:stats.defense,baseAgility:stats.agility,baseDurability:stats.durability,rarity:'Rara',perks:[],broken:false,favorite:false};});
 return s;
};
const mode=process.argv[2]||'baseline';
const root=mode==='baseline'?'C:/Users/phped/.codex/worktrees/ux-reset-direct-forge/FioForja':process.cwd();
const server=await preview({configFile:resolve(root,'vite.mobile.config.ts'),preview:{host:'127.0.0.1',port:8974,strictPort:true}});
const browser=await chromium.launch({channel:'msedge',headless:true});const results=[];
try { for(const [width,height] of [[360,800],[392,819],[819,392],[1366,768]]) {
 const ctx=await browser.newContext({viewport:{width,height},isMobile:width<600,hasTouch:width<600,reducedMotion:'reduce'});await ctx.addInitScript(s=>localStorage.setItem('a-forja-save',JSON.stringify(s)),fixture()); const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.goto('http://127.0.0.1:8974/#craft');await page.waitForTimeout(600);await page.screenshot({path:resolve(dir,`${mode}-${width}x${height}.png`)});
 const metrics=await page.evaluate(()=>({text:document.body.innerText,overflowX:document.documentElement.scrollWidth-innerWidth,buttons:[...document.querySelectorAll('button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&r.bottom>0&&r.top<innerHeight}).map(e=>({label:e.innerText||e.getAttribute('aria-label'),box:e.getBoundingClientRect().toJSON()})),scrollable:[...document.querySelectorAll('*')].filter(e=>e.scrollHeight-e.clientHeight>3&&/auto|scroll/.test(getComputedStyle(e).overflowY)).map(e=>({height:e.clientHeight,scrollHeight:e.scrollHeight}))}));results.push({width,height,metrics,errors});assert.equal(metrics.overflowX,0);assert.deepEqual(errors,[]);await ctx.close();}
}finally{writeFileSync(resolve(dir,`${mode}-metrics.json`),JSON.stringify(results,null,2));await browser.close();await new Promise(r=>server.httpServer.close(r));}
console.log(`${mode}: ${results.length} captured`);
