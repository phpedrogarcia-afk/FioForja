import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CANONICAL_PRESETS } from './catalog.ts';
import { defaultSaveData, loadSave } from './save.ts';
import { createForgeSnapshot, restoreForgeSnapshot, stepSim, type SimInput } from './sim.ts';
import { executeStartForgeTransaction, executeForgeCheckpointTransaction, executeFinishSwordTransaction, executeClaimRewardsTransaction, retryPersistSave, executeRecycleScrapTransaction } from './transactions.ts';

function storage() {
 const map = new Map<string,string>();
 let fail=false;
 const local = { getItem:(k:string)=>map.get(k)??null, setItem:(k:string,v:string)=>{if(fail) throw new Error("disk unavailable");map.set(k,v);}, removeItem:(k:string)=>map.delete(k) };
 (globalThis as any).localStorage=local; (globalThis as any).window={localStorage:local};
 return {fail:(value:boolean)=>{fail=value;}};
}

/** Cold, excessive blows are physically simulated; every phase/strike is committed. */
function brokenForge(training=false, initial=defaultSaveData) {
 let save=structuredClone(initial);
 const start=executeStartForgeTransaction(save,CANONICAL_PRESETS[0].design,{isTraining:training});
 assert.equal(start.success,true,start.error); save=start.save;
 const design=save.activeForgeAttempt!.design;
 const sim=restoreForgeSnapshot(save.activeForgeAttempt!.snapshot!)!;
 for(let frame=0;frame<3000&&!sim.done;frame++) {
   const input:SimInput={charging:false,action:false,reheat:false};
   if(sim.phase==='heat') input.action=true;
   if(sim.phase==='forge') input.charging=sim.force<.99;
   const previous=sim.phase;
   const event=stepSim(sim,.025,input,design,sim.elapsedTime+.025);
   if(event.kind||event.finished||sim.phase!==previous) {
     const snapshot=createForgeSnapshot(sim,design,save.activeForgeAttempt!.snapshot!.revision+1);
     const result=executeForgeCheckpointTransaction(save,snapshot);
     assert.equal(result.success,true,`${result.code}: ${result.error}`);save=result.save;
   }
 }
 assert.equal(sim.broken,true,'must break through genuine simulated strikes');
 assert.equal(sim.done,true); assert.ok(sim.strikes>0);
 return {save,sim,design};
}

type Offer = { swordId:string; rewards:import('./types.ts').ForgeRewardsData };
const offers=(save:import('./types.ts').SaveData):Offer[] => (save as import('./types.ts').SaveData & {brokenRewardOffers?:Offer[]}).brokenRewardOffers || [];
function finishedBroken(initial=defaultSaveData) {
 const played=brokenForge(false,initial);const done=executeFinishSwordTransaction(played.save,played.sim,played.design);
 assert.equal(done.success,true,done.error);assert.ok(done.payload);return {...played,done,sword:done.payload!};
}

test('real broken forge persists an offer; selling two scrap credits exactly its gold once across restart',()=>{
 storage();const {save:before,sim,design,done,sword}=finishedBroken();
 assert.equal(done.save.inventory.materials.scrap,before.inventory.materials.scrap+2);
 assert.equal(done.save.wallet.gold,before.wallet.gold);assert.equal(done.save.gallery.length,0);
 assert.equal(done.save.career.brokenBlades,before.career.brokenBlades+1);
 const stored=loadSave();const offer=offers(stored).find(o=>o.swordId===sword.id);
 assert.ok(offer,'finish must durably preserve the claimable offer');
 assert.equal(offer.rewards.forgeRunId,sword.forgeRunId);assert.ok(offer.rewards.gold>0);
 assert.equal(offer.rewards.items.length,0);assert.equal(offer.rewards.rubies,0);assert.equal(offer.rewards.diamonds,0);
 const altered=executeClaimRewardsTransaction(stored,{...offer.rewards,gold:offer.rewards.gold+1});
 assert.equal(altered.success,false);assert.deepEqual(altered.save,stored);
 const claim=executeClaimRewardsTransaction(stored,offer.rewards);
 assert.equal(claim.success,true,`expected scrap sale, got ${claim.code}: ${claim.error}`);
 assert.equal(claim.save.wallet.gold,before.wallet.gold+offer.rewards.gold);
 assert.equal(claim.save.inventory.materials.scrap,before.inventory.materials.scrap);
 assert.ok(claim.save.claimedForgeRewardIds.includes(sword.forgeRunId!));
 assert.equal(claim.save.career.brokenBlades,before.career.brokenBlades+1);
 const loaded=loadSave();assert.equal(loaded.wallet.gold,claim.save.wallet.gold);assert.equal(loaded.inventory.materials.scrap,claim.save.inventory.materials.scrap);assert.deepEqual(loaded.career,claim.save.career);
 const again=executeClaimRewardsTransaction(loaded,offer.rewards,sword);assert.equal(again.success,false);assert.equal(again.save.wallet.gold,claim.save.wallet.gold);
 const repeat=executeFinishSwordTransaction(loaded,sim,design);assert.equal(repeat.success,false);assert.equal(repeat.save.wallet.gold,claim.save.wallet.gold);
});

test('training break grants no gold, loot, scrap, career, offer or economic claim',()=>{
 storage();const played=brokenForge(true);const before=structuredClone(played.save);
 const done=executeFinishSwordTransaction(played.save,played.sim,played.design);assert.equal(done.success,true,done.error);
 assert.equal(done.save.wallet.gold,before.wallet.gold);assert.equal(done.save.inventory.materials.scrap,before.inventory.materials.scrap);
 assert.deepEqual(done.save.career,before.career);assert.deepEqual(done.save.gallery,before.gallery);assert.equal(offers(done.save).length,0);
 const reward=done.payload!.pendingRewards!;assert.equal(reward.gold,0);assert.equal(reward.items.length,0);
 assert.equal(executeClaimRewardsTransaction(done.save,reward,done.payload).success,false);
 assert.equal(loadSave().wallet.gold,before.wallet.gold);
});

test('failed completion write leaves checkpoint and resources intact, exact retry persists one offer',()=>{
 const ctx=storage();const played=brokenForge();const before=structuredClone(played.save);
 ctx.fail(true);const failed=executeFinishSwordTransaction(played.save,played.sim,played.design);
 assert.equal(failed.success,false);assert.deepEqual(failed.save,before);assert.deepEqual(loadSave(),before);assert.ok(failed.uncommittedSave);
 const failedRetry=retryPersistSave(failed.uncommittedSave!,before);assert.equal(failedRetry.success,false);assert.deepEqual(failedRetry.save,before);
 ctx.fail(false);const retry=retryPersistSave(failed.uncommittedSave!,before);assert.equal(retry.success,true,retry.error);
 assert.equal(retry.save.inventory.materials.scrap,before.inventory.materials.scrap+2);assert.equal(offers(retry.save).length,1);
 const retryAgain=retryPersistSave(failed.uncommittedSave!,before);assert.equal(retryAgain.success,true);assert.deepEqual(retryAgain.save,retry.save);
 assert.deepEqual(loadSave(),retry.save);
});

test('claim fails closed when scrap is insufficient or save write fails; retry credits exactly once',()=>{
 const ctx=storage();const {done,sword}=finishedBroken();const offer=offers(done.save)[0];assert.ok(offer);
 const spent=executeRecycleScrapTransaction(done.save);assert.equal(spent.success,true,spent.error);
 const rejected=executeClaimRewardsTransaction(spent.save,offer.rewards,sword);assert.equal(rejected.success,false);assert.deepEqual(rejected.save,spent.save);
 const restart=loadSave();assert.deepEqual(restart,spent.save);assert.equal(offers(restart).length,0);
 // A separate physical attempt produces the two pieces that may be sold.
 const second=finishedBroken(restart);const secondOffer=offers(second.done.save)[0];const twoScrap=second.done.save;assert.equal(twoScrap.inventory.materials.scrap,2);
 ctx.fail(true);const failed=executeClaimRewardsTransaction(twoScrap,secondOffer.rewards,second.sword);assert.equal(failed.success,false);assert.deepEqual(failed.save,twoScrap);assert.deepEqual(loadSave(),twoScrap);
 ctx.fail(false);const retry=executeClaimRewardsTransaction(loadSave(),secondOffer.rewards,second.sword);assert.equal(retry.success,true,retry.error);
 assert.equal(retry.save.wallet.gold,twoScrap.wallet.gold+secondOffer.rewards.gold);assert.equal(retry.save.inventory.materials.scrap,0);
 assert.equal(executeClaimRewardsTransaction(loadSave(),secondOffer.rewards,second.sword).success,false);assert.equal(loadSave().wallet.gold,retry.save.wallet.gold);
});

test('selling or recycling two scrap are alternative outcomes, never restored iron plus its gold',()=>{
 storage();const initial=structuredClone(defaultSaveData);initial.inventory.materials.iron_ingot=1;initial.inventory.materials.scrap=0;
 const first=finishedBroken(initial);const offer=offers(first.done.save)[0];assert.ok(offer);
 const sale=executeClaimRewardsTransaction(first.done.save,offer.rewards,first.sword);assert.equal(sale.success,true,sale.error);
 assert.equal(sale.save.wallet.gold,initial.wallet.gold+offer.rewards.gold);assert.equal(sale.save.inventory.materials.iron_ingot,0);assert.equal(sale.save.inventory.materials.scrap,0);
 assert.equal(executeRecycleScrapTransaction(sale.save).success,false);
 storage();let save=structuredClone(initial);const runs:string[]=[];
 for(let i=0;i<2;i++){
  const broken=finishedBroken(save);const pending=offers(broken.done.save).find(o=>o.swordId===broken.sword.id);assert.ok(pending);
  runs.push(pending.rewards.forgeRunId!);const recycled=executeRecycleScrapTransaction(broken.done.save);assert.equal(recycled.success,true,recycled.error);save=recycled.save;
  const cannotSell=executeClaimRewardsTransaction(save,pending.rewards,broken.sword);assert.equal(cannotSell.success,false);
  assert.equal(save.wallet.gold,initial.wallet.gold);assert.equal(save.inventory.materials.iron_ingot,1);assert.equal(save.inventory.materials.scrap,0);
 }
 assert.notEqual(runs[0],runs[1]);assert.equal(loadSave().wallet.gold,initial.wallet.gold);
});

test('old save and a physically completed legacy checkpoint recover without fabricating a claim',()=>{
 storage();const old=structuredClone(defaultSaveData);delete (old as any).brokenRewardOffers;
 brokenForge(false,old);const recovered=loadSave();delete (recovered as any).brokenRewardOffers;
 const snapshot=recovered.activeForgeAttempt!.snapshot!;const restored=restoreForgeSnapshot(snapshot)!;
 assert.equal(restored.broken,true);const done=executeFinishSwordTransaction(recovered,restored,recovered.activeForgeAttempt!.design);
 assert.equal(done.success,true,done.error);const offer=offers(loadSave()).find(o=>o.swordId===done.payload!.id);assert.ok(offer);
 const claim=executeClaimRewardsTransaction(loadSave(),offer.rewards);assert.equal(claim.success,true,claim.error);
 const noOffer=structuredClone(defaultSaveData);delete (noOffer as any).brokenRewardOffers;
 assert.equal(executeClaimRewardsTransaction(noOffer,offer.rewards,done.payload).success,false);
});

test('ordinary intact forge reward remains claimable and broken swords cannot enter fusion',async()=>{
 storage();const {playForgeAttempt}=await import('./forge-test-helpers.ts');const {fuseSwords}=await import('./fusion.ts');
 const original=structuredClone(defaultSaveData);const started=executeStartForgeTransaction(original,CANONICAL_PRESETS[0].design);assert.equal(started.success,true,started.error);
 const intact=playForgeAttempt(started.save);assert.equal(intact.sim.broken,false);
 const complete=executeFinishSwordTransaction(intact.save,intact.sim,intact.save.activeForgeAttempt!.design);assert.equal(complete.success,true,complete.error);
 const reward=complete.payload!.pendingRewards!;const claim=executeClaimRewardsTransaction(complete.save,reward,complete.payload);assert.equal(claim.success,true,claim.error);
 assert.equal(claim.save.wallet.gold,complete.save.wallet.gold+reward.gold);
 const broken=finishedBroken(claim.save).sword;const donors=[0,1,2,3].map(i=>({...broken,id:`donor_${i}`}));assert.throws(()=>fuseSwords(donors));
});


test('recycling retires the consumed offers atomically and cannot reroll old sale prices',()=>{
 const ctx=storage();const initial=structuredClone(defaultSaveData);initial.inventory.materials.iron_ingot=1;initial.inventory.materials.scrap=0;let current=initial;
 for(let i=0;i<3;i++){
  const broken=finishedBroken(current);const offer=offers(broken.done.save)[0];assert.ok(offer);
  ctx.fail(true);const failed=executeRecycleScrapTransaction(broken.done.save);assert.equal(failed.success,false);assert.deepEqual(loadSave(),broken.done.save);
  ctx.fail(false);const recycled=executeRecycleScrapTransaction(loadSave());assert.equal(recycled.success,true);assert.equal(offers(recycled.save).length,0,'consumed scrap must retire its offer');assert.ok(recycled.save.claimedForgeRewardIds.includes(offer.rewards.forgeRunId!));
  assert.equal(recycled.save.wallet.gold,initial.wallet.gold);assert.equal(recycled.save.inventory.materials.iron_ingot,1);assert.equal(recycled.save.inventory.materials.scrap,0);
  const resurrected={...recycled.save,activeForgeAttempt:broken.save.activeForgeAttempt};assert.equal(executeFinishSwordTransaction(resurrected,broken.sim,broken.design).success,false,'old physical checkpoint cannot mint scrap again');current=recycled.save;
 }
});

test('stale completion retry cannot overwrite a confirmed sale or restore its offer',()=>{
 const ctx=storage();const played=brokenForge();const before=structuredClone(played.save);ctx.fail(true);const failed=executeFinishSwordTransaction(before,played.sim,played.design);ctx.fail(false);
 const recovered=retryPersistSave(failed.uncommittedSave!,before);assert.equal(recovered.success,true);const offer=offers(recovered.save)[0];const sold=executeClaimRewardsTransaction(recovered.save,offer.rewards);assert.equal(sold.success,true);
 const replay=retryPersistSave(failed.uncommittedSave!,before);assert.equal(replay.success,false);assert.deepEqual(loadSave(),sold.save);
});
