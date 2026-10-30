import { chromium } from 'playwright';
import { preview } from 'vite';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const server=await preview({configFile:'C:/Users/phped/.codex/worktrees/ux-reset-direct-forge/FioForja/vite.mobile.config.ts',preview:{host:'127.0.0.1',port:8975,strictPort:true}});
const browser=await chromium.launch({channel:'msedge',headless:true});
let observation;
try {const page=await browser.newPage({viewport:{width:392,height:819}});await page.goto('http://127.0.0.1:8975/#craft'); await page.waitForTimeout(500); const text=await page.locator('main').allTextContents(); const present=text.some(s=>s.includes('Junte quatro espadas da mesma raridade.')); observation={desiredInstructionPresent:present, actualMain:text}; assert.ok(present,'FUND-01: instrução direta de quatro espadas ainda ausente');}
catch(e){observation={...observation,error:String(e)};process.exitCode=1;}finally{writeFileSync(resolve('experiments/FUND-01/evidence/red.json'),JSON.stringify(observation,null,2));await browser.close();await new Promise(r=>server.httpServer.close(r));}
