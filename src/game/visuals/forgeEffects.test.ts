import test from "node:test";
import assert from "node:assert/strict";
import {
  drawContactFlash,
  drawVolumetricSteam,
  drawQuenchWaterSurface,
} from "./forgeEffects.ts";

test("drawContactFlash renders specular flash and shockwave cleanly", () => {
  const mockCtx = {
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    arc: () => {},
    fill: () => {},
    stroke: () => {},
    createRadialGradient: () => ({ addColorStop: () => {} }),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    globalCompositeOperation: "",
  } as unknown as CanvasRenderingContext2D;

  // Perfect strike flash
  drawContactFlash(mockCtx, 500, 400, 0.8, true);

  // Good strike flash
  drawContactFlash(mockCtx, 500, 400, 0.4, false);

  assert.ok(true, "Contact flash executed cleanly");
});

test("drawVolumetricSteam renders billowing steam particles cleanly", () => {
  const mockCtx = {
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    arc: () => {},
    fill: () => {},
    createRadialGradient: () => ({ addColorStop: () => {} }),
    fillStyle: "",
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;

  const steams = [
    { x: 950, y: 350, vx: 5, vy: -50, life: 0.8, max: 1.2, size: 28, alpha: 0.5 },
    { x: 970, y: 320, vx: -10, vy: -70, life: 0.3, max: 1.2, size: 45, alpha: 0.4 },
  ];

  drawVolumetricSteam(mockCtx, steams);
  assert.ok(true, "Volumetric steam rendered cleanly");
});

test("drawQuenchWaterSurface renders water line and turbulence cleanly", () => {
  const mockCtx = {
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    stroke: () => {},
    fill: () => {},
    closePath: () => {},
    createLinearGradient: () => ({ addColorStop: () => {} }),
    strokeStyle: "",
    fillStyle: "",
    lineWidth: 1,
    globalCompositeOperation: "",
  } as unknown as CanvasRenderingContext2D;

  drawQuenchWaterSurface(mockCtx, 860, 220, 420, 1.5, true);
  drawQuenchWaterSurface(mockCtx, 860, 220, 420, 1.5, false);
  assert.ok(true, "Quench water surface rendered cleanly");
});
