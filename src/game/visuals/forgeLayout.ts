import { DEFAULT_DESIGN, PROFILES } from "../catalog.ts";
import type { ForgePhase, SwordDesign } from "../types.ts";
/** Responsive presentation only. Fit long profiles without changing physical blade length. */
export function getForgeLayout(phase: ForgePhase, portrait: boolean, design: SwordDesign = DEFAULT_DESIGN) {
  const profileScale = (.62 + design.length * .38) * (PROFILES[design.profile] || PROFILES.long).length;
  const fit = Math.max(1, profileScale);
  const anvil = portrait ? { x: 235, y: 140, size: 740 } : { x: 145, y: 92, size: 940 };
  const blade = phase === "heat" ? { x: 200, y: 340, length: 300, angle: -.16 }
    : phase === "quench" ? { x: 900, y: 385, length: 300 / fit, angle: .24 }
    : portrait ? { x: 515, y: 430, length: 310 / fit, angle: -.26 }
    : { x: 525, y: 430, length: 520, angle: -.19 };
  return { anvil, blade, focusX: portrait ? phase === "heat" ? 270 : phase === "quench" ? 1050 : 665 : 640 };
}
