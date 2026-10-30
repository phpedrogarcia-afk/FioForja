import { isFusionCoreValid } from './sim.ts';
import type { SaveData } from './types.ts';

/** An unfinished attempt must be resolved before preparing a different core. */
export function hasRecoverableForgeAttempt(save: SaveData): boolean {
  const attempt = save.activeForgeAttempt;
  return Boolean(attempt && (attempt.status === 'ACTIVE' || attempt.status === 'PREPARED' || !attempt.status));
}

/** Keep a missing/mismatched selection explicit: never silently start an ordinary forge. */
export function resolvePreparedCore(save: SaveData) {
  if (!save.preparedFusionCoreId) return { core: null, unavailable: false };
  const core = save.inventory.fusionCores.find(item => item.id === save.preparedFusionCoreId);
  const design = save.lastDesign;
  if (!core || !isFusionCoreValid(core) || core.family !== design.family || core.profile !== design.profile || core.steel !== design.steel) return { core: null, unavailable: true };
  return { core, unavailable: false };
}
