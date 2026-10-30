import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DESIGN } from './catalog.ts';
import { defaultSaveData, loadSave, migrateSave, writeSave } from './save.ts';
import { hasRecoverableForgeAttempt, resolvePreparedCore } from './preparedCore.ts';
import { executeCancelForgeTransaction, executeStartForgeTransaction } from './transactions.ts';

const core = { id: 'core_prepared_test', name: 'Núcleo Antigo', rarity: 'Épica' as const, family: 'royal' as const, profile: 'long' as const, steel: 'steel' as const, bonusQuality: 8, inheritedPerks: [], consumedSwordIds: ['a','b','c','d'], createdAt: 1 };
function setup() {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const values = new Map<string,string>(); let reject = false;
  const storage = { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string,v: string) => { if (reject) throw Error('storage failure'); values.set(k,v); }, removeItem: (k: string) => values.delete(k) };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: storage } });
  const save = structuredClone(defaultSaveData);
  save.lastDesign = { ...DEFAULT_DESIGN, family: core.family, profile: core.profile, steel: core.steel };
  save.inventory.fusionCores = [core]; save.preparedFusionCoreId = core.id;
  return { save, fail() { reject = true; }, restore() { if(old) Object.defineProperty(globalThis,'window',old); else Reflect.deleteProperty(globalThis,'window'); } };
}

test('prepared core survives save migration and reload; start/cancel retain identity without losing it', () => {
  const h = setup(); try {
    assert.equal(writeSave(h.save).ok, true);
    const loaded = loadSave(); assert.equal(resolvePreparedCore(loaded).core?.id, core.id);
    const start = executeStartForgeTransaction({ ...loaded, preparedFusionCoreId: null }, loaded.lastDesign, { activeCoreId: core.id });
    assert.equal(start.success, true); assert.equal(start.save.preparedFusionCoreId, null);
    assert.equal(start.save.activeForgeAttempt?.activeCoreId, core.id);
    assert.equal(loadSave().activeForgeAttempt?.activeCoreId, core.id);
    const cancel = executeCancelForgeTransaction(start.save);
    assert.equal(cancel.success, true); assert.equal(cancel.save.inventory.fusionCores[0].id, core.id);
  } finally { h.restore(); }
});

test('missing, invalid or mismatched prepared core is explicit and old saves remain valid', () => {
  const h = setup(); try {
    assert.equal(resolvePreparedCore(migrateSave({ ...h.save, preparedFusionCoreId: undefined })).unavailable, false);
    const oldSave = { ...h.save }; delete oldSave.preparedFusionCoreId;
    assert.equal(Object.prototype.hasOwnProperty.call(migrateSave(oldSave), 'preparedFusionCoreId'), false);
    assert.equal(migrateSave({ ...oldSave, preparedFusionCoreId: 42 }).preparedFusionCoreId, null);
    assert.equal(resolvePreparedCore({ ...h.save, inventory: { ...h.save.inventory, fusionCores: [] } }).unavailable, true);
    assert.equal(resolvePreparedCore({ ...h.save, lastDesign: { ...h.save.lastDesign, steel: 'iron' } }).unavailable, true);
    assert.equal(resolvePreparedCore({ ...h.save, inventory: { ...h.save.inventory, fusionCores: [{ ...core, consumedSwordIds: ['a', 'a', 'c', 'd'] }] } }).unavailable, true);
  } finally { h.restore(); }
});

test('a failed start never clears the prepared core from persisted save', () => {
  const h = setup(); try {
    assert.equal(writeSave(h.save).ok, true); const loaded = loadSave(); h.fail();
    const start = executeStartForgeTransaction({ ...loaded, preparedFusionCoreId: null }, loaded.lastDesign, { activeCoreId: core.id });
    assert.equal(start.success, false); assert.equal(loadSave().preparedFusionCoreId, core.id);
    assert.equal(resolvePreparedCore(loadSave()).core?.id, core.id);
  } finally { h.restore(); }
});

test('an existing active attempt and prepared core survive cancellation without losing the pending selection', () => {
  const h = setup(); try {
    const original = structuredClone(defaultSaveData);
    const attempt = executeStartForgeTransaction(original, original.lastDesign);
    assert.equal(attempt.success, true);
    const combined = { ...attempt.save, lastDesign: h.save.lastDesign, preparedFusionCoreId: core.id,
      inventory: { ...attempt.save.inventory, fusionCores: [core] } };
    assert.equal(writeSave(combined).ok, true);
    const loaded = loadSave();
    assert.equal(hasRecoverableForgeAttempt(loaded), true);
    assert.equal(resolvePreparedCore(loaded).core?.id, core.id);
    const cancelled = executeCancelForgeTransaction(loaded);
    assert.equal(cancelled.success, true);
    assert.equal(hasRecoverableForgeAttempt(cancelled.save), false);
    assert.equal(resolvePreparedCore(loadSave()).core?.id, core.id);
    const resumedCore = executeStartForgeTransaction({ ...cancelled.save, preparedFusionCoreId: null }, cancelled.save.lastDesign, { activeCoreId: core.id });
    assert.equal(resumedCore.success, true);
    assert.equal(resumedCore.save.activeForgeAttempt?.activeCoreId, core.id);
  } finally { h.restore(); }
});
