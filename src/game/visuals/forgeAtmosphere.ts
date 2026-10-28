/**
 * FioForja — Forge Atmosphere, Anvil Depth & Thermal Lighting
 *
 * Implements physical contact shadows, incandescent thermal casting,
 * dynamic hearth firelight, and ambient convective ember motes.
 *
 * Invariants:
 * - Pure visual rendering in Canvas 2D: zero effect on sim rules, economy, or save state.
 * - Uses a bounded mote buffer; Canvas gradients and color strings still allocate.
 * - Respects reducedMotion: suppresses flickering, turbulent shimmers, and micro-shakes.
 */

export interface EmberMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  hue: number;
}

export class ForgeAtmosphere {
  private motes: EmberMote[] = [];
  private maxMotes = 24;

  constructor() {
    this.initMotes();
  }

  private initMotes() {
    for (let i = 0; i < this.maxMotes; i++) {
      this.motes.push({
        x: 80 + Math.random() * 220,
        y: 200 + Math.random() * 300,
        vx: 15 + Math.random() * 25,
        vy: -35 - Math.random() * 45,
        size: 1.2 + Math.random() * 1.8,
        alpha: 0.2 + Math.random() * 0.6,
        life: Math.random() * 3.0,
        maxLife: 2.0 + Math.random() * 2.5,
        hue: 25 + Math.random() * 20, // warm amber to orange
      });
    }
  }

  public update(dt: number, reducedMotion: boolean) {
    if (reducedMotion) return;
    for (const m of this.motes) {
      m.life += dt;
      if (m.life >= m.maxLife) {
        // Respawn near hearth
        m.life = 0;
        m.maxLife = 2.0 + Math.random() * 2.5;
        m.x = 90 + Math.random() * 180;
        m.y = 360 + Math.random() * 120;
        m.vx = 10 + Math.random() * 20;
        m.vy = -30 - Math.random() * 40;
        m.alpha = 0.2 + Math.random() * 0.55;
      } else {
        m.x += m.vx * dt + Math.sin(m.life * 3.5) * 8 * dt;
        m.y += m.vy * dt;
      }
    }
  }

  /**
   * Draws realistic double-layered contact shadow beneath the blade on the anvil.
   */
  public drawBladeContactShadow(
    ctx: CanvasRenderingContext2D,
    bladeX: number,
    bladeY: number,
    bladeLength: number,
    bladeAngle: number,
  ) {
    ctx.save();
    ctx.translate(bladeX, bladeY + 6);
    ctx.rotate(bladeAngle);

    // 1. Soft ambient occlusion penumbra
    ctx.fillStyle = "rgba(10, 6, 3, 0.42)";
    ctx.beginPath();
    ctx.ellipse(bladeLength * 0.48, 4, bladeLength * 0.50, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Crisp, deep occluded contact crease where the steel touches the anvil
    ctx.fillStyle = "rgba(4, 2, 1, 0.72)";
    ctx.beginPath();
    ctx.ellipse(bladeLength * 0.46, 2, bladeLength * 0.46, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Draws incandescent thermal cast onto the anvil face under the red-hot steel.
   */
  public drawAnvilThermalCast(
    ctx: CanvasRenderingContext2D,
    bladeX: number,
    bladeY: number,
    bladeLength: number,
    bladeAngle: number,
    heat: number,
    time: number,
    reducedMotion: boolean,
  ) {
    if (heat <= 0.15) return;

    ctx.save();
    ctx.translate(bladeX, bladeY + 2);
    ctx.rotate(bladeAngle);
    ctx.globalCompositeOperation = "lighter";

    const shimmer = reducedMotion ? 1 : 0.94 + Math.sin(time * 8.5) * 0.06;
    const radiantIntensity = heat * heat * shimmer;

    // Linear heat bloom cast along the entire contact face of the anvil
    const lg = ctx.createLinearGradient(0, -35, 0, 35);
    lg.addColorStop(0, "rgba(255, 60, 0, 0)");
    lg.addColorStop(0.35, `rgba(255, 110, 20, ${radiantIntensity * 0.42})`);
    lg.addColorStop(0.5, `rgba(255, 180, 50, ${radiantIntensity * 0.65})`);
    lg.addColorStop(0.65, `rgba(255, 110, 20, ${radiantIntensity * 0.42})`);
    lg.addColorStop(1, "rgba(255, 60, 0, 0)");

    ctx.fillStyle = lg;
    ctx.fillRect(8, -35, bladeLength * 0.94, 70);

    // Warm radial core under the thickest section
    const rg = ctx.createRadialGradient(bladeLength * 0.4, 0, 10, bladeLength * 0.4, 0, bladeLength * 0.45);
    rg.addColorStop(0, `rgba(255, 160, 40, ${radiantIntensity * 0.48})`);
    rg.addColorStop(0.5, `rgba(220, 70, 10, ${radiantIntensity * 0.22})`);
    rg.addColorStop(1, "rgba(255, 40, 0, 0)");

    ctx.fillStyle = rg;
    ctx.fillRect(0, -45, bladeLength, 90);

    ctx.restore();
  }

  /**
   * Draws realistic grounding shadow beneath the heavy anvil on the stone workshop floor.
   */
  public drawAnvilFloorShadow(
    ctx: CanvasRenderingContext2D,
    anvilX: number,
    anvilY: number,
    anvilSize: number,
  ) {
    ctx.save();
    // Base contact shadow: wide soft ellipse anchored under anvil block
    const cx = anvilX + anvilSize * 0.48;
    const cy = anvilY + anvilSize * 0.88;
    const rx = anvilSize * 0.44;
    const ry = anvilSize * 0.12;

    const g = ctx.createRadialGradient(cx, cy, rx * 0.2, cx, cy, rx);
    g.addColorStop(0, "rgba(5, 3, 2, 0.75)");
    g.addColorStop(0.5, "rgba(8, 5, 3, 0.45)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep occluded crevice under the direct iron/stump base
    ctx.fillStyle = "rgba(2, 1, 1, 0.85)";
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.65, ry * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Draws ambient convective ember motes drifting up from the hearth.
   */
  public drawAmbientEmbers(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const m of this.motes) {
      const progress = m.life / m.maxLife;
      const fade = Math.sin(progress * Math.PI); // fade in and out smoothly
      const alpha = m.alpha * fade;
      if (alpha <= 0.01) continue;

      ctx.fillStyle = `hsla(${m.hue}, 100%, 65%, ${alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
