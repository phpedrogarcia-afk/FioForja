import { getBladeGeometry } from "./visuals/workpieceGeometry.ts";
import { getForgeLayout } from "./visuals/forgeLayout.ts";
import { useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { drawSheetFrame, type GameImages } from "./assets";
import { createForgeSnapshot, restoreForgeSnapshot, stepSim, type SimEvent, type SimInput } from "./sim";
import { drawFinishedSword } from "./swordDraw";
import type { ForgeSnapshot, HudSnapshot, SimState, SwordDesign } from "./types";
import { playClang, playCoinJingle, playCrack, playHiss, playPull, playRuneHum, playShatter, playWhoosh } from "./audio";
import { calculateForgeMotion, getWorkpieceImpactPoint } from "./visuals/forgeMotion";
import { ForgeAtmosphere } from "./visuals/forgeAtmosphere";
import { drawContactFlash, drawVolumetricSteam, drawQuenchWaterSurface } from "./visuals/forgeEffects";

const VW = 1280;
const VH = 720;


interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color?: string;
}

interface SteamParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  alpha: number;
}

interface GoldPop {
  text: string;
  x: number;
  y: number;
  vy: number;
  life: number;
  max: number;
}

interface Props {
  snapshot: ForgeSnapshot;
  images: GameImages;
  shake: boolean;
  reducedMotion: boolean;
  onHud: (hud: HudSnapshot) => void;
  onFinished: (sim: SimState) => void;
  onCheckpoint: (snapshot: ForgeSnapshot) => string | null;
  inputRef: MutableRefObject<SimInput>;
}

export function ForgeCanvas({
  snapshot,
  images,
  shake,
  reducedMotion,
  onHud,
  onFinished,
  onCheckpoint,
  inputRef,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<SimState | null>(null);
  const revisionRef = useRef(snapshot.revision);
  const pendingRef = useRef<ForgeSnapshot | null>(null);
  const retryRef = useRef<() => void>(() => {});
  const [checkpointError, setCheckpointError] = useState<string | null>(null);
  const atmosphereRef = useRef<ForgeAtmosphere | null>(null);
  if (!atmosphereRef.current) atmosphereRef.current = new ForgeAtmosphere();

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (!simRef.current || simRef.current.forgeRunId !== snapshot.state.forgeRunId) {
      simRef.current = restoreForgeSnapshot(snapshot);
      revisionRef.current = snapshot.revision;
    }
    const sim = simRef.current;
    if (!sim) return;
    const design = snapshot.design;
    const atmosphere = atmosphereRef.current!;
    let checkpointAcc = 0;
    let waitingForHold = sim.charging || sim.quenching;
    const commit = (checkpoint: ForgeSnapshot): boolean => {
      const error = onCheckpoint(checkpoint);
      if (error) { pendingRef.current = checkpoint; setCheckpointError(error); return false; }
      revisionRef.current = checkpoint.revision;
      pendingRef.current = null;
      checkpointAcc = 0;
      setCheckpointError(null);
      return true;
    };
    retryRef.current = () => {
      if (pendingRef.current && commit(pendingRef.current)) {
        inputRef.current.charging = false;
        waitingForHold = sim.charging || sim.quenching;
      }
    };
    const pageCheckpoint = () => {
      if (!pendingRef.current && !sim.done) commit(createForgeSnapshot(sim, design, revisionRef.current + 1));
    };
    window.addEventListener("pagehide", pageCheckpoint);
    const sparks: Spark[] = [];
    const steams: SteamParticle[] = [];
    const goldPops: GoldPop[] = [];
    let trauma = 0;
    let hitstop = 0;
    let raf = 0;
    let last = performance.now();
    let hudAcc = 0;
    let finishedSent = false;
    let running = true;
    let recoveryElapsed = 1.0;
    let prevStrikeAnim = 0;
    let currentFocusX: number | null = null;
    let strikeVisualZone = sim.targetZone;
    let pendingImpact: {
      sparkData: {
        n: number;
        x: number;
        y: number;
        force: number;
        isPerfect: boolean;
      };
    } | null = null;
    let activeFlash: {
      x: number;
      y: number;
      isPerfect: boolean;
      time: number;
      duration: number;
    } | null = null;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = wrap.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const emitSparks = (n: number, x: number, y: number, force: number, isPerfect = false) => {
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
        const sp = 90 + Math.random() * 260 * force;
        const isScale = Math.random() < 0.32;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * (isScale ? sp * 0.55 : sp),
          vy: Math.sin(a) * (isScale ? sp * 0.55 : sp) - (isScale ? 25 : 50),
          life: isScale ? 0.38 + Math.random() * 0.35 : 0.28 + Math.random() * 0.42,
          max: 0.75,
          size: isScale ? 2.2 + Math.random() * 2.4 : 1.5 + Math.random() * (isPerfect ? 3.5 : 2.5),
          color: isScale ? "rgba(35, 20, 14, 0.92)" : isPerfect && Math.random() > 0.5 ? "#00f2fe" : undefined,
        });
        if (sparks.length > 200) sparks.shift();
      }
    };

    const emitSteam = (n: number, x: number, y: number) => {
      for (let i = 0; i < n; i++) {
        steams.push({
          x: x + (Math.random() - 0.5) * 60,
          y: y + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 35,
          vy: -60 - Math.random() * 80,
          life: 0.8 + Math.random() * 0.8,
          max: 1.6,
          size: 15 + Math.random() * 25,
          alpha: 0.35 + Math.random() * 0.25,
        });
        if (steams.length > 80) steams.shift();
      }
    };

    const loop = (ts: number) => {
      if (!running) return;
      let dt = Math.min((ts - last) / 1000, 0.1);
      last = ts;
      const time = ts / 1000;

      if (hitstop > 0 && !reducedMotion) {
        hitstop -= dt;
        dt = 0;
      }

      let ev: SimEvent = {};
      if (waitingForHold && inputRef.current.charging) waitingForHold = false;
      if (!pendingRef.current && !waitingForHold && !sim.done) {
        const previousPhase = sim.phase;
        const previousHammer = sim.activeHammer;
        const previousZone = sim.targetZone;
        ev = stepSim(sim, dt, inputRef.current, design, sim.elapsedTime + dt);
        checkpointAcc += dt;
        if (ev.kind || ev.finished || sim.phase !== previousPhase || sim.activeHammer !== previousHammer || sim.targetZone !== previousZone || checkpointAcc >= .75) {
          if (!commit(createForgeSnapshot(sim, design, revisionRef.current + 1))) ev = {};
        }
      }
      inputRef.current.action = false;
      inputRef.current.reheat = false;
      inputRef.current.switchZone = undefined;
      inputRef.current.switchHammer = undefined;

      // Canonical physical event feedback is never delayed or overwritten by animation.
      if (ev.sfx === "clang") playClang(ev.force ?? .6, ev.kind ?? "good", sim.targetZone);
      if (ev.sfx === "crack") playCrack();
      if (ev.sfx === "shatter") playShatter();
      if (ev.sfx === "rune") playRuneHum();
      if (ev.trauma && shake && !reducedMotion) trauma = Math.min(1, trauma + ev.trauma);
      // Audio dispatch
      if (ev.sfx === "whoosh") playWhoosh();
      if (ev.sfx === "hiss") {
        playHiss();
        const layout = getForgeLayout("quench", canvas.width < canvas.height, design);
        emitSteam(35, layout.blade.x, layout.blade.y);
      }
      if (ev.sfx === "pull") playPull();

      if (ev.kind) {
        strikeVisualZone = sim.targetZone;
        const force = ev.kind === "weak" ? 0.35 : ev.kind === "hard" ? 1 : 0.7;
        const portrait = canvas.width < canvas.height;
        const blade = getForgeLayout("forge", portrait, design).blade;
        const [impactX, impactY] = getWorkpieceImpactPoint(blade.x, blade.y, sim.targetZone, portrait, { bladeLength: blade.length, bladeAngle: blade.angle, bladeShape: sim.shape, bladeWarp: sim.warp, bladeQuality: sim.quality, design });
        pendingImpact = {
          sparkData: {
            n: ev.kind === "perfect" ? 48 : 26,
            x: impactX,
            y: impactY,
            force,
            isPerfect: ev.kind === "perfect",
          },
        };
        if (ev.goldReward) {
          playCoinJingle();
          goldPops.push({ text: ev.goldReward.text, x: impactX, y: impactY - 30, vy: -75, life: .95, max: .95 });
        }
      }

      // Preserve baseline physical dt/hitstop timing; delayed flash/sparks are decorative only.
      if (ev.hitstop && !reducedMotion) hitstop = Math.max(hitstop, ev.hitstop);

      // Synchronize strike impact feedback to the visual contact point (p >= 0.38)
      const strikeProgress = sim.strikeAnim > 0 ? 1 - sim.strikeAnim / 0.38 : 1;
      if (pendingImpact && (sim.done || strikeProgress >= 0.38 || sim.strikeAnim <= 0.04)) {
        activeFlash = {
          x: pendingImpact.sparkData.x,
          y: pendingImpact.sparkData.y,
          isPerfect: pendingImpact.sparkData.isPerfect,
          time: 0,
          duration: pendingImpact.sparkData.isPerfect ? 0.16 : 0.11,
        };
        emitSparks(
          pendingImpact.sparkData.n,
          pendingImpact.sparkData.x,
          pendingImpact.sparkData.y,
          pendingImpact.sparkData.force,
          pendingImpact.sparkData.isPerfect,
        );
        pendingImpact = null;
      }

      if (sim.done && !pendingRef.current && !finishedSent) {
        finishedSent = true;
        onFinished(sim);
      }
      if (prevStrikeAnim > 0 && sim.strikeAnim <= 0) {
        recoveryElapsed = 0.0;
      }
      prevStrikeAnim = sim.strikeAnim;
      if (recoveryElapsed < 1.0) {
        recoveryElapsed = Math.min(1.0, recoveryElapsed + dt / 0.28);
      }

      // Update active contact flash
      if (activeFlash) {
        activeFlash.time += dt;
        if (activeFlash.time >= activeFlash.duration) activeFlash = null;
      }

      // Update particles
      trauma = Math.max(0, trauma - dt * 1.7);
      for (const p of sparks) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 380 * dt;
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        if (sparks[i]!.life <= 0) sparks.splice(i, 1);
      }

      for (const st of steams) {
        st.life -= dt;
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        st.size += dt * 18;
      }
      for (let i = steams.length - 1; i >= 0; i--) {
        if (steams[i]!.life <= 0) steams.splice(i, 1);
      }

      for (const gp of goldPops) {
        gp.life -= dt;
        gp.y += gp.vy * dt;
      }
      for (let i = goldPops.length - 1; i >= 0; i--) {
        if (goldPops[i]!.life <= 0) goldPops.splice(i, 1);
      }

      // Continuous steam during quench
      if (sim.phase === "quench" && sim.quenching && Math.random() < 0.4) {
        const layout = getForgeLayout("quench", canvas.width < canvas.height, design);
        emitSteam(4, layout.blade.x, layout.blade.y);
      }

      // HUD snapshot emission
      hudAcc += dt;
      if (hudAcc > 0.05) {
        hudAcc = 0;
        onHud({
          phase: sim.phase,
          heat: sim.heat,
          shape: sim.shape,
          quality: sim.quality,
          force: sim.force,
          charging: sim.charging,
          sweetCenter: sim.sweetCenter,
          sweetWidth: sim.sweetWidth,
          strikes: sim.strikes,
          maxStrikes: sim.maxStrikes,
          quenchFill: sim.quenchFill,
          message: sim.lastMessage,
          warp: sim.warp,
          integrity: sim.integrity,
          structuralState: sim.structuralState,
          cracks: sim.cracks,
          broken: sim.broken,
          targetZone: sim.targetZone,
          zoneProgress: sim.zoneProgress,
          activeHammer: sim.activeHammer,
          physicalProfile: sim.physicalProfile,
          quenchSteam: sim.quenchSteam,
        });
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.width / dpr;
      const cssH = canvas.height / dpr;
      const scale = Math.max(cssW / VW, cssH / VH);
      const portrait = cssW / cssH < 1;
      const targetFocusX = getForgeLayout(sim.phase, portrait, design).focusX;
      if (currentFocusX === null) currentFocusX = targetFocusX;
      if (Math.abs(currentFocusX - targetFocusX) > 0.5) {
        const factor = reducedMotion ? 1 : 1 - Math.exp(-dt * 9.5);
        currentFocusX += (targetFocusX - currentFocusX) * factor;
      } else {
        currentFocusX = targetFocusX;
      }
      const ox = cssW / 2 - currentFocusX * scale;
      const oy = (cssH - VH * scale) / 2;
      const shakeAmt = trauma * trauma;
      const sx = shake && !reducedMotion ? Math.sin(time * 47) * 16 * shakeAmt : 0;
      const sy = shake && !reducedMotion ? Math.sin(time * 53 + 1) * 12 * shakeAmt : 0;

      atmosphere.update(dt, reducedMotion);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.save();
      ctx.translate(ox + sx, oy + sy);
      ctx.scale(scale, scale);
      paint(ctx, images, design, sim, sparks, steams, goldPops, time, portrait, recoveryElapsed, reducedMotion, atmosphere, activeFlash, strikeVisualZone);
      ctx.restore();

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pagehide", pageCheckpoint);
    };
  }, [snapshot, images, shake, reducedMotion, onHud, onFinished, onCheckpoint, inputRef]);

  return (
    <div ref={wrapRef} className="absolute inset-0 overflow-hidden bg-bg touch-none">
      <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      {checkpointError && <div role="alert" className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-black/85 p-8 text-center text-amber-100">
        <p>A forja está pausada porque o progresso não foi salvo.</p>
        <p className="text-sm">{checkpointError}</p>
        <button className="rounded border border-amber-400 px-5 py-3 font-bold" onClick={() => retryRef.current()}>Tentar salvar o mesmo ponto</button>
      </div>}
    </div>
  );
}

function paint(
  ctx: CanvasRenderingContext2D,
  images: GameImages,
  design: SwordDesign,
  sim: SimState,
  sparks: Spark[],
  steams: SteamParticle[],
  goldPops: GoldPop[],
  time: number,
  portrait: boolean,
  recoveryProgress: number,
  reducedMotion: boolean,
  atmosphere: ForgeAtmosphere,
  activeFlash: { x: number; y: number; isPerfect: boolean; time: number; duration: number } | null,
  strikeVisualZone: SimState["targetZone"],
) {
  // 1. Dark medieval forge backdrop
  ctx.fillStyle = "#120c08";
  ctx.fillRect(0, 0, VW, VH);

  if (images.bg) {
    drawCover(ctx, images.bg, VW, VH);
  } else if (images.r4bBg) {
    drawCover(ctx, images.r4bBg, VW, VH);
  }

  // 2. Animated Hearth Fire in the furnace
  if (images.fire) {
    const fi = reducedMotion ? 0 : Math.floor(time * 9) % 4;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const flicker = reducedMotion ? .75 : 0.75 + Math.sin(time * 8.5) * 0.12;
    ctx.globalAlpha = flicker;
    drawSheetFrame(ctx, images.fire, 2, 2, fi, 95, 260, 240, 240);
    // Warm fire glow on surrounding stone
    const fg = ctx.createRadialGradient(210, 380, 20, 210, 380, 260);
    fg.addColorStop(0, "rgba(255, 140, 30, 0.45)");
    fg.addColorStop(0.6, "rgba(200, 70, 10, 0.18)");
    fg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = fg;
    ctx.fillRect(0, 150, 420, 450);
    ctx.restore();

    // Ambient convective ember motes drifting up from hearth
    atmosphere.drawAmbientEmbers(ctx);
  }

  const layout = getForgeLayout(sim.phase, portrait, design);
  const { anvil, blade } = layout;
  const onAnvil = sim.phase === "forge";

  const visibleZone = sim.strikeAnim > 0 ? strikeVisualZone : sim.targetZone;
  const motion = calculateForgeMotion({
    phase: sim.phase,
    charging: sim.charging,
    force: sim.force,
    strikeAnim: sim.strikeAnim,
    targetZone: visibleZone,
    time,
    bladeX: blade.x,
    bladeY: blade.y,
    bladeAngle: blade.angle,
    bladeLength: blade.length,
    bladeShape: sim.shape,
    bladeWarp: sim.warp,
    bladeQuality: sim.quality,
    design,
    isPortrait: portrait,
    recoveryProgress,
    reducedMotion,
  });

  const anvilY = anvil.y + motion.anvilShockY;
  const bladeX = blade.x;
  const bladeY = blade.y + motion.bladeDeflectionY;
  const heatBoost = sim.heat;

  // 3. Render Anvil (if in forge phase or quench)
  if (sim.phase !== "heat") {
    atmosphere.drawAnvilFloorShadow(ctx, anvil.x, anvilY, anvil.size);
    if (images.r4bAnvil) {
      ctx.drawImage(images.r4bAnvil, anvil.x, anvilY, anvil.size, anvil.size);
    } else if (images.anvil) {
      ctx.drawImage(images.anvil, anvil.x, anvilY, anvil.size, anvil.size);
    }
  }

  // 4. Heat Phase Aura
  if (sim.phase === "heat") {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(bladeX, bladeY, 15, bladeX, bladeY, 180);
    g.addColorStop(0, `rgba(255,190,60,${0.25 + sim.heat * 0.45})`);
    g.addColorStop(0.6, `rgba(255,90,10,${0.15 + sim.heat * 0.25})`);
    g.addColorStop(1, "rgba(255,40,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(bladeX - 180, bladeY - 180, 360, 360);
    ctx.restore();
  }

  // 5. Workpiece Contact Shadow & Thermal Cast on Anvil
  if (onAnvil) {
    const contactLength = getBladeGeometry(design, blade.length, sim.shape, sim.quality, sim.warp).bladeLen;
    atmosphere.drawBladeContactShadow(ctx, bladeX, bladeY, contactLength, blade.angle);
    atmosphere.drawAnvilThermalCast(ctx, bladeX, bladeY, contactLength, blade.angle, heatBoost, time, reducedMotion);
  }

  // 6. Blacksmith Tongs (Tenaz) holding the workpiece tang
  if (onAnvil || sim.phase === "heat") {
    drawTongs(ctx, bladeX - 14, bladeY + 2, blade.angle);
  }

  // 7. Masterwork Workpiece Rendering
  drawFinishedSword(ctx, design, bladeX, bladeY, blade.length, {
    angle: blade.angle,
    heat: heatBoost,
    shape: sim.phase === "heat" ? 0.16 : sim.shape,
    assembled: false,
    quality: sim.quality,
    warp: sim.warp,
    cracks: sim.cracks,
    broken: sim.broken,
    runicCharge: sim.runicCharge,
    physicalProfile: sim.physicalProfile,
    targetZone: sim.targetZone,
    zoneProgress: sim.zoneProgress,
  });

  // 8. Quench Bath Trough & Water
  if (sim.phase === "quench") {
    ctx.save();
    // Water basin overlay
    ctx.globalAlpha = 0.45 + sim.quenchFill * 0.35;
    const qg = ctx.createLinearGradient(0, 200, 0, VH);
    qg.addColorStop(0, "rgba(30,70,110,0)");
    qg.addColorStop(0.4, "rgba(20,50,80,0.65)");
    qg.addColorStop(1, "rgba(10,25,45,0.85)");
    ctx.fillStyle = qg;
    ctx.fillRect(860, 220, 420, VH - 220);

    // Water surface turbulence and boiling foam
    if (sim.quenching) {
      ctx.globalCompositeOperation = "lighter";
      const bubbleTime = reducedMotion ? 0 : time * 14;
      for (let b = 0; b < 18; b++) {
        const bx = 890 + ((b * 41 + Math.sin(bubbleTime + b) * 18) % 360);
        const by = 250 + ((b * 31 + bubbleTime * 12) % 200);
        ctx.fillStyle = "rgba(215, 235, 255, 0.45)";
        ctx.beginPath();
        ctx.arc(bx, by, 1.8 + (b % 3.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Fluidic waterline meniscus ripples at trough surface
    drawQuenchWaterSurface(ctx, 860, 220, 420, time, sim.quenching, reducedMotion);
  }

  // 9. Rising Volumetric Steam Clouds (Quench)
  drawVolumetricSteam(ctx, steams);

  // 10. Flying Sparks & Hot Scale
  for (const p of sparks) {
    const a = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color || `rgba(255,${170 + a * 70},${70},${a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spark burst sprite sheet overlay (synchronized with physical hammer contact)
  if (sim.sparkAnim > 0 && images.sparks) {
    const strikeProgress = sim.strikeAnim > 0 ? 1 - sim.strikeAnim / 0.38 : 1;
    if (strikeProgress >= 0.38) {
      const sparkProgress = Math.min(1, (strikeProgress - 0.38) / 0.58);
      const fi = Math.min(3, Math.floor(sparkProgress * 4));
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const [impactX, impactY] = getWorkpieceImpactPoint(bladeX, bladeY, visibleZone, portrait, { bladeLength: blade.length, bladeAngle: blade.angle, bladeShape: sim.shape, bladeWarp: sim.warp, bladeQuality: sim.quality, design });
      drawSheetFrame(ctx, images.sparks, 2, 2, fi, impactX - 105, impactY - 105, 210, 210);
      ctx.restore();
    }
  }

  // 10c. Visceral Contact Flash & Kinetic Shockwave Ring
  if (activeFlash && !reducedMotion) {
    drawContactFlash(
      ctx,
      activeFlash.x,
      activeFlash.y,
      activeFlash.time / activeFlash.duration,
      activeFlash.isPerfect,
    );
  }

  // 10b. Floating Real-time Strike Gold Rewards
  for (const gp of goldPops) {
    const a = Math.max(0, gp.life / gp.max);
    ctx.save();
    ctx.font = "bold 26px 'Cinzel', serif";
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(245, 158, 11, 0.95)";
    ctx.shadowBlur = 12;
    ctx.fillStyle = `rgba(255, 235, 120, ${a})`;
    ctx.fillText(gp.text, gp.x, gp.y);
    ctx.restore();
  }

  // 11. Blacksmith Hand & Hammer
  if (onAnvil && sim.phase === "forge" && !sim.broken) {
    drawHand(ctx, images, motion);
  }

  // 12. Broken Sword Failure Overlay
  if (sim.broken) {
    ctx.save();
    ctx.fillStyle = "rgba(40, 10, 5, 0.45)";
    ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
  }

  // 13. Atmospheric Vignette
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, 220, VW / 2, VH / 2, 540);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(6,4,2,0.5)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VW, VH);
}

function drawTongs(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  ctx.fillStyle = "#221c18";
  ctx.strokeStyle = "#0e0a07";
  ctx.lineWidth = 1.4;

  // Upper clamp jaw
  ctx.beginPath();
  ctx.moveTo(14, -8);
  ctx.lineTo(-14, -9);
  ctx.lineTo(-32, -5);
  ctx.lineTo(-32, 4);
  ctx.lineTo(-14, 0);
  ctx.lineTo(14, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lower clamp jaw
  ctx.beginPath();
  ctx.moveTo(14, 8);
  ctx.lineTo(-14, 9);
  ctx.lineTo(-32, 5);
  ctx.lineTo(-32, -4);
  ctx.lineTo(-14, 0);
  ctx.lineTo(14, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Central pivot rivet
  ctx.beginPath();
  ctx.arc(-26, 0, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = "#3d3228";
  ctx.fill();
  ctx.stroke();

  // Heavy forged handles extending cleanly off-screen toward the blacksmith
  ctx.beginPath();
  ctx.moveTo(-28, -3);
  ctx.lineTo(-550, 88);
  ctx.moveTo(-28, 3);
  ctx.lineTo(-550, 142);
  ctx.strokeStyle = "#241d18";
  ctx.lineWidth = 5.4;
  ctx.stroke();

  // Forged iron edge highlight from forge fire
  ctx.beginPath();
  ctx.moveTo(-28, -4);
  ctx.lineTo(-550, 86);
  ctx.strokeStyle = "rgba(255, 140, 40, 0.35)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Dark shadow on lower reins
  ctx.beginPath();
  ctx.moveTo(-28, 4);
  ctx.lineTo(-550, 144);
  ctx.strokeStyle = "#0e0906";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.restore();
}

function drawHand(
  ctx: CanvasRenderingContext2D,
  images: GameImages,
  motion: import("./visuals/forgeMotion").ForgeMotionState,
) {
  const size = 420;
  ctx.save();
  const pivotX = motion.x + size * 0.78;
  const pivotY = motion.y + size * 0.22;
  ctx.translate(pivotX, pivotY);
  ctx.rotate(motion.rotation);
  ctx.translate(-pivotX, -pivotY);

  if (images.strike) {
    drawSheetFrame(ctx, images.strike, 3, 2, motion.frame, motion.x, motion.y, size, size);
  } else if (images.hand) {
    ctx.drawImage(images.hand, motion.x, motion.y, size, size);
  }
  featherShoulder(ctx, motion.x, motion.y, size);
  ctx.restore();
}

function featherShoulder(ctx: CanvasRenderingContext2D, hx: number, hy: number, size: number) {
  // Soft atmospheric feather over the cut shoulder edge so it emerges seamlessly from forge shadow
  ctx.save();
  const cx = hx + size * 0.88;
  const cy = hy + size * 0.22;
  const fade = ctx.createRadialGradient(cx, cy, 12, cx, cy, 80);
  fade.addColorStop(0, "rgba(18, 12, 8, 0.95)");
  fade.addColorStop(0.55, "rgba(18, 12, 8, 0.6)");
  fade.addColorStop(1, "rgba(18, 12, 8, 0)");
  ctx.fillStyle = fade;
  ctx.beginPath();
  ctx.arc(cx, cy, 85, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number) {
  const ir = img.width / img.height;
  const cr = w / h;
  let dw = w;
  let dh = h;
  let dx = 0;
  let dy = 0;
  if (ir > cr) {
    dw = h * ir;
    dx = (w - dw) / 2;
  } else {
    dh = w / ir;
    dy = (h - dh) / 2;
  }
  ctx.drawImage(img, dx, dy, dw, dh);
}
