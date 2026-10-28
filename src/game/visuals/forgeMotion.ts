import { DEFAULT_DESIGN } from "../catalog.ts";
import type { SwordDesign } from "../types.ts";
import { getBladeGeometry, getBladeCenterAtX } from "./workpieceGeometry.ts";
/**
 * FioForja — Forge Motion & Animation Model (FIOFORJA-FORGE-MOTION-001)
 *
 * Provides mathematically aligned, legible, and responsive visual animation
 * for the forge cycle:
 *   Repouso (Rest) → Carga (Charge) → Golpe (Strike) → Contato (Impact) → Recuperação (Recovery)
 *
 * Invariants:
 * - Purely visual calculation: does not alter sim rules, forces, dt, or economic events.
 * - Rest pose keeps the hand and hammer outside the blade inspection area.
 * - Charge pose follows a coherent windup trajectory without pose jumping.
 * - Impact contact aligns the hammer face squarely onto the active workpiece zone.
 * - Post-strike recovery smoothly restores the ready stance with physical weight.
 */

export interface ForgeMotionState {
  frame: number;
  x: number;
  y: number;
  rotation: number;
  isImpactFrame: boolean;
  impactProgress: number; // 0 to 1 during the strike animation
  isRecovering: boolean;
  alpha: number;
  bladeDeflectionY: number;
  anvilShockY: number;
}

export interface ForgeMotionParams {
  phase: "heat" | "forge" | "quench";
  charging: boolean;
  force: number;
  strikeAnim: number; // counts down from 0.38 to 0 in sim.ts
  targetZone: "base" | "mid" | "tip";
  time: number;
  bladeX: number;
  bladeY: number;
  bladeAngle: number;
  bladeLength: number;
  bladeShape?: number;
  bladeWarp?: number;
  bladeQuality?: number;
  design?: SwordDesign;
  isPortrait: boolean;
  recoveryProgress: number; // 0 (just finished strike) to 1 (fully returned to rest)
  reducedMotion: boolean;
}

// Visual sprite constants for hand-strike.png (each frame is 384x384 in source)
const SPRITE_SIZE = 420;
const SPRITE_FRAME_W = 384;
const SPRITE_SCALE = SPRITE_SIZE / SPRITE_FRAME_W; // ~1.09375

// Frame 3 striking face center of mass measured in sprite coordinates:
const HAMMER_FACE_X = 74 * SPRITE_SCALE;  // ~81px
const HAMMER_FACE_Y = 344 * SPRITE_SCALE; // ~376px

/**
 * Calculates the exact impact target point on the workpiece anvil surface.
 */
export function getWorkpieceImpactPoint(
  bladeX: number,
  bladeY: number,
  targetZone: "base" | "mid" | "tip",
  isPortrait: boolean,
  geometry: Pick<Partial<ForgeMotionParams>, "bladeLength" | "bladeAngle" | "bladeShape" | "bladeWarp" | "bladeQuality" | "design"> = {},
): [number, number] {
  const { bladeLength = isPortrait ? 350 : 520, bladeAngle = -.19, bladeShape = 1, bladeWarp = 0, bladeQuality = 75, design = DEFAULT_DESIGN } = geometry;
  const g = getBladeGeometry(design, bladeLength, bladeShape, bladeQuality, bladeWarp);
  const fraction = targetZone === "base" ? .2 : targetZone === "tip" ? .78 : .5;
  const x = g.bladeLen * fraction;
  const y = getBladeCenterAtX(design, bladeShape, g, x);
  return [bladeX + x * Math.cos(bladeAngle) - y * Math.sin(bladeAngle), bladeY + x * Math.sin(bladeAngle) + y * Math.cos(bladeAngle)];
}

/**
 * Calculates the position, frame, and rotation for the blacksmith's hand and hammer.
 */
export function calculateForgeMotion(params: ForgeMotionParams): ForgeMotionState {
  const {
    phase,
    charging,
    force,
    strikeAnim,
    targetZone,
    time,
    bladeX,
    bladeY,
    isPortrait,
    recoveryProgress,
    reducedMotion,
  } = params;

  if (phase !== "forge") {
    return {
      frame: 0,
      x: 0,
      y: 0,
      rotation: 0,
      isImpactFrame: false,
      impactProgress: 0,
      isRecovering: false,
      alpha: 0,
      bladeDeflectionY: 0,
      anvilShockY: 0,
    };
  }

  // Active zone impact coordinates on the anvil
  const [impactX, impactY] = getWorkpieceImpactPoint(bladeX, bladeY, targetZone, isPortrait, params);

  // Exact coordinates for Frame 3 to land squarely on the workpiece impact point
  const contactHX = impactX - HAMMER_FACE_X;
  const contactHY = impactY - HAMMER_FACE_Y;

  // 1. REST POSE:
  // Retracted to the upper-right so the workpiece and anvil are fully unobstructed
  const restRetractX = isPortrait ? 135 : 175;
  const restRetractY = isPortrait ? -95 : -115;
  const idleBob = reducedMotion ? 0 : Math.sin(time * 2.0) * 2.5;

  const restHX = bladeX + params.bladeLength * .5 + restRetractX - HAMMER_FACE_X;
  const restHY = bladeY - HAMMER_FACE_Y + restRetractY + idleBob;
  const restRotation = 0.04 + (reducedMotion ? 0 : Math.sin(time * 2.0 + 1) * 0.01);

  // 2. ACTIVE STRIKE ANIMATION (strikeAnim > 0)
  if (strikeAnim > 0) {
    const totalStrikeDuration = 0.38;
    const p = Math.max(0, Math.min(1, 1 - strikeAnim / totalStrikeDuration));

    let frame = 0;
    let hx = contactHX;
    let hy = contactHY;
    let rotation = 0;
    let isImpact = false;
    let bladeDeflectionY = 0;
    let anvilShockY = 0;

    if (p < 0.20) {
      // Downswing start: arm accelerating down from windup
      frame = 1;
      const tDown = p / 0.20;
      hx = restHX + (contactHX + 30 - restHX) * tDown;
      hy = (restHY - 40) + (contactHY - 30 - (restHY - 40)) * (tDown * tDown);
      rotation = -0.12 * (1 - tDown);
    } else if (p < 0.38) {
      // Downswing acceleration toward impact
      frame = 2;
      const tSwing = (p - 0.20) / 0.18;
      hx = contactHX + 30 * (1 - tSwing);
      hy = contactHY - 30 * (1 - tSwing * tSwing);
      rotation = -0.05 * (1 - tSwing);
    } else if (p < 0.60) {
      // CONTACT / IMPACT: Hammer squarely on workpiece!
      frame = 3;
      hx = contactHX;
      hy = contactHY;
      rotation = 0;
      isImpact = true;
      const wave = Math.sin(((p - 0.38) / 0.22) * Math.PI);
      bladeDeflectionY = reducedMotion ? 0 : 1.8 * wave;
      anvilShockY = reducedMotion ? 0 : 0.8 * wave;
      hy += bladeDeflectionY;
    } else if (p < 0.82) {
      // Rebound / compression absorption
      frame = 4;
      const tRebound = (p - 0.60) / 0.22;
      hx = contactHX + 15 * tRebound;
      hy = contactHY - 20 * Math.sin(tRebound * Math.PI);
      rotation = 0.03 * tRebound;
    } else {
      // Recovery start: lifting away toward rest
      frame = 5;
      const tLift = (p - 0.82) / 0.18;
      hx = contactHX + 15 + (restRetractX * 0.4) * tLift;
      hy = contactHY - 20 + (restRetractY * 0.4) * tLift;
      rotation = 0.04 * tLift;
    }

    return {
      frame,
      x: hx,
      y: hy,
      rotation,
      isImpactFrame: isImpact,
      impactProgress: p,
      isRecovering: false,
      alpha: 1,
      bladeDeflectionY,
      anvilShockY,
    };
  }

  // 3. POST-STRIKE SMOOTH RECOVERY:
  // Gracefully returns from Frame 5 / rebound into the resting inspection posture
  if (recoveryProgress < 1.0) {
    const ease = 1 - Math.pow(1 - recoveryProgress, 3); // cubic ease-out
    const recHX = (contactHX + restRetractX * 0.4) + (restHX - (contactHX + restRetractX * 0.4)) * ease;
    const recHY = (contactHY + restRetractY * 0.4) + (restHY - (contactHY + restRetractY * 0.4)) * ease;
    const frame = recoveryProgress < 0.45 ? 5 : 0;
    const rotation = 0.04 * (1 - ease) + restRotation * ease;

    return {
      frame,
      x: recHX,
      y: recHY,
      rotation,
      isImpactFrame: false,
      impactProgress: 0,
      isRecovering: true,
      alpha: 1,
      bladeDeflectionY: 0,
      anvilShockY: 0,
    };
  }

  // 4. CHARGE / WINDUP TRAJECTORY:
  // Smoothly cocks the arm up and back as force accumulates
  if (charging) {
    const clampedForce = Math.max(0, Math.min(1, force));
    const easeForce = Math.sin((clampedForce * Math.PI) / 2); // sinusoidal ease-out

    // Windup draws the hammer up and backward to store power
    const windupLiftX = 35 * easeForce;
    const windupLiftY = -45 * easeForce;
    const windupRot = -0.16 * easeForce;

    // Muscular tension jitter at peak force
    const jitter =
      !reducedMotion && clampedForce > 0.85
        ? Math.sin(time * 55) * 1.8 * (clampedForce - 0.85) * 6.6
        : 0;

    const frame = clampedForce > 0.35 ? 1 : 0;
    const hx = restHX + windupLiftX + jitter;
    const hy = restHY + windupLiftY + jitter * 0.5;

    return {
      frame,
      x: hx,
      y: hy,
      rotation: restRotation + windupRot,
      isImpactFrame: false,
      impactProgress: 0,
      isRecovering: false,
      alpha: 1,
      bladeDeflectionY: 0,
      anvilShockY: 0,
    };
  }

  // 5. REST POSE (Default idle state)
  return {
    frame: 0,
    x: restHX,
    y: restHY,
    rotation: restRotation,
    isImpactFrame: false,
    impactProgress: 0,
    isRecovering: false,
    alpha: 1,
    bladeDeflectionY: 0,
    anvilShockY: 0,
  };
}
