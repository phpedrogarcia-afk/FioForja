import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_DESIGN, calculateSwordAttributes } from "./catalog.ts";
import { fuseSwords, getFusionOdds, getSwordFusionCost, swordFusionSelectionIssue } from "./fusion.ts";
import { playForgeAttempt } from "./forge-test-helpers.ts";
import { defaultSaveData, loadSave, migrateSave, writeSave } from "./save.ts";
import { executeCancelForgeTransaction, executeFinishSwordTransaction, executeStartForgeTransaction, executeSwordFusionTransaction } from "./transactions.ts";
import type { FinishedSword, InventoryComponent, RarityGrade, SaveData } from "./types.ts";

const design = { ...DEFAULT_DESIGN, name: "Espada de Teste", family: "royal" as const, profile: "long" as const, steel: "steel" as const };
const piece: InventoryComponent = { id: "legacy-piece", name: "Guarda antiga", category: "guard", componentKey: "guard_cross", rarity: "Rara", icon: "🛡", description: "Salva antes da FUND-01", acquiredAt: 1 };

function donors(): FinishedSword[] {
  return [72, 80, 87, 95].map((quality, i) => {
    const stats = calculateSwordAttributes(design, quality, 0.02, 85, 85, 85);
    return { id: `donor-${i}`, design, quality, grade: "Mestre", heatScore: 85, forgeScore: 85, quenchScore: 85, warp: 0.02, createdAt: i + 1, rarity: "Rara", ...stats };
  });
}

function setup() {
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const values = new Map<string, string>();
  let rejectPrimary = false;
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (rejectPrimary && key === "a-forja-save") throw new Error("primary storage failed");
      values.set(key, value);
    },
    removeItem: (key: string) => values.delete(key),
  };
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: storage } });
  let save: SaveData = structuredClone(defaultSaveData);
  save.gallery = donors();
  save.wallet = { gold: 5000, rubies: 200, diamonds: 20 };
  save.inventory = { ...save.inventory, components: [piece], materials: { ...save.inventory.materials, steel_ingot: 10, catalyst_astral: 2 } };
  assert.equal(writeSave(save).ok, true);
  // Freeze normal migration of old fixture swords before comparing snapshots.
  save = loadSave();
  assert.equal(writeSave(save).ok, true);
  return { save, failPrimary() { rejectPrimary = true; }, restore() { if (oldWindow) Object.defineProperty(globalThis, "window", oldWindow); else Reflect.deleteProperty(globalThis, "window"); } };
}

test("four eligible swords are spent once and legacy inventory survives fusion and reload", () => {
  const h = setup(); try {
    const outcome = fuseSwords(h.save.gallery, { seed: 5, useCatalyst: true });
    const result = executeSwordFusionTransaction(h.save, outcome);
    assert.equal(result.success, true, result.error);
    assert.equal(result.save.gallery.length, 0);
    assert.deepEqual(result.save.inventory.components, [piece]);
    assert.equal(result.save.inventory.materials.catalyst_astral, 1);
    assert.deepEqual(result.save.wallet, { ...h.save.wallet, gold: h.save.wallet.gold - getSwordFusionCost("Rara").gold, rubies: h.save.wallet.rubies - getSwordFusionCost("Rara").rubies });
    const reloaded = loadSave();
    assert.deepEqual(reloaded.inventory.fusionCores[0], JSON.parse(JSON.stringify(outcome.resultCore)));
    assert.deepEqual(reloaded.inventory.components, [piece]);
    const replay = executeSwordFusionTransaction(reloaded, outcome);
    assert.equal(replay.success, false);
    assert.deepEqual(loadSave(), reloaded);
  } finally { h.restore(); }
});

test("stale confirmation rejects changed donors and changed resources without consuming anything", () => {
  const mutations: Array<(s: SaveData) => void> = [
    s => { s.gallery[0].rarity = "Épica"; },
    s => { s.gallery[0].favorite = true; },
    s => { s.gallery[0].broken = true; },
    s => { s.gallery[0].isTraining = true; },
    s => { s.gallery[0].commissionDelivered = "commission-1"; },
    s => { s.gallery.pop(); },
    s => { s.wallet.gold = 0; },
    s => { s.wallet.rubies = 0; },
    s => { s.inventory.materials.catalyst_astral = 0; },
  ];
  for (const mutate of mutations) {
    const h = setup(); try {
      const outcome = fuseSwords(h.save.gallery, { seed: 3, useCatalyst: true });
      const live = structuredClone(h.save); mutate(live); assert.equal(writeSave(live).ok, true);
      const result = executeSwordFusionTransaction(live, outcome);
      assert.equal(result.success, false);
      assert.deepEqual(result.save, live);
      assert.deepEqual(loadSave(), live);
    } finally { h.restore(); }
  }
});

test("duplicate IDs are rejected by both selection and transaction", () => {
  const h = setup(); try {
    const repeated = [h.save.gallery[0], h.save.gallery[1], h.save.gallery[2], h.save.gallery[0]];
    assert.ok(swordFusionSelectionIssue(repeated));
    assert.throws(() => fuseSwords(repeated, { seed: 1 }));
    const outcome = fuseSwords(h.save.gallery, { seed: 1 });
    outcome.consumedSwordIds[3] = outcome.consumedSwordIds[0];
    assert.equal(executeSwordFusionTransaction(h.save, outcome).success, false);
    assert.deepEqual(loadSave(), h.save);
  } finally { h.restore(); }
});

test("failed primary persistence leaves donor swords, currency, catalyst and legacy components untouched", () => {
  const h = setup(); try {
    const outcome = fuseSwords(h.save.gallery, { seed: 7, useCatalyst: true });
    h.failPrimary();
    const result = executeSwordFusionTransaction(h.save, outcome);
    assert.equal(result.success, false);
    assert.deepEqual(result.save, h.save);
    assert.deepEqual(loadSave(), h.save);
  } finally { h.restore(); }
});

test("core survives cancellation, is consumed only by real completion and cannot be consumed twice", () => {
  const h = setup(); try {
    const outcome = fuseSwords(h.save.gallery, { seed: 11 });
    const fused = executeSwordFusionTransaction(h.save, outcome);
    assert.equal(fused.success, true, fused.error);
    const core = fused.save.inventory.fusionCores[0];
    const coreDesign = { ...design, family: core.family, profile: core.profile, steel: core.steel };
    const first = executeStartForgeTransaction(fused.save, coreDesign, { activeCoreId: core.id });
    assert.equal(first.success, true, first.error);
    assert.deepEqual(first.save.inventory.fusionCores, [core]);
    const cancelled = executeCancelForgeTransaction(first.save);
    assert.equal(cancelled.success, true, cancelled.error);
    assert.deepEqual(loadSave().inventory.fusionCores, JSON.parse(JSON.stringify([core])));
    const second = executeStartForgeTransaction(cancelled.save, coreDesign, { activeCoreId: core.id });
    assert.equal(second.success, true, second.error);
    const played = playForgeAttempt(second.save);
    const finished = executeFinishSwordTransaction(played.save, played.sim, played.save.activeForgeAttempt!.design);
    assert.equal(finished.success, true, finished.error);
    assert.equal(finished.save.inventory.fusionCores.length, 0);
    assert.equal(finished.payload?.fusionHistory?.coreId, core.id);
    assert.deepEqual(finished.payload?.fusionHistory?.parentIds, outcome.consumedSwordIds);
    assert.equal(executeFinishSwordTransaction(finished.save, played.sim, played.save.activeForgeAttempt!.design).success, false);
    assert.equal(executeStartForgeTransaction(finished.save, coreDesign, { activeCoreId: core.id }).success, false);
    assert.equal(loadSave().inventory.fusionCores.length, 0);
    assert.deepEqual(loadSave().inventory.components, [piece]);
  } finally { h.restore(); }
});

test("legacy save retains fused component and core identity", () => {
  const oldCore = { id: "legacy-core", name: "Núcleo legado", rarity: "Rara", family: "royal", profile: "long", steel: "steel", bonusQuality: 8, inheritedPerks: ["herança"], consumedSwordIds: ["a", "b", "c", "d"], createdAt: 1 };
  const migrated = migrateSave({ version: 4, gallery: donors(), wallet: { gold: 100, rubies: 5, diamonds: 0 }, inventory: { components: [piece], fusionCores: [oldCore], materials: { catalyst_crystal: 2 } } });
  assert.deepEqual(migrated.inventory.components, [piece]);
  assert.deepEqual(migrated.inventory.fusionCores, [oldCore]);
  assert.equal(migrated.inventory.materials.catalyst_astral, 2);
});

test("canonical odds sum to 100%, with and without catalyst, and cap at Relíquia", () => {
  const rarities: RarityGrade[] = ["Comum", "Incomum", "Rara", "Épica", "Lendária", "Relíquia"];
  for (const rarity of rarities) for (const useCatalyst of [false, true]) {
    const odds = getFusionOdds(rarity, "swords", useCatalyst);
    assert.equal(Math.round((odds.refined + odds.superior + odds.exceptional) * 100), 100);
    assert.ok(Object.values(odds).every(value => value >= 0 && value <= 1));
  }
  assert.deepEqual(getFusionOdds("Rara", "swords", false), { refined: 0.5, superior: 0.42, exceptional: 0.08 });
  assert.deepEqual(getFusionOdds("Rara", "swords", true), { refined: 0.35, superior: 0.52, exceptional: 0.13 });
  assert.deepEqual(getFusionOdds("Relíquia", "swords", true), { refined: 1, superior: 0, exceptional: 0 });
});
