/**
 * FioForja — Forge Visual Effects, Contact Specular Flash & Quench Fluid Dynamics
 *
 * Implements:
 * - Visceral contact specular flashes & expanding shockwave rings on hammer strikes
 * - Volumetric billowing vapor clouds for hot quench steam
 * - Fluidic waterline meniscus with turbulent ripples during sword immersion
 *
 * Invariants:
 * - Pure visual rendering in Canvas 2D: zero effect on sim state or economics.
 * - Bounded particles; Canvas gradients and color strings allocate.
 */

export interface SteamParticleData {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  alpha: number;
}

/**
 * Draws specular contact flash and kinetic shockwave ring at the hammer contact point.
 */
export function drawContactFlash(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  progress: number, // 0 (start of impact) to 1 (end of flash, ~120ms)
  isPerfect = false,
) {
  if (progress < 0 || progress >= 1) return;

  const fade = 1 - progress;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  if (isPerfect) {
    // 1. Incandescent white-cyan core flash
    const coreR = Math.max(2, 24 * (1 - progress * 0.7));
    const g = ctx.createRadialGradient(x, y, 0, x, y, coreR);
    g.addColorStop(0, `rgba(255, 255, 255, ${fade * 0.95})`);
    g.addColorStop(0.35, `rgba(180, 245, 255, ${fade * 0.85})`);
    g.addColorStop(0.7, `rgba(0, 210, 255, ${fade * 0.45})`);
    g.addColorStop(1, "rgba(0, 180, 255, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, coreR, 0, Math.PI * 2);
    ctx.fill();

    // 2. Expanding golden-cyan shockwave ring
    const ringR = 8 + progress * 58;
    ctx.strokeStyle = `rgba(255, 220, 100, ${fade * 0.85})`;
    ctx.lineWidth = Math.max(0.5, 2.5 * fade);
    ctx.beginPath();
    ctx.arc(x, y, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle outer cyan fringe ring
    ctx.strokeStyle = `rgba(0, 242, 254, ${fade * 0.55})`;
    ctx.lineWidth = Math.max(0.5, 1.2 * fade);
    ctx.beginPath();
    ctx.arc(x, y, ringR * 1.15, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Warm fiery spark flash for standard good strike
    const coreR = Math.max(2, 16 * (1 - progress * 0.8));
    const g = ctx.createRadialGradient(x, y, 0, x, y, coreR);
    g.addColorStop(0, `rgba(255, 245, 200, ${fade * 0.85})`);
    g.addColorStop(0.4, `rgba(255, 160, 40, ${fade * 0.6})`);
    g.addColorStop(1, "rgba(220, 70, 10, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, coreR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws soft volumetric billowing steam clouds rising from the quench bath.
 */
export function drawVolumetricSteam(
  ctx: CanvasRenderingContext2D,
  steams: SteamParticleData[],
) {
  for (const st of steams) {
    const a = Math.max(0, (st.life / st.max) * st.alpha);
    if (a <= 0.01) continue;

    ctx.save();
    // Volumetric soft vapor puff
    const g = ctx.createRadialGradient(st.x, st.y, 0, st.x, st.y, st.size);
    g.addColorStop(0, `rgba(242, 246, 255, ${a * 0.75})`);
    g.addColorStop(0.45, `rgba(215, 228, 245, ${a * 0.42})`);
    g.addColorStop(0.8, `rgba(190, 210, 235, ${a * 0.15})`);
    g.addColorStop(1, "rgba(180, 200, 225, 0)");

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Draws fluidic waterline meniscus with dynamic ripples at the surface of the quench trough.
 */
export function drawQuenchWaterSurface(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  time: number,
  quenching = false,
  reducedMotion = false,
) {
  ctx.save();
  const waveAmp = reducedMotion ? 0 : quenching ? 3.2 : 1.0;
  const waveFreq = quenching ? 14 : 4;

  ctx.beginPath();
  ctx.moveTo(x, y);
  const segments = 24;
  const step = width / segments;

  for (let i = 0; i <= segments; i++) {
    const px = x + i * step;
    const wave = Math.sin(time * waveFreq + i * 0.6) * waveAmp;
    ctx.lineTo(px, y + wave);
  }

  // Specular reflection meniscus line
  ctx.strokeStyle = quenching
    ? "rgba(180, 225, 255, 0.75)"
    : "rgba(140, 190, 235, 0.45)";
  ctx.lineWidth = quenching ? 2.0 : 1.2;
  ctx.stroke();

  ctx.restore();
}
