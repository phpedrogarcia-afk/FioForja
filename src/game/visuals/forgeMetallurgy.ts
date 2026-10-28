/**
 * FioForja — Forge Metallurgy, Planar Hammer Facets & Thermal Cooling
 *
 * Implements realistic physical metallurgical visualization:
 * - Longitudinal thermal differential (thinner tip cools faster than massive base)
 * - Artisanal hammer facet texturing at worked zones
 * - Crystalline branching stress fractures when cold steel is struck
 * - Authentic raw rolled billet stock texture with forged bevels
 *
 * Invariants:
 * - Pure visual rendering in Canvas 2D: zero effect on sim rules, forces, or economy.
 * - Visual approximation only; allocation cost must be measured on the target.
 */

export interface ZoneProgressMap {
  base: number;
  mid: number;
  tip: number;
}

/**
 * Unused visual approximation (not sim state or the active paint path): local heat at a normalized position along the workpiece length (0 = tang/base, 1 = tip).
 * Because the tip has a much larger surface-area-to-volume ratio, it radiates heat significantly faster.
 */
export function calculateZoneThermalHeat(baseHeat: number, lengthRatio: number): number {
  const clampedHeat = Math.max(0, Math.min(1, baseHeat));
  const clampedRatio = Math.max(0, Math.min(1, lengthRatio));

  if (clampedHeat <= 0.05) return clampedHeat;

  // Longitudinal cooling gradient:
  // Base (clamped in tongs / thickest section) retains ~104% of base heat.
  // Tip (thin chisel / spearhead point) drops by up to ~22% as heat cools.
  const coolingRate = 0.82 + (1 - clampedRatio) * 0.22;
  const localHeat = clampedHeat * coolingRate;

  return Math.max(0, Math.min(1, localHeat));
}

/**
 * Renders authentic artisanal planar hammer facets on the blade at zones where the hammer struck.
 */
export function drawMetallurgicalFacets(
  ctx: CanvasRenderingContext2D,
  bladeLen: number,
  W: number,
  zoneProgress: ZoneProgressMap,
  targetZone: "base" | "mid" | "tip" = "mid",
  heat = 0,
) {
  const isHot = heat > 0.3;
  const zones: Array<{ id: "base" | "mid" | "tip"; startX: number; endX: number; count: number }> = [
    { id: "base", startX: bladeLen * 0.08, endX: bladeLen * 0.36, count: zoneProgress.base },
    { id: "mid", startX: bladeLen * 0.36, endX: bladeLen * 0.68, count: zoneProgress.mid },
    { id: "tip", startX: bladeLen * 0.68, endX: bladeLen * 0.94, count: zoneProgress.tip },
  ];

  ctx.save();

  for (const z of zones) {
    if (z.count <= 0) continue;
    const isTarget = z.id === targetZone;
    const facetSpan = (z.endX - z.startX) / Math.max(3, Math.min(8, z.count + 2));

    for (let x = z.startX; x < z.endX - 4; x += facetSpan) {
      const topFacetH = W * 0.38;
      const bottomFacetH = W * 0.38;

      // Subtle planar highlight on upper bevel facet
      ctx.fillStyle = isHot
        ? isTarget
          ? "rgba(255, 230, 160, 0.16)"
          : "rgba(255, 180, 80, 0.09)"
        : isTarget
          ? "rgba(255, 255, 255, 0.14)"
          : "rgba(255, 255, 255, 0.06)";

      ctx.beginPath();
      ctx.moveTo(x, -topFacetH);
      ctx.lineTo(x + facetSpan * 0.75, -topFacetH * 0.9);
      ctx.lineTo(x + facetSpan * 0.6, -topFacetH * 0.2);
      ctx.lineTo(x - 2, -topFacetH * 0.3);
      ctx.closePath();
      ctx.fill();

      // Subtle shadow plane on lower facet
      ctx.fillStyle = isHot
        ? "rgba(40, 12, 6, 0.18)"
        : "rgba(10, 8, 6, 0.16)";

      ctx.beginPath();
      ctx.moveTo(x + 2, bottomFacetH * 0.25);
      ctx.lineTo(x + facetSpan * 0.8, bottomFacetH * 0.3);
      ctx.lineTo(x + facetSpan * 0.65, bottomFacetH * 0.95);
      ctx.lineTo(x, bottomFacetH * 0.9);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Renders jagged, branching crystalline stress fractures when steel is struck while too cold.
 */
export function drawColdStressFractures(
  ctx: CanvasRenderingContext2D,
  bladeLen: number,
  W: number,
  cracks: number,
  heat = 0,
) {
  if (cracks <= 0) return;

  ctx.save();
  const isHot = heat > 0.3;
  ctx.strokeStyle = isHot ? "rgba(255, 70, 20, 0.95)" : "rgba(12, 6, 4, 0.95)";
  ctx.lineWidth = 1.6;
  ctx.shadowColor = isHot ? "rgba(255, 90, 10, 0.85)" : "rgba(0, 0, 0, 0.6)";
  ctx.shadowBlur = isHot ? 5 : 2;

  const crackPositions = [0.38, 0.62, 0.25, 0.78, 0.50];

  for (let c = 0; c < Math.min(cracks, crackPositions.length); c++) {
    const rootX = bladeLen * crackPositions[c]!;
    const sign = c % 2 === 0 ? 1 : -1;

    // Main jagged trunk
    ctx.beginPath();
    ctx.moveTo(rootX, sign * W * 0.48);
    ctx.lineTo(rootX + 4 * sign, sign * W * 0.22);
    ctx.lineTo(rootX - 3 * sign, sign * W * 0.05);
    ctx.lineTo(rootX + 5 * sign, -sign * W * 0.15);
    ctx.lineTo(rootX + 2 * sign, -sign * W * 0.42);
    ctx.stroke();

    // Branching capillary micro-fissure
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(rootX + 4 * sign, sign * W * 0.22);
    ctx.lineTo(rootX + 11 * sign, sign * W * 0.12);
    ctx.lineTo(rootX + 15 * sign, sign * W * 0.02);
    ctx.stroke();

    // Second micro-branch
    ctx.beginPath();
    ctx.moveTo(rootX - 3 * sign, sign * W * 0.05);
    ctx.lineTo(rootX - 9 * sign, -sign * W * 0.08);
    ctx.stroke();

    ctx.lineWidth = 1.6;
  }

  ctx.restore();
}

/**
 * Renders authentic rolled billet bar stock texture with mill scale before forging.
 */
export function drawRawBilletTexture(
  ctx: CanvasRenderingContext2D,
  bladeLen: number,
  W: number,
  heat = 0,
) {
  ctx.save();
  const isHot = heat > 0.25;

  // Rolled mill scale longitudinal striations on the raw bar
  const lg = ctx.createLinearGradient(0, -W * 0.5, 0, W * 0.5);
  if (isHot) {
    lg.addColorStop(0, "rgba(45, 18, 10, 0.35)");
    lg.addColorStop(0.25, "rgba(255, 160, 40, 0.15)");
    lg.addColorStop(0.5, "rgba(255, 230, 140, 0.22)");
    lg.addColorStop(0.75, "rgba(255, 160, 40, 0.15)");
    lg.addColorStop(1, "rgba(45, 18, 10, 0.35)");
  } else {
    lg.addColorStop(0, "rgba(20, 16, 12, 0.45)");
    lg.addColorStop(0.2, "rgba(90, 85, 78, 0.2)");
    lg.addColorStop(0.5, "rgba(130, 125, 115, 0.25)");
    lg.addColorStop(0.8, "rgba(90, 85, 78, 0.2)");
    lg.addColorStop(1, "rgba(20, 16, 12, 0.45)");
  }

  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.rect(4, -W * 0.48, bladeLen - 8, W * 0.96);
  ctx.fill();

  ctx.restore();
}
