import { PROFILES } from "../catalog.ts";
import type { SwordDesign } from "../types.ts";

/** Shared paint geometry only; never changes simulation zones or progression. */
export function getBladeGeometry(design: SwordDesign, lengthPx: number, shape: number, quality = 75, warp = 0, assembled = false) {
  const profile = PROFILES[design.profile] || PROFILES.long;
  const L = lengthPx * (0.62 + design.length * 0.38) * profile.length;
  const W = (20 + profile.width * 14) * (0.6 + shape * 0.4);
  const totalCurve = profile.curve * L * 0.25 * shape + (warp > 0.05 ? (warp - 0.05) * 65 : 0) * (quality < 50 ? 1.5 : 1);
  const isRawBillet = !assembled && shape < 0.22;
  const isPreform = !assembled && shape >= 0.22 && shape < 0.55;
  const bladeLen = L * (isRawBillet ? 0.38 : isPreform ? 0.38 + (shape - 0.22) * 0.95 : 0.45 + shape * 0.55);
  return { W, totalCurve, isRawBillet, isPreform, bladeLen };
}


type Geometry = ReturnType<typeof getBladeGeometry>;
type OutlineSink = Pick<Path2D, "moveTo" | "lineTo" | "quadraticCurveTo" | "bezierCurveTo" | "closePath">;
/** One contour for both the renderer and impact centerline. */
export function traceBladeOutline(bladeOutline: OutlineSink, design: SwordDesign, shape: number, geometry: Geometry) {
  const { W, totalCurve, isRawBillet, isPreform, bladeLen } = geometry;
  if (isRawBillet) {
    // 1. TARUGO BRUTO: Thick forged hot steel rectangular stock ingot (flat blunt end, rounded forged corners)
    const bW = W * 0.88;
    bladeOutline.moveTo(4, -bW * 0.5);
    bladeOutline.lineTo(bladeLen - 6, -bW * 0.5);
    bladeOutline.quadraticCurveTo(bladeLen, -bW * 0.5, bladeLen, -bW * 0.5 + 6);
    bladeOutline.lineTo(bladeLen, bW * 0.5 - 6);
    bladeOutline.quadraticCurveTo(bladeLen, bW * 0.5, bladeLen - 6, bW * 0.5);
    bladeOutline.lineTo(4, bW * 0.5);
    bladeOutline.closePath();
  } else if (isPreform) {
    // 2. PRÉ-FORMA: Elongating tapered bar with rough hammered wedge point
    const t = (shape - 0.22) / 0.33; // 0 to 1
    const baseW = W * (0.82 - t * 0.15);
    const tipTaperW = baseW * (0.85 - t * 0.5);
    const tipX = bladeLen;
    const tipY = totalCurve * 0.15 * t;

    bladeOutline.moveTo(6, -baseW * 0.5);
    bladeOutline.lineTo(bladeLen * (0.75 + t * 0.1), -tipTaperW * 0.5 + tipY * 0.7);
    bladeOutline.lineTo(tipX, tipY);
    bladeOutline.lineTo(bladeLen * (0.75 + t * 0.1), tipTaperW * 0.5 + tipY * 0.7);
    bladeOutline.lineTo(6, baseW * 0.5);
    bladeOutline.closePath();
  } else if (design.profile === "katana") {
    // 3. KATANA (Oriental): Authentic Nihonto geometry with sori curve, mune spine, sweeping ha, and kissaki chisel tip
    const edgeHalf = W * (0.34 + shape * 0.12);
    const tipX = bladeLen;
    const tipY = totalCurve * 0.42;
    // Habaki collar zone
    bladeOutline.moveTo(8, -edgeHalf * 0.65);
    // Mune (curved spine)
    bladeOutline.quadraticCurveTo(bladeLen * 0.45, -edgeHalf * 0.68 + totalCurve * 0.25, bladeLen * 0.88, -edgeHalf * 0.5 + totalCurve * 0.8);
    // Slanted kissaki chisel tip
    bladeOutline.lineTo(tipX, tipY);
    // Ha (sweeping cutting edge)
    bladeOutline.quadraticCurveTo(bladeLen * 0.86, edgeHalf * 0.68 + totalCurve * 0.78, bladeLen * 0.42, edgeHalf * 0.88 + totalCurve * 0.28);
    bladeOutline.lineTo(8, edgeHalf * 0.62);
    bladeOutline.closePath();
  } else if (design.profile === "elven_blade") {
    // 4. ELVEN LEAF (Élfica): Organic leaf-shaped blade with wasp waist at 26%, swelling at 62%, and slender needle point
    const edgeHalf = W * (0.35 + shape * 0.14);
    const tipX = bladeLen;
    const tipY = totalCurve * 0.12;
    bladeOutline.moveTo(8, -edgeHalf * 0.48);
    // Inward waist at 26% of length
    bladeOutline.bezierCurveTo(
      bladeLen * 0.26, -edgeHalf * 0.62 + totalCurve * 0.08,
      bladeLen * 0.62, -edgeHalf * 1.25 + totalCurve * 0.32,
      bladeLen * 0.88, -edgeHalf * 0.55 + totalCurve * 0.55,
    );
    bladeOutline.lineTo(tipX, tipY);
    bladeOutline.bezierCurveTo(
      bladeLen * 0.88, edgeHalf * 0.55 + totalCurve * 0.55,
      bladeLen * 0.62, edgeHalf * 1.25 + totalCurve * 0.32,
      bladeLen * 0.26, edgeHalf * 0.62 + totalCurve * 0.08,
    );
    bladeOutline.lineTo(8, edgeHalf * 0.48);
    bladeOutline.closePath();
  } else if (design.profile === "claymore") {
    // 5. CLAYMORE (Aço do Reino / Imperial): Broad heavy greatsword with parrying lugs at ricasso and massive cutting face
    const edgeHalf = W * (0.48 + shape * 0.16);
    const tipX = bladeLen;
    const tipY = totalCurve * 0.14;
    bladeOutline.moveTo(8, -edgeHalf * 0.65);
    // Ricasso section with parrying side lugs
    bladeOutline.lineTo(bladeLen * 0.14, -edgeHalf * 0.65);
    bladeOutline.lineTo(bladeLen * 0.16, -edgeHalf * 0.95);
    bladeOutline.lineTo(bladeLen * 0.18, -edgeHalf * 0.72);
    // Broad double-edged main body
    bladeOutline.lineTo(bladeLen * 0.86, -edgeHalf * 0.78 + totalCurve * 0.5);
    // Spear point
    bladeOutline.lineTo(tipX, tipY);
    bladeOutline.lineTo(bladeLen * 0.86, edgeHalf * 0.78 + totalCurve * 0.5);
    bladeOutline.lineTo(bladeLen * 0.18, edgeHalf * 0.72);
    bladeOutline.lineTo(bladeLen * 0.16, edgeHalf * 0.95);
    bladeOutline.lineTo(bladeLen * 0.14, edgeHalf * 0.65);
    bladeOutline.lineTo(8, edgeHalf * 0.65);
    bladeOutline.closePath();
  } else if (design.profile === "falchion") {
    // 6. FALCHION (Ferro / Imperial): Single-edged cleaver with straight spine, flared forward cutting belly and clip point
    const edgeHalf = W * (0.38 + shape * 0.16);
    const tipX = bladeLen;
    const tipY = totalCurve * 0.22;
    bladeOutline.moveTo(8, -edgeHalf * 0.45);
    // Straight sturdy spine with false edge / clip point
    bladeOutline.lineTo(bladeLen * 0.74, -edgeHalf * 0.55 + totalCurve * 0.4);
    bladeOutline.lineTo(tipX, tipY);
    // Flared weighted cutting belly
    bladeOutline.quadraticCurveTo(bladeLen * 0.82, edgeHalf * 1.35 + totalCurve * 0.65, bladeLen * 0.5, edgeHalf * 0.95 + totalCurve * 0.25);
    bladeOutline.lineTo(8, edgeHalf * 0.45);
    bladeOutline.closePath();
  } else if (design.profile === "saber") {
    // 7. SABER (Damasco / Imperial): Continuous sweeping cavalry saber with arched spine and curved belly
    const edgeHalf = W * (0.36 + shape * 0.14);
    const tipX = bladeLen;
    const tipY = totalCurve * 0.38;
    bladeOutline.moveTo(8, -edgeHalf * 0.45);
    // Continuous sweeping curved spine
    bladeOutline.quadraticCurveTo(bladeLen * 0.5, -edgeHalf * 0.65 + totalCurve * 0.28, bladeLen * 0.9, -edgeHalf * 0.35 + totalCurve * 0.75);
    bladeOutline.lineTo(tipX, tipY);
    // Swept cutting edge
    bladeOutline.quadraticCurveTo(bladeLen * 0.82, edgeHalf * 0.82 + totalCurve * 0.7, bladeLen * 0.4, edgeHalf * 0.85 + totalCurve * 0.22);
    bladeOutline.lineTo(8, edgeHalf * 0.45);
    bladeOutline.closePath();
  } else if (design.profile === "short") {
    // 8. SHORT / GLADIUS (Ferro do Ferreiro): Broad parallel cutting edges with sudden acute triangular spearhead
    const edgeHalf = W * (0.42 + shape * 0.14);
    const tipX = bladeLen;
    const tipY = totalCurve * 0.08;
    bladeOutline.moveTo(8, -edgeHalf * 0.75);
    // Parallel edges up to 76% of blade
    bladeOutline.lineTo(bladeLen * 0.76, -edgeHalf * 0.75 + totalCurve * 0.35);
    // Acute triangular spearhead
    bladeOutline.lineTo(tipX, tipY);
    bladeOutline.lineTo(bladeLen * 0.76, edgeHalf * 0.75 + totalCurve * 0.35);
    bladeOutline.lineTo(8, edgeHalf * 0.75);
    bladeOutline.closePath();
  } else if (design.profile === "relic_blade") {
    // 9. RELIC BLADE (Antiga / Relíquia): Archaic stepped blade with angular ricasso steps and broad diamond point
    const edgeHalf = W * (0.45 + shape * 0.16);
    const tipX = bladeLen;
    const tipY = totalCurve * 0.1;
    bladeOutline.moveTo(8, -edgeHalf * 0.75);
    bladeOutline.lineTo(bladeLen * 0.18, -edgeHalf * 0.75);
    bladeOutline.lineTo(bladeLen * 0.2, -edgeHalf * 0.98);
    bladeOutline.lineTo(bladeLen * 0.82, -edgeHalf * 0.98 + totalCurve * 0.4);
    bladeOutline.lineTo(bladeLen * 0.94, -edgeHalf * 0.45 + totalCurve * 0.7);
    bladeOutline.lineTo(tipX, tipY);
    bladeOutline.lineTo(bladeLen * 0.94, edgeHalf * 0.45 + totalCurve * 0.7);
    bladeOutline.lineTo(bladeLen * 0.82, edgeHalf * 0.98 + totalCurve * 0.4);
    bladeOutline.lineTo(bladeLen * 0.2, edgeHalf * 0.98);
    bladeOutline.lineTo(bladeLen * 0.18, edgeHalf * 0.75);
    bladeOutline.lineTo(8, edgeHalf * 0.75);
    bladeOutline.closePath();
  } else {
    // 10. LONG (Aço do Reino): Classic chivalric longsword with elegant distal taper to needle point
    const edgeHalf = W * (0.38 + shape * 0.14);
    const tipX = bladeLen;
    const tipY = totalCurve * 0.16;
    bladeOutline.moveTo(8, -edgeHalf * 0.65);
    bladeOutline.quadraticCurveTo(bladeLen * 0.4, -edgeHalf * 0.62 + totalCurve * 0.22, bladeLen * 0.85, -edgeHalf * 0.42 + totalCurve * 0.58);
    bladeOutline.lineTo(tipX, tipY);
    bladeOutline.quadraticCurveTo(bladeLen * 0.85, edgeHalf * 0.42 + totalCurve * 0.58, bladeLen * 0.4, edgeHalf * 0.62 + totalCurve * 0.22);
    bladeOutline.lineTo(8, edgeHalf * 0.65);
    bladeOutline.closePath();
  }

}

/** Intersect the actual monotonic contour segments at x; center between its two edges. */
export function getBladeCenterAtX(design: SwordDesign, shape: number, geometry: Geometry, x: number): number {
  const intersections: number[] = [];
  let px = 0, py = 0, startX = 0, startY = 0;
  const curve = (endX: number, endY: number, at: (t: number) => [number, number]) => {
    if (x >= Math.min(px, endX) && x <= Math.max(px, endX) && px !== endX) {
      let lo = 0, hi = 1;
      const increasing = endX > px;
      for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if ((at(mid)[0] < x) === increasing) lo = mid; else hi = mid; }
      intersections.push(at((lo + hi) / 2)[1]);
    }
    px = endX; py = endY;
  };
  const sink: OutlineSink = {
    moveTo(a,b) { px = startX = a; py = startY = b; },
    lineTo(a,b) { const sx=px,sy=py; curve(a,b,t=>[sx+(a-sx)*t,sy+(b-sy)*t]); },
    quadraticCurveTo(cx,cy,a,b) { const sx=px,sy=py; curve(a,b,t=>[(1-t)**2*sx+2*(1-t)*t*cx+t*t*a,(1-t)**2*sy+2*(1-t)*t*cy+t*t*b]); },
    bezierCurveTo(cx,cy,dx,dy,a,b) { const sx=px,sy=py; curve(a,b,t=>[(1-t)**3*sx+3*(1-t)**2*t*cx+3*(1-t)*t*t*dx+t**3*a,(1-t)**3*sy+3*(1-t)**2*t*cy+3*(1-t)*t*t*dy+t**3*b]); },
    closePath() { this.lineTo(startX,startY); },
  };
  traceBladeOutline(sink, design, shape, geometry);
  return intersections.length ? (Math.min(...intersections) + Math.max(...intersections)) / 2 : 0;
}
