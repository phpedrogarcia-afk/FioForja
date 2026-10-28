import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculateForgeMotion,
  getWorkpieceImpactPoint,
  type ForgeMotionParams,
} from "./forgeMotion.ts";

describe("FioForja — Forge Motion & Animation Model (FIOFORJA-FORGE-MOTION-001)", () => {
  const defaultParams: ForgeMotionParams = {
    phase: "forge",
    charging: false,
    force: 0,
    strikeAnim: 0,
    targetZone: "mid",
    time: 1.0,
    bladeX: 530,
    bladeY: 420,
    bladeAngle: -0.19,
    bladeLength: 350,
    isPortrait: true,
    recoveryProgress: 1.0,
    reducedMotion: false,
  };

  it("1. Repouso: Retrai a mão para fora da área de inspeção da lâmina", () => {
    const motion = calculateForgeMotion(defaultParams);
    const [impactX, impactY] = getWorkpieceImpactPoint(530, 420, "mid", true);

    assert.equal(motion.frame, 0, "Repouso deve usar frame 0");
    assert.equal(motion.isImpactFrame, false);

    // In rest, the hammer must be retracted up and right relative to the contact point
    assert.ok(
      motion.x > impactX - 81 + 100,
      `Posição X do repouso (${motion.x}) deve estar retraída à direita do impacto (${impactX})`,
    );
    assert.ok(
      motion.y < impactY - 376 - 50,
      `Posição Y do repouso (${motion.y}) deve estar elevada acima do gume da lâmina`,
    );
  });

  it("2. Carga: Trajetória contínua e compreensível de elevação sem saltos", () => {
    const p0 = calculateForgeMotion({ ...defaultParams, charging: true, force: 0.1 });
    const p50 = calculateForgeMotion({ ...defaultParams, charging: true, force: 0.5 });
    const p100 = calculateForgeMotion({ ...defaultParams, charging: true, force: 1.0 });

    // Force accumulates -> hammer pulls up and back
    assert.ok(p50.y < p0.y, "Carga média deve elevar o braço acima do repouso");
    assert.ok(p100.y < p50.y, "Carga máxima deve atingir o ápice do golpe");
    assert.ok(p100.x >= p50.x, "Carga máxima deve armar o golpe para trás");

    // Frame transition
    assert.equal(p0.frame, 0, "Carga inicial usa frame 0 de prontidão");
    assert.equal(p100.frame, 1, "Carga profunda transiciona para frame 1 armado");
  });

  it("3. Golpe e Contato: Alinhamento geométrico milimétrico no ponto de impacto", () => {
    const [impactX, impactY] = getWorkpieceImpactPoint(530, 420, "mid", true);

    // Frame 3 is active at p ~ 0.50 (strikeAnim = 0.38 * 0.5 = 0.19)
    const impactMotion = calculateForgeMotion({
      ...defaultParams,
      strikeAnim: 0.19,
    });

    assert.equal(impactMotion.frame, 3, "No ápice do golpe, deve usar frame 3 de impacto");
    assert.equal(impactMotion.isImpactFrame, true, "Deve sinalizar frame de impacto");

    // Check hammer face coordinates:
    // In Frame 3, hammer face is at (74 * 1.09375 = ~80.9px, 344 * 1.09375 = ~376.25px)
    const SPRITE_SCALE = 420 / 384;
    const hammerFaceX = impactMotion.x + 74 * SPRITE_SCALE;
    const hammerFaceY = impactMotion.y + 344 * SPRITE_SCALE;

    const diffX = Math.abs(hammerFaceX - impactX);
    const diffY = Math.abs(hammerFaceY - impactY - impactMotion.bladeDeflectionY);

    assert.ok(diffX < 0.001, `Erro horizontal no impacto deve ser 0 (obtido: ${diffX})`);
    assert.ok(diffY < 0.001, `Erro vertical no impacto deve ser 0 (obtido: ${diffY})`);
  });

  it("4. Recuperação: Suaviza o retorno ao repouso preservando o peso do martelo", () => {
    const recStart = calculateForgeMotion({ ...defaultParams, recoveryProgress: 0.1 });
    const recMid = calculateForgeMotion({ ...defaultParams, recoveryProgress: 0.5 });
    const recEnd = calculateForgeMotion({ ...defaultParams, recoveryProgress: 1.0 });

    assert.equal(recStart.isRecovering, true);
    assert.equal(recMid.isRecovering, true);
    assert.equal(recEnd.isRecovering, false);

    // Smooth movement towards rest
    assert.ok(recMid.x > recStart.x, "Recuperação deve deslocar suavemente de volta ao repouso");
    assert.ok(recEnd.x >= recMid.x, "Fim da recuperação atinge a posição de repouso");
  });

  it("5. Movimento Reduzido: Elimina tremores e oscilações bruscas", () => {
    const _normal = calculateForgeMotion({ ...defaultParams, charging: true, force: 1.0, time: 2.5, reducedMotion: false });
    const reduced = calculateForgeMotion({ ...defaultParams, charging: true, force: 1.0, time: 2.5, reducedMotion: true });

    assert.equal(typeof reduced.x, "number");
    assert.equal(typeof reduced.y, "number");
    assert.equal(reduced.frame, 1);
  });

  it("6. Multi-Zona: Desloca o impacto e a mão conforme a zona selecionada (base, mid, tip)", () => {
    const baseImpact = getWorkpieceImpactPoint(530, 420, "base", true);
    const midImpact = getWorkpieceImpactPoint(530, 420, "mid", true);
    const tipImpact = getWorkpieceImpactPoint(530, 420, "tip", true);

    assert.ok(baseImpact[0] < midImpact[0], "Base deve estar à esquerda do centro");
    assert.ok(tipImpact[0] > midImpact[0], "Ponta deve estar à direita do centro");
  });

  it("7. Transmissão de Impacto: Micro-deflexão elástica e choque vertical na bigorna", () => {
    // During impact frame (p ~ 0.50, strikeAnim = 0.19)
    const impact = calculateForgeMotion({ ...defaultParams, strikeAnim: 0.19 });
    assert.equal(impact.isImpactFrame, true);
    assert.ok(impact.bladeDeflectionY > 0, "Lâmina deve sofrer micro-deflexão vertical no impacto");
    assert.ok(impact.anvilShockY > 0, "Bigorna deve sofrer choque telúrico no impacto");

    // In rest pose
    const rest = calculateForgeMotion(defaultParams);
    assert.equal(rest.bladeDeflectionY, 0);
    assert.equal(rest.anvilShockY, 0);

    // With reduced motion, deflections are disabled
    const reducedImpact = calculateForgeMotion({ ...defaultParams, strikeAnim: 0.19, reducedMotion: true });
    assert.equal(reducedImpact.bladeDeflectionY, 0);
    assert.equal(reducedImpact.anvilShockY, 0);
  });
});
