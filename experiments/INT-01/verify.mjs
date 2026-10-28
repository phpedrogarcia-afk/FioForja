import { chromium } from 'playwright';
import { preview } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { defaultSaveData } from '../../src/game/save.ts';
import { DEFAULT_DESIGN } from '../../src/game/catalog.ts';
import { createForgeSnapshot, restoreForgeSnapshot, stepSim } from '../../src/game/sim.ts';
import { executeStartForgeTransaction, executeForgeCheckpointTransaction } from '../../src/game/transactions.ts';
const dir=resolve('experiments/INT-01/evidence');mkdirSync(dir,{recursive:true});
const quick=process.env.INT_QUICK==='1';
const baseline='C:/Users/phped/.codex/worktrees/broken-blade-reward-eco01/FioForja';
const servers=await Promise.all([preview({configFile:resolve('vite.mobile.config.ts'),preview:{port:8991,host:'127.0.0.1',strictPort:true}}),preview({configFile:resolve(baseline,'vite.mobile.config.ts'),preview:{port:8990,host:'127.0.0.1',strictPort:true}})]);

const browser=await chromium.launch({channel:'msedge',headless:true});const results=[];
const mem=new Map();globalThis.window={localStorage:{getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)}};
const check=(name,ok,detail)=>{results.push({name,pass:!!ok,detail});assert.ok(ok,name);};
function fresh(){const s=structuredClone(defaultSaveData);delete s.forgeOnboarding;return s;}
function fixture(wanted){const st=executeStartForgeTransaction(fresh(),DEFAULT_DESIGN);assert.ok(st.success);let save=st.save;const sim=restoreForgeSnapshot(save.activeForgeAttempt.snapshot);const design=save.activeForgeAttempt.design;for(let i=0;i<10000;i++){
 const phase=sim.phase;
 const input={charging:false,action:false,reheat:false};
 if(phase==='heat')input.action=sim.heat>=(wanted==='overheat'?.99:.7);
 else if(phase==='forge'){
  if(wanted==='cold')input.charging=false;
  else if(wanted==='reheat')input.reheat=sim.heat<.4;
  else if((wanted==='broken'||wanted==='bad'))input.charging=sim.force<.99;
  else if(!sim.charging&&sim.heat<.58)input.reheat=true;
  else if(!sim.reheating)input.charging=sim.force<sim.sweetCenter-.01;
 }
 const e=stepSim(sim,.025,input,design,sim.elapsedTime+.025);
 const reached= wanted==='first'?i===0:wanted==='ready'?phase==='heat'&&sim.heat>=.7:wanted==='overheat'?phase==='heat'&&sim.heat>=.99:wanted==='rest'?sim.phase==='forge'&&sim.strikes===0:wanted==='charge'?sim.charging&&sim.force>.4:wanted==='perfect'?e.kind==='perfect':wanted==='bad'?e.kind==='hard'||e.kind==='weak':wanted==='cold'?sim.phase==='forge'&&sim.heat<.2:wanted==='reheat'?sim.reheating:wanted==='quench'?sim.phase==='quench':wanted==='broken'?sim.broken:false;
 // Persist all actual phase/strike events through the canonical transaction.
 if(e.kind||e.finished||phase!==sim.phase||reached){const cp=executeForgeCheckpointTransaction(save,createForgeSnapshot(sim,design,save.activeForgeAttempt.snapshot.revision+1));assert.ok(cp.success,cp.code);save=cp.save;}
 if(reached)return save;
 }throw Error('fixture missing '+wanted);}
const fixtures={};for(const state of ['first','ready','overheat','rest','charge','perfect','bad','cold','reheat','quench','broken'])fixtures[state]=fixture(state);
async function open(save,w,h,port=8991,reduced=true){const c=await browser.newContext({viewport:{width:w,height:h},isMobile:w<900,hasTouch:true,deviceScaleFactor:w===392?2.75:1,reducedMotion:reduced?'reduce':'no-preference'});await c.addInitScript(seed=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(window.__intFailSave&&k==='a-forja-save')throw Error('INT synthetic failure');return set.call(this,k,v);};if(!sessionStorage.getItem('int-seeded')){localStorage.setItem('a-forja-save',JSON.stringify(seed));sessionStorage.setItem('int-seeded','yes');}
 const stats=window.__intStats={raf:[],cpu:[],draw:[]};const raf=window.requestAnimationFrame.bind(window);let prev;window.requestAnimationFrame=cb=>raf(ts=>{if(prev!==undefined&&stats.raf.length<20000)stats.raf.push(ts-prev);prev=ts;const t=performance.now();cb(ts);if(stats.cpu.length<20000)stats.cpu.push(performance.now()-t);});
 const depths=new WeakMap(),starts=new WeakMap();for(const method of ['save','restore']){const orig=CanvasRenderingContext2D.prototype[method];CanvasRenderingContext2D.prototype[method]=function(...args){const depth=depths.get(this)||0;if(method==='save'){if(depth===0)starts.set(this,performance.now());depths.set(this,depth+1);}const v=orig.apply(this,args);if(method==='restore'){depths.set(this,Math.max(0,depth-1));if(depth===1&&this.canvas.clientHeight>300&&stats.draw.length<20000)stats.draw.push(performance.now()-starts.get(this));}return v;};}
 },save);const p=await c.newPage();p.on('pageerror',e=>results.push({name:'pageerror',pass:false,detail:String(e)}));await p.goto(`http://127.0.0.1:${port}`);return{c,p};}
async function saved(p){return p.evaluate(()=>JSON.parse(localStorage.getItem('a-forja-save')));}
async function recover(p){await p.getByRole('button',{name:'Retomar ponto salvo'}).click();}
function summary(a){a=a.filter(x=>x>0).sort((a,b)=>a-b);return{n:a.length,p50:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],p99:a[Math.floor(a.length*.99)],max:a.at(-1)};}
try{
 // The actual M04A HUD, not a standalone Canvas. Synthetic saves all generated by real stepSim inputs.
 for(const [w,h] of [[360,800],[392,819],[1366,768],[819,392]]){
  for(const state of (quick?["bad"]:Object.keys(fixtures))){
   const {c,p}=await open(fixtures[state],w,h);await recover(p);await p.waitForTimeout(state==='broken'?650:180);
   await p.screenshot({path:resolve(dir,`after-${state}-${w}x${h}.png`)});
   const m=await p.evaluate(()=>({xOverflow:document.documentElement.scrollWidth-innerWidth,yOverflow:document.documentElement.scrollHeight-innerHeight,phase:document.querySelector('[aria-current=step]')?.textContent,buttons:[...document.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width>0).map(e=>({text:e.textContent,box:e.getBoundingClientRect().toJSON()})),guidance:document.querySelector('#forge-guidance')?.textContent}));
   check(`no horizontal overflow ${state}/${w}`,m.xOverflow===0,m);results.push({name:`visual ${state}/${w}`,pass:true,metrics:m,fixture:'real stepSim synthetic input; not player save'});await c.close();
  }
  for(const state of ['first','rest']){const {c,p}=await open(fixtures[state],w,h,8990);await recover(p);await p.waitForTimeout(180);await p.screenshot({path:resolve(dir,`before-${state}-${w}x${h}.png`)});await c.close();}
 }
 if(!quick){
 // Live touch, checkpoints, persistence failure/retry and safe exit.
 const {c,p}=await open(fresh(),392,819,8991,false);await p.getByRole('button',{name:'Forja',exact:true}).click();await p.getByRole('button',{name:'Começar a fabricar',exact:true}).click();await p.getByText('Metal pronto. Retire do fogo.',{exact:true}).waitFor();await p.getByRole('button',{name:'Retirar do fogo para a bigorna'}).click();await p.waitForTimeout(900);
 const cdp=await c.newCDPSession(p),down=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:196,y:440}]}),up=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await p.locator('summary').click();await p.waitForTimeout(800);check('advanced controls do not charge/strike',(await saved(p)).activeForgeAttempt.snapshot.state.strikes===0);await p.locator('summary').click();
 for(let i=0;i<8;i++){
  if((await saved(p)).activeForgeAttempt.snapshot.state.heat<.58){await p.getByRole('button',{name:/^Reaquecer/}).click();await p.waitForTimeout(1300);}
  await down();await p.waitForFunction(()=>{const m=document.querySelector('[aria-label^="Força do golpe"]');return m&&parseFloat(m.lastElementChild.style.left)>=parseFloat(m.children[1].style.left)-1;},{},{timeout:4000});
  if(i===0)await p.screenshot({path:resolve(dir,'live-charge-392.png')});await up();await p.waitForTimeout(165);if(i===0){await p.screenshot({path:resolve(dir,'live-impact-392.png')});await p.waitForTimeout(850);check('touch first strike checkpoint',(await saved(p)).activeForgeAttempt.snapshot.state.strikes===1);await p.reload();await recover(p);check('checkpoint recovers physical forge',(await p.locator('[aria-current=step]').innerText()).includes('Bigorna'));}
 }
 await p.getByText('Segure para mergulhar. Solte na faixa indicada.',{exact:true}).waitFor();await down();await p.waitForTimeout(1060);await p.screenshot({path:resolve(dir,'live-quench-392.png')});await up();await p.waitForTimeout(1800);check('live touch cycle completes',(await saved(p)).forgeOnboarding.completed===true);check('one real sword',(await saved(p)).gallery.length===1);await p.screenshot({path:resolve(dir,'live-reveal-392.png')});await p.reload();check('completed onboarding and sword survive restart',(await saved(p)).forgeOnboarding.completed===true&&(await saved(p)).gallery.length===1);await c.close();
 const fail=await open(fixtures.rest,360,800);await recover(fail.p);await fail.p.evaluate(()=>window.__intFailSave=true);await fail.p.getByText('A forja está pausada porque o progresso não foi salvo.').waitFor();const before=await saved(fail.p);await fail.p.waitForTimeout(1200);check('storage failure freezes confirmed checkpoint',JSON.stringify(before)===JSON.stringify(await saved(fail.p)));await fail.p.screenshot({path:resolve(dir,'persistence-error-360.png')});await fail.p.evaluate(()=>window.__intFailSave=false);await fail.p.getByRole('button',{name:'Tentar salvar o mesmo ponto'}).click();await fail.p.waitForTimeout(150);check('retry saves same checkpoint and resumes',await fail.p.getByRole('alert').count()===0);await fail.c.close();
 // 60 seconds per build across active heat, charge/release, reheat and quench. Same machine/context/settings; not a controlled physical device experiment.
 for(const port of [8990,8991]){
  const perf=await open(fixtures.rest,392,819,port,false);await recover(perf.p);const s=await perf.c.newCDPSession(perf.p);await s.send('HeapProfiler.collectGarbage');const heapBefore=await s.send('Runtime.getHeapUsage');await perf.p.evaluate(()=>{window.__intStats.raf=[];window.__intStats.cpu=[];window.__intStats.draw=[];});const t=Date.now();
  for(let i=0;i<8;i++){
   if((await saved(perf.p)).activeForgeAttempt?.snapshot.state.heat<.58){await perf.p.getByRole('button',{name:/^Reaquecer/}).click();await perf.p.waitForTimeout(1300);}
   await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:196,y:440}]});await perf.p.waitForTimeout(280);await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await perf.p.waitForTimeout(600);
  }
  if(await perf.p.getByText('Segure para mergulhar. Solte na faixa indicada.',{exact:true}).count()){await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:196,y:440}]});await perf.p.waitForTimeout(1000);await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await perf.p.waitForTimeout(1500);}
  // Continue furnace activity instead of measuring a finished static menu.
  const strikeStats=await perf.p.evaluate(()=>window.__intStats);
  await perf.p.reload();await perf.p.getByRole('button',{name:'Forja',exact:true}).click();await perf.p.getByRole('button',{name:'Começar a fabricar',exact:true}).click();await perf.p.waitForTimeout(Math.max(1000,60000-(Date.now()-t)));
  const furnaceStats=await perf.p.evaluate(()=>window.__intStats);const a=Object.fromEntries(["raf","cpu","draw"].map(k=>[k,[...strikeStats[k],...furnaceStats[k]]]));await s.send('HeapProfiler.collectGarbage');const heapAfter=await s.send('Runtime.getHeapUsage');results.push({name:port===8990?'performance baseline':'performance integrated',pass:true,elapsedMs:Date.now()-t,rafMs:summary(a.raf),callbackMs:summary(a.cpu),canvasDrawMs:summary(a.draw),heapBefore,heapAfter,strikeSegment:{rafMs:summary(strikeStats.raf),callbackMs:summary(strikeStats.cpu),canvasDrawMs:summary(strikeStats.draw)},furnaceSegment:{rafMs:summary(furnaceStats.raf),callbackMs:summary(furnaceStats.cpu),canvasDrawMs:summary(furnaceStats.draw)},note:'two sampled segments combined; RAF interval vs synchronous Canvas command submission cost, not GPU completion; GC memory across reload not leak proof'});await perf.c.close();
 }
}
}finally{writeFileSync(resolve(dir,quick?'checks-bad-strike.json':'checks.json'),JSON.stringify(results,null,2));await browser.close();for(const server of servers)await new Promise(r=>server.httpServer.close(r));}
console.log('CHECKS',results.length);
