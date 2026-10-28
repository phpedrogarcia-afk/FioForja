import test from "node:test";
import assert from "node:assert/strict";
import { ForgeAtmosphere } from "./forgeAtmosphere.ts";

test("ForgeAtmosphere initializes motes and updates over time", () => {
  const atmo = new ForgeAtmosphere();
  assert.ok(atmo, "instance created");

  // Updating with dt advances life
  atmo.update(0.016, false);
  atmo.update(0.5, false);

  // Updating in reducedMotion preserves positions
  atmo.update(0.016, true);
});

test("ForgeAtmosphere draws contact shadow without crashing mock context", () => {
  const atmo = new ForgeAtmosphere();
  const mockCtx = {
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    beginPath: () => {},
    ellipse: () => {},
    fill: () => {},
    fillRect: () => {},
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    arc: () => {},
    fillStyle: "",
    globalCompositeOperation: "",
  } as unknown as CanvasRenderingContext2D;

  atmo.drawAnvilFloorShadow(mockCtx, 360, 220, 620);
  atmo.drawBladeContactShadow(mockCtx, 510, 430, 310, -0.26);
  atmo.drawAnvilThermalCast(mockCtx, 510, 430, 310, -0.26, 0.85, 1.2, false);
  atmo.drawAnvilThermalCast(mockCtx, 510, 430, 310, -0.26, 0.05, 1.2, false); // below threshold, no-ops cleanly
  atmo.drawAmbientEmbers(mockCtx);

  assert.ok(true, "All rendering methods execute cleanly without errors");
});
