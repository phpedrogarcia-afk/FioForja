import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateZoneThermalHeat,
  drawMetallurgicalFacets,
  drawColdStressFractures,
  drawRawBilletTexture,
} from "./forgeMetallurgy.ts";

test("calculateZoneThermalHeat computes realistic tip cooling differential", () => {
  // At high heat (0.9), tip is still hot but slightly lower
  const hotBase = calculateZoneThermalHeat(0.9, 0.1);
  const hotTip = calculateZoneThermalHeat(0.9, 0.95);
  assert.ok(hotBase >= hotTip, "Base retains more thermal energy than thin tip");
  assert.ok(hotTip > 0.7, "Tip remains glowing at high forging heat");

  // At low heat (0.3), tip falls significantly faster into cold danger
  const coolBase = calculateZoneThermalHeat(0.3, 0.1);
  const coolTip = calculateZoneThermalHeat(0.3, 0.95);
  assert.ok(coolBase > coolTip, "Base is noticeably warmer than tip during cooling");
  assert.ok(coolTip < 0.25, "Tip reaches cold danger zone before the thick base");
});

test("drawMetallurgicalFacets executes without errors on mock context", () => {
  const mockCtx = {
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    closePath: () => {},
    fill: () => {},
    stroke: () => {},
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
  } as unknown as CanvasRenderingContext2D;

  drawMetallurgicalFacets(
    mockCtx,
    280,
    26,
    { base: 3, mid: 5, tip: 2 },
    "mid",
    0.65,
  );

  assert.ok(true, "Facet rendering executed cleanly");
});

test("drawColdStressFractures renders crystalline fractures without errors", () => {
  const mockCtx = {
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    stroke: () => {},
    strokeStyle: "",
    lineWidth: 1,
    shadowColor: "",
    shadowBlur: 0,
  } as unknown as CanvasRenderingContext2D;

  // Zero cracks - no-op
  drawColdStressFractures(mockCtx, 280, 26, 0, 0.2);

  // 1 crack
  drawColdStressFractures(mockCtx, 280, 26, 1, 0.2);

  // 3 cracks
  drawColdStressFractures(mockCtx, 280, 26, 3, 0.15);

  assert.ok(true, "Fracture rendering executed cleanly");
});

test("drawRawBilletTexture renders mill scale ingot texture cleanly", () => {
  const mockCtx = {
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    rect: () => {},
    fill: () => {},
    fillStyle: "",
    createLinearGradient: () => ({ addColorStop: () => {} }),
  } as unknown as CanvasRenderingContext2D;

  drawRawBilletTexture(mockCtx, 180, 32, 0.8);
  drawRawBilletTexture(mockCtx, 180, 32, 0.1);

  assert.ok(true, "Raw billet texture executed cleanly");
});
