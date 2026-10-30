import { normalizeOnboarding, observeOnboarding, type ForgeInputMode } from "./forgeOnboarding";
import { useCallback, useEffect, useRef, useState } from "react";
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { bindAudioLifecycle } from './audioLifecycle';
import { ForgeCanvas } from "./ForgeCanvas";
import { loadGameImages, type GameImages } from "./assets";
import {
  isMuted,
  playCoinJingle,
  playLootFanfare,
  playUpgradeChime,
  setMuted,
  unlockAudio,
} from "./audio";
import { generateForgeRewards, isForgeSnapshotValid, isFusionCoreValid } from "./sim";
import { hasRecoverableForgeAttempt, resolvePreparedCore } from "./preparedCore";
import { defaultCareer, defaultEquippedGear, defaultInventory, defaultWallet, loadSave, writeSave } from "./save";
import type { ComponentFusionOutcome, SwordFusionOutcome } from "./fusion";
import {
  executeSwordFusionTransaction,
  executeComponentFusionTransaction,
  executeComponentInstallTransaction,
  executeUpgradeSwordTransaction,
  executeShopPurchaseTransaction,
  executeClaimRewardsTransaction,
  executeFinishSwordTransaction,
  executeForgeCheckpointTransaction,
  executeStartForgeTransaction,
  executeCancelForgeTransaction,
  executeDeliverCommissionTransaction,
  executeRecycleScrapTransaction,
  retryPersistSave,
} from "./transactions";
import { Button } from "@/components/ui/button";
import { BottomNav } from "./components/BottomNav";
import { WORKSHOP_SECTIONS } from "./components/workshopSections";
import { WorkshopHome } from "./screens/WorkshopHome";
import { CollectionScreen } from "./screens/CollectionScreen";
import { ShopScreen } from "./screens/ShopScreen";
import { CraftScreen } from "./screens/CraftScreen";
import { DirectForgeScreen } from "./screens/DirectForgeScreen";
import { ForgeHud } from "./screens/ForgeHud";
import { RevealScreen } from "./screens/RevealScreen";
import { RewardsScreen } from "./screens/RewardsScreen";
import type {
  ActiveForgeAttempt,
  CareerStats,
  FinishedSword,
  ForgeRewardsData,
  ForgeSnapshot,
  FusionCore,
  HudSnapshot,
  PlayerInventory,
  PlayerWallet,
  SaveData,
  Screen,
  SimState,
  SwordDesign,
  WorkshopSection,
} from "./types";
import type { SimInput } from "./sim";
import { CANONICAL_PRESETS, DEFAULT_DESIGN, WORKSHOP_EQUIPMENT } from "./catalog";
import type { ShopArticle } from "./shop";
import { getWeaponRenderMode, setWeaponRenderMode, type WeaponRenderMode } from "./visuals/rendererAdapter";

const EMPTY_HUD: HudSnapshot = {
  phase: "heat",
  heat: 0.1,
  shape: 0,
  quality: 40,
  force: 0,
  charging: false,
  sweetCenter: 0.66,
  sweetWidth: 0.16,
  strikes: 0,
  maxStrikes: 8,
  quenchFill: 0,
  message: "",
  warp: 0,
  integrity: 100,
  structuralState: "stable",
  cracks: 0,
  broken: false,
};

const MAIN_SCREENS: Screen[] = ["home", "collection", "forgePrep", "shop", "craft"];

/**
 * Uma oficina, um estado. Loja, Coleção, Craft e Forja leem e escrevem o mesmo
 * save; cada mutação passa por uma transação canônica e é refletida aqui.
 */
export function GameApp() {
  const save = useRef(loadSave());
  const [screen, setScreen] = useState<Screen>("forgePrep");
  const [weaponRenderMode, setWeaponRenderModeState] = useState<WeaponRenderMode>(() => getWeaponRenderMode());
  const [design, setDesign] = useState<SwordDesign>(DEFAULT_DESIGN);
  const [gallery, setGallery] = useState<FinishedSword[]>([]);
  const [wallet, setWallet] = useState<PlayerWallet>(defaultWallet);
  const [inventory, setInventory] = useState<PlayerInventory>(defaultInventory);
  const [career, setCareer] = useState<CareerStats>(defaultCareer);
  const [forgeAttempt, setForgeAttempt] = useState<ActiveForgeAttempt | null>(null);
  const [activeCore, setActiveCore] = useState<FusionCore | null>(null);
  const [prepCore, setPrepCore] = useState<FusionCore | null>(null);
  const [coreUnavailable, setCoreUnavailable] = useState(false);
  const [onboarding, setOnboarding] = useState(() => normalizeOnboarding(save.current.forgeOnboarding));
  const [reheating, setReheating] = useState(false);
  const [inputMode, setInputMode] = useState<ForgeInputMode>(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse) and (hover: none)").matches ? "touch" : "mouse");
  const [images, setImages] = useState<GameImages | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(EMPTY_HUD);
  const [finished, setFinished] = useState<FinishedSword | null>(null);
  const [lastBrokenSale, setLastBrokenSale] = useState<{ swordId: string; gold: number } | null>(null);
  const [muted, setMutedUi] = useState(false);
  const [forgeKey, setForgeKey] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [pendingFailedSave, setPendingFailedSave] = useState<{ sword: FinishedSword; uncommittedSave: SaveData; expectedSave: SaveData } | null>(null);
  const [recoveryAttempt, setRecoveryAttempt] = useState<ActiveForgeAttempt | null>(null);
  const [confirmExitForge, setConfirmExitForge] = useState(false);

  const forgeInputBlocked = useRef(false);
  forgeInputBlocked.current = confirmExitForge;

  const inputRef = useRef<SimInput>({ charging: false, action: false, reheat: false });
  const designRef = useRef(design);
  designRef.current = design;

  const showError = useCallback((msg: string) => {
    setErrorToast(msg);
    window.setTimeout(() => setErrorToast(null), 4800);
  }, []);

  const showFlash = useCallback((msg: string) => {
    setFlash(msg);
    window.setTimeout(() => setFlash(null), 3200);
  }, []);

  /** Reflete o save canônico em todos os consumidores de estado. */
  const sync = useCallback((next: SaveData) => {
    save.current = next;
    setOnboarding(normalizeOnboarding(next.forgeOnboarding));
    setGallery(next.gallery);
    setWallet(next.wallet);
    setInventory(next.inventory);
    setCareer(next.career);
  }, []);

  // An older save can contain both an active attempt and a prepared core. Preserve
  // that preparation when the attempt ends instead of silently forgetting it.
  const restorePreparedCore = useCallback((next: SaveData) => {
    const prepared = resolvePreparedCore(next);
    setPrepCore(prepared.core);
    setCoreUnavailable(prepared.unavailable);
    if (next.preparedFusionCoreId) setDesign(next.lastDesign);
  }, []);

  const persist = useCallback((patch: Partial<SaveData>): import("./types").SaveResult => {
    const next = { ...save.current, ...patch };
    const res = writeSave(next);
    if (res.ok) {
      save.current = next;
    } else {
      console.error("[FioForja] Falha na persistência:", res.error, res.code);
    }
    return res;
  }, []);

  // Usa o campo existente: retornar da Loja ou reabrir mantém a preparação.
  const changePreparation = useCallback((next: SwordDesign) => {
    if (!persist({ lastDesign: next, preparedFusionCoreId: null }).ok) {
      showError("Não foi possível guardar a preparação. Tente novamente antes de fechar.");
      return false;
    }
    setDesign(next);
    setCoreUnavailable(false);
    return true;
  }, [persist, showError]);

  /** Navegação com entrada de histórico para o gesto/botão Voltar do Android. */
  const go = useCallback((next: Screen) => {
    setScreen(next);
    setFlash(null);
    if (typeof window === "undefined") return;
    try {
      window.history.pushState({ fioSection: next, fioProfile: next === "home", fio: true }, "", "#" + next);
    } catch {
      /* histórico indisponível não bloqueia a navegação */
    }
  }, []);

  useEffect(() => {
    const loaded = loadSave();
    save.current = loaded;
    setOnboarding(normalizeOnboarding(loaded.forgeOnboarding));
    setGallery(loaded.gallery);
    let initialDesign = loaded.lastDesign;
    try {
      if (!window.localStorage.getItem('a-forja-save') && !window.localStorage.getItem('a-forja-save-backup')) {
        const initial = CANONICAL_PRESETS.find((p) => p.id === 'guarda_medieval');
        if (initial) initialDesign = { ...initial.design, id: initial.id };
      }
    } catch { /* Storage errors must not replace an existing design. */ }
    setDesign(initialDesign);
    setWallet(loaded.wallet || defaultWallet);
    setInventory(loaded.inventory || defaultInventory);
    setCareer(loaded.career || defaultCareer);
    setMutedUi(loaded.muted);
    const prepared = resolvePreparedCore(loaded);
    setPrepCore(prepared.core);
    setCoreUnavailable(prepared.unavailable);

    if (typeof window !== "undefined") {
      try {
        const initialScreen = window.location.hash === "#craft" ? "craft" : "forgePrep";
        setScreen(initialScreen);
        window.history.replaceState({ fioSection: initialScreen, fio: true }, "", "#" + initialScreen);
      } catch {
        /* ignore */
      }
    }

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onMq = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onMq);
    void loadGameImages().then(setImages);
    setMuted(loaded.muted);
    const cleanupAudio = bindAudioLifecycle(document, window, Capacitor.isNativePlatform() ? App : undefined);
    return () => {
      mq.removeEventListener("change", onMq);
      cleanupAudio();
    };
  }, []);

  // Voltar: durante a fabricação abre a saída segura, nunca cancela sozinho.
  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      if (screen === "forge") {
        setConfirmExitForge(true);
        return;
      }
      if (screen === "reveal" || screen === "rewards") {
        setScreen("collection");
        return;
      }
      const state = event.state as { fioSection?: Screen; fioProfile?: boolean } | null;
      const next = state?.fioSection;
      setScreen(next === "home" && !state?.fioProfile ? "forgePrep" : next && MAIN_SCREENS.includes(next) ? next : "forgePrep");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [screen]);

  const resumeAttempt = useCallback(
    (attempt: ActiveForgeAttempt) => {
      if (!isForgeSnapshotValid(attempt.snapshot)) {
        showError("Esta tentativa antiga não possui checkpoint físico compatível. Cancele para recuperar os insumos.");
        return;
      }
      setForgeAttempt(attempt);
      setActiveCore(attempt.snapshot.state.activeCore || null);
      setDesign(attempt.design);
      inputRef.current = { charging: false, action: false, reheat: false };
      unlockAudio();
      setHud({ ...EMPTY_HUD, ...attempt.snapshot.state, message: "Retomando o último ponto salvo da forja." });
      setReheating(attempt.snapshot.state.reheating);
      setFinished(null);
      setLastBrokenSale(null);
      setForgeKey((k) => k + 1);
      setRecoveryAttempt(null);
      go("forge");
    },
    [go, showError],
  );

  const startForge = useCallback(
    (isTraining = false) => {
      const prepared = resolvePreparedCore(save.current);
      if (prepared.unavailable) { showError("O núcleo preparado não está disponível. Libere a preparação ou escolha outro núcleo no Arsenal."); return false; }
      unlockAudio();
      const res = executeStartForgeTransaction({ ...save.current, lastDesign: designRef.current, preparedFusionCoreId: null }, designRef.current, {
        isTraining,
        activeCoreId: prepared.core?.id,
      });
      if (!res.success) {
        showError(res.error || "Não foi possível iniciar a forja.");
        if (res.code === "INSUFFICIENT_MATERIALS") go("shop");
        return false;
      }
      save.current = res.save;
      setForgeAttempt(res.payload!);
      setDesign(res.payload!.design);
      setActiveCore(res.payload!.snapshot?.state.activeCore || null);
      setInventory(res.save.inventory);
      setPrepCore(null);
      inputRef.current = { charging: false, action: false, reheat: false };
      setHud({ ...EMPTY_HUD, ...res.payload!.snapshot!.state, message: "" });
      setReheating(false);
      setFinished(null);
      setLastBrokenSale(null);
      setForgeKey((k) => k + 1);
      go("forge");
      return true;
    },
    [go, showError],
  );

  const handlePrepareCore = useCallback(
    (core: FusionCore) => {
      if (hasRecoverableForgeAttempt(save.current)) {
        showError("Conclua ou cancele a forja em andamento antes de preparar outro núcleo.");
        return false;
      }
      const live = save.current.inventory.fusionCores.find((c) => c.id === core.id);
      if (!live) {
        showError("Este núcleo já não está disponível no inventário.");
        return false;
      }
      if (!isFusionCoreValid(live)) {
        showError("Este núcleo não possui dados válidos para fabricação.");
        return false;
      }
      const coreDesign: SwordDesign = {
        name: live.name.split("—")[1]?.trim() || "Espada do Crisol",
        family: live.family,
        profile: live.profile,
        steel: live.steel,
        guard: "cross",
        pommel: "disc",
        wrap: "leather",
        inscription: "",
        runes: ["Lendária", "Relíquia", "Épica"].includes(live.rarity),
        length: 0.75,
      };
      if (!persist({ lastDesign: coreDesign, preparedFusionCoreId: live.id }).ok) {
        showError("Não foi possível guardar a preparação do núcleo.");
        return false;
      }
      setPrepCore(live);
      setCoreUnavailable(false);
      setDesign(coreDesign);
      go("forgePrep");
      return true;
    },
    [go, persist, showError],
  );

  const onHud = useCallback((next: HudSnapshot) => {
    setHud(next);
  }, []);

  const handleCheckpoint = useCallback((snapshot: ForgeSnapshot): string | null => {
    const progress = observeOnboarding(normalizeOnboarding(save.current.forgeOnboarding), snapshot.state);
    const res = executeForgeCheckpointTransaction({ ...save.current, forgeOnboarding: progress }, snapshot);
    if (!res.success) return res.error || "Não foi possível gravar o último ponto da forja.";
    setOnboarding((previous) => JSON.stringify(previous) === JSON.stringify(progress) ? previous : progress);
    setReheating(snapshot.state.reheating);
    const goldChanged = save.current.wallet.gold !== res.save.wallet.gold;
    save.current = res.save;
    if (goldChanged) setWallet(res.save.wallet);
    return null;
  }, []);

  const handleClaimRewards = useCallback(
    (rewards: ForgeRewardsData): boolean => {
      const res = executeClaimRewardsTransaction(save.current, rewards, finished);
      if (!res.success) {
        showError(res.error || "Erro ao resgatar recompensas.");
        return false;
      }
      sync(res.save);
      const rarityOrder: import("./types").RarityGrade[] = ["Relíquia", "Lendária", "Épica", "Rara", "Incomum", "Comum"];
      const highest = rarityOrder.find((r) => rewards.items.some((it) => it.rarity === r)) || "Comum";
      playLootFanfare(highest);
      return true;
    },
    [finished, showError, sync],
  );

  const handleSellBrokenReward = useCallback((rewards: ForgeRewardsData, sword?: FinishedSword | null): boolean => {
    const res = executeClaimRewardsTransaction(save.current, rewards, sword);
    if (!res.success) {
      showError(res.error || "Não foi possível vender a sucata.");
      return false;
    }
    sync(res.save);
    if (sword) setLastBrokenSale({ swordId: sword.id, gold: rewards.gold });
    else showFlash(`2 sucatas vendidas por ${rewards.gold} ouro.`);
    return true;
  }, [showError, showFlash, sync]);

  const handleApplyComponentFusion = useCallback(
    (outcome: ComponentFusionOutcome): boolean => {
      const res = executeComponentFusionTransaction(save.current, outcome);
      if (!res.success) {
        showError(res.error || "Falha na fusão de componentes.");
        return false;
      }
      sync(res.save);
      return true;
    },
    [showError, sync],
  );

  const handleApplySwordFusion = useCallback(
    (outcome: SwordFusionOutcome): boolean => {
      const res = executeSwordFusionTransaction(save.current, outcome);
      if (!res.success) {
        showError(res.error || "Falha na fusão de espadas.");
        return false;
      }
      sync(res.save);
      return true;
    },
    [showError, sync],
  );

  const handleBuyArticle = useCallback(
    (article: ShopArticle): boolean => {
      const res = executeShopPurchaseTransaction(save.current, {
        id: article.id,
        name: article.name,
        type: article.type,
        costGold: article.costGold,
        costRubies: article.costRubies,
        quantity: 1,
        componentData: article.componentData
          ? { name: article.name, ...article.componentData }
          : undefined,
      });
      if (!res.success) {
        showError(res.error || "Falha na aquisição do item.");
        return false;
      }
      sync(res.save);
      playCoinJingle();
      showFlash(`${article.name} entregue ao inventário.`);
      return true;
    },
    [showError, showFlash, sync],
  );

  const handleEquipTool = useCallback(
    (toolId: string) => {
      const currentInventory = save.current.inventory || defaultInventory;
      const tool = WORKSHOP_EQUIPMENT.find((item) => item.id === toolId);
      if (!tool || (!tool.unlockedByDefault && !currentInventory.unlockedTools.includes(toolId))) return false;
      const currentEquipped = currentInventory.equipped || defaultEquippedGear;
      const nextEquipped = { ...currentEquipped };
      if (toolId.startsWith("hammer_")) nextEquipped.hammer = toolId.replace("hammer_", "") as never;
      else if (toolId.startsWith("anvil_")) nextEquipped.anvil = toolId as never;
      else if (toolId.startsWith("furnace_")) nextEquipped.furnace = toolId as never;
      else if (toolId.startsWith("quench_")) nextEquipped.quench = toolId as never;

      const nextInventory: PlayerInventory = { ...currentInventory, equipped: nextEquipped };
      const res = persist({ inventory: nextInventory });
      if (!res.ok) {
        showError(res.error || "Não foi possível gravar o equipamento da oficina.");
        return false;
      }
      setInventory(nextInventory);
      return true;
    },
    [persist, showError],
  );

  const handleUpgradeSword = useCallback(
    (targetSword: FinishedSword): boolean => {
      const res = executeUpgradeSwordTransaction(save.current, targetSword.id);
      if (!res.success) {
        showError(res.error || "Falha no refino da lâmina.");
        return false;
      }
      sync(res.save);
      playUpgradeChime();
      if (res.payload) setFinished(res.payload);
      return true;
    },
    [showError, sync],
  );

  const handleToggleFavorite = useCallback(
    (swordId: string): boolean => {
      const target = save.current.gallery.find((s) => s.id === swordId);
      if (!target) return false;
      const nextGallery = save.current.gallery.map((s) =>
        s.id === swordId ? { ...s, favorite: !s.favorite } : s,
      );
      const res = persist({ gallery: nextGallery });
      if (!res.ok) {
        showError(res.error || "Não foi possível guardar a proteção da espada.");
        return false;
      }
      setGallery(nextGallery);
      return true;
    },
    [persist, showError],
  );

  const onFinished = useCallback(
    (sim: SimState) => {
      const res = executeFinishSwordTransaction(
        save.current,
        sim,
        save.current.activeForgeAttempt?.design || designRef.current,
      );
      if (!res.success) {
        showError(res.error || "Falha ao registrar lâmina finalizada no armazenamento.");
        if (res.payload && res.uncommittedSave) {
          setPendingFailedSave({ sword: res.payload, uncommittedSave: res.uncommittedSave, expectedSave: res.save });
        }
        return;
      }
      sync(res.save);
      if (res.payload) setFinished(res.payload);
      setActiveCore(null);
      restorePreparedCore(res.save);
      window.setTimeout(() => go("reveal"), 800);
    },
    [go, showError, sync, restorePreparedCore],
  );

  const handleRetryPersist = useCallback(() => {
    if (!pendingFailedSave) return;
    const res = retryPersistSave(pendingFailedSave.uncommittedSave, pendingFailedSave.expectedSave);
    if (!res.success) {
      if (res.code === "STALE_RETRY") {
        sync(res.save);
        setPendingFailedSave(null);
        setRecoveryAttempt(res.save.activeForgeAttempt || null);
        go("forgePrep");
      }
      showError(res.error || "Falha persistente ao tentar salvar novamente.");
      return;
    }
    sync(res.save);
    setFinished(pendingFailedSave.sword);
    setActiveCore(null);
    restorePreparedCore(res.save);
    setPendingFailedSave(null);
    go("reveal");
  }, [go, pendingFailedSave, showError, sync, restorePreparedCore]);

  const handleCancelFailedPersist = useCallback(() => {
    setPendingFailedSave(null);
    setRecoveryAttempt(save.current.activeForgeAttempt || null);
    go("forgePrep");
  }, [go]);

  const handleDeliverCommission = useCallback(
    (commissionId: string, swordId: string): boolean => {
      const res = executeDeliverCommissionTransaction(save.current, commissionId, swordId);
      if (!res.success) {
        showError(res.error || "Falha na entrega da encomenda.");
        return false;
      }
      sync(res.save);
      playUpgradeChime();
      showFlash("Encomenda entregue e recompensa creditada.");
      return true;
    },
    [showError, showFlash, sync],
  );

  const handleRecycleScrap = useCallback((): boolean => {
    const res = executeRecycleScrapTransaction(save.current);
    if (!res.success) {
      showError(res.error || "Falha na reciclagem de sucata.");
      return false;
    }
    sync(res.save);
    playUpgradeChime();
    return true;
  }, [showError, sync]);

  const handleInstallComponent = useCallback(
    (swordId: string, componentId: string): boolean => {
      const res = executeComponentInstallTransaction(save.current, swordId, componentId, finished);
      if (!res.success) {
        showError(res.error || "Falha na montagem do componente.");
        return false;
      }
      sync(res.save);
      playUpgradeChime();
      if (res.payload && finished && finished.id === swordId) setFinished(res.payload);
      return true;
    },
    [finished, showError, sync],
  );

  const cancelForgeAndExit = useCallback(() => {
    inputRef.current.charging = false;
    const cancelRes = executeCancelForgeTransaction(save.current);
    if (!cancelRes.success) {
      showError(cancelRes.error || "Não foi possível gravar o cancelamento.");
      return;
    }
    save.current = cancelRes.save;
    sync(cancelRes.save);
    setActiveCore(null);
    setForgeAttempt(null);
    restorePreparedCore(cancelRes.save);
    setConfirmExitForge(false);
    go("forgePrep");
  }, [go, showError, sync, restorePreparedCore]);

  useEffect(() => {
    if (screen !== "forge") return;
    const down = (e: PointerEvent) => {
      if (forgeInputBlocked.current) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("button, input, a, label, summary, select, textarea, [contenteditable=true]")) return;
      e.preventDefault();
      setInputMode(e.pointerType === "touch" || e.pointerType === "pen" ? "touch" : "mouse");
      inputRef.current.charging = true;
    };
    const up = () => {
      inputRef.current.charging = false;
    };
    const keyDown = (e: KeyboardEvent) => {
      if (forgeInputBlocked.current) return;
      if ((e.target as HTMLElement | null)?.closest("button, input, select, textarea, a, summary, [contenteditable=true]")) return;
      setInputMode("keyboard");
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        inputRef.current.charging = true;
      }
      if (e.code === "KeyR" || e.key === "r" || e.key === "R") inputRef.current.reheat = true;
      if (e.code === "Digit1" || e.key === "1") inputRef.current.switchZone = "base";
      if (e.code === "Digit2" || e.key === "2") inputRef.current.switchZone = "mid";
      if (e.code === "Digit3" || e.key === "3") inputRef.current.switchZone = "tip";
      if (e.code === "KeyH" || e.key === "h" || e.key === "H") {
        const unlockedTools = inventory.unlockedTools || [];
        const availableHammers: import("./types").HammerType[] = ["standard"];
        if (unlockedTools.includes("hammer_precision")) availableHammers.push("precision");
        if (unlockedTools.includes("hammer_sledge")) availableHammers.push("sledge");
        const current = hud.activeHammer || "standard";
        const currentIdx = availableHammers.indexOf(current);
        inputRef.current.switchHammer = availableHammers[(currentIdx + 1) % availableHammers.length];
      }
    };
    const keyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        inputRef.current.charging = false;
      }
    };
    const currentInput = inputRef.current;
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      currentInput.charging = false;
    };
  }, [screen, hud.activeHammer, inventory.unlockedTools]);

  const toggleMute = () => {
    const next = !isMuted();
    setMuted(next);
    setMutedUi(next);
    persist({ muted: next });
    unlockAudio();
  };

  const toggleWeaponRenderMode = () => {
    const nextMode = weaponRenderMode === "legacy" ? "dna" : "legacy";
    setWeaponRenderMode(nextMode);
    setWeaponRenderModeState(nextMode);
  };

  const persistedAttempt = save.current.activeForgeAttempt;
  const activeAttempt = hasRecoverableForgeAttempt(save.current) ? persistedAttempt ?? null : null;
  const sectionTitle = WORKSHOP_SECTIONS.find((s) => s.id === (screen as WorkshopSection))?.title || "Oficina";
  const immersiveForge = screen === "forge";

  return (
    <>
      {immersiveForge ? (
        <div className="relative h-dvh overflow-hidden bg-bg">
          {images && forgeAttempt?.snapshot ? (
            <ForgeCanvas
              key={forgeKey}
              snapshot={forgeAttempt.snapshot}
              images={images}
              shake={save.current.shake}
              reducedMotion={reducedMotion}
              onHud={onHud}
              onFinished={onFinished}
              onCheckpoint={handleCheckpoint}
              inputRef={inputRef}
            />
          ) : (
            <div className="flex h-full items-center justify-center font-display text-muted">
              Acendendo o fogo da forja…
            </div>
          )}
          <ForgeHud
            hud={hud}
            steel={design.steel}
            onboarding={onboarding}
            inputMode={inputMode}
            reheating={reheating}
            onDismissGuidance={() => {
              const next = { ...onboarding, dismissed: true };
              if (persist({ forgeOnboarding: next }).ok) setOnboarding(next);
              else showError("Não foi possível guardar a dispensa. Tente novamente.");
            }}
            muted={muted}
            unlockedHammers={(() => {
              const unlocked: import("./types").HammerType[] = ["standard"];
              if (inventory.unlockedTools.includes("hammer_precision")) unlocked.push("precision");
              if (inventory.unlockedTools.includes("hammer_sledge")) unlocked.push("sledge");
              return unlocked;
            })()}
            onMute={toggleMute}
            onPull={() => {
              inputRef.current.action = true;
            }}
            onReheat={() => {
              inputRef.current.reheat = true;
            }}
            onSelectZone={(zone) => {
              inputRef.current.switchZone = zone;
            }}
            onSelectHammer={(hammer) => {
              inputRef.current.switchHammer = hammer;
            }}
            onQuit={() => setConfirmExitForge(true)}
          />
        </div>
      ) : screen === "reveal" && finished ? (
        <RevealScreen
          sword={finished}
          wallet={wallet}
          inventory={inventory}
          onUpgrade={handleUpgradeSword}
          onInstallComponent={handleInstallComponent}
          onClaimRewards={() => go("rewards")}
          brokenOffer={save.current.brokenRewardOffers?.find((offer) => offer.swordId === finished.id)?.rewards}
          soldBrokenReward={lastBrokenSale?.swordId === finished.id ? lastBrokenSale.gold : null}
          onSellBrokenReward={(rewards) => handleSellBrokenReward(rewards, finished)}
          onAgain={() => go("forgePrep")}
          onGallery={() => go("collection")}
          onTitle={() => go("forgePrep")}
        />
      ) : screen === "rewards" && finished ? (
        <RewardsScreen
          sword={finished}
          rewards={finished.pendingRewards || generateForgeRewards(finished, { forgeRunId: finished.forgeRunId })}
          onClaim={handleClaimRewards}
          onGallery={() => go("collection")}
          onAgain={() => go("forgePrep")}
        />
      ) : (
        <div className="flex h-dvh flex-col overflow-hidden bg-bg text-fg">
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border/70 bg-[#120d09] px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="font-display text-sm tracking-[0.16em] text-amber-300">FIOFORJA</span>
              <span className="truncate font-display text-[0.6rem] uppercase tracking-[0.16em] text-muted">
                {sectionTitle}
              </span>
            </div>
            <div
              aria-label="Carteira"
              className="flex shrink-0 items-center gap-1.5 text-[0.62rem] font-semibold tabular-nums text-[#e8dcc4]"
            >
              <span>🪙 {wallet.gold}</span>
              <span className="text-[#5b4a33]">·</span>
              {screen !== "forgePrep" ? <><span>💎 {wallet.rubies}</span><span className="text-[#5b4a33]">·</span><span>💠 {wallet.diamonds}</span></> : null}
              <button type="button" className="min-h-11 px-2 text-amber-200" aria-label="Oficina e perfil" onClick={() => go("home")}>⚙</button>
            </div>
          </header>

          <main className="relative min-h-0 flex-1 overflow-hidden">
            <div className="h-full overflow-y-auto overscroll-contain" hidden={screen !== "home"}>
              <WorkshopHome
                active={screen === "home"}
                swords={gallery}
                wallet={wallet}
                inventory={inventory}
                career={career}
                brokenRewardOffers={save.current.brokenRewardOffers}
                onSellBrokenReward={handleSellBrokenReward}
                commissions={save.current.commissions}
                activeAttempt={activeAttempt}
                onResumeAttempt={() => activeAttempt && resumeAttempt(activeAttempt)}
                onForge={() => go("forgePrep")}
                onCollection={() => go("collection")}
                onCraft={() => go("craft")}
                onShop={() => go("shop")}
                onPrepareCore={handlePrepareCore}
                onDeliverCommission={handleDeliverCommission}
                weaponRenderMode={weaponRenderMode}
                onToggleRenderer={toggleWeaponRenderMode}
                muted={muted}
                onToggleMute={toggleMute}
              />
            </div>

            <div className="h-full overflow-y-auto overscroll-contain" hidden={screen !== "collection"}>
              <CollectionScreen
                active={screen === "collection"}
                swords={gallery}
                inventory={inventory}
                wallet={wallet}
                career={career}
                onInstallComponent={handleInstallComponent}
                onToggleFavorite={handleToggleFavorite}
                onUpgrade={handleUpgradeSword}
                onPrepareCore={handlePrepareCore}
                onGoShop={() => go("shop")}
                onGoForge={() => go("forgePrep")}
              />
            </div>

            <div className="h-full" hidden={screen !== "forgePrep"}>
              <DirectForgeScreen
                design={design}
                onChange={changePreparation}
                onForge={startForge}
                inventory={inventory}
                career={career}
                gallery={gallery}
                activeCore={prepCore}
                coreUnavailable={coreUnavailable}
                onOpenShop={(articleId) => {
                  go("shop");
                  try {
                    window.history.pushState({ ...window.history.state, fioShopPanel: { kind: "product", id: articleId } }, "", window.location.href);
                  } catch { /* The shop remains accessible without history support. */ }
                }}
                onCancelCore={() => {
                  if (!persist({ preparedFusionCoreId: null }).ok) { showError("Não foi possível liberar a preparação do núcleo."); return; }
                  setPrepCore(null);
                  setCoreUnavailable(false);
                }}
                activeAttempt={activeAttempt}
                onResume={() => activeAttempt && resumeAttempt(activeAttempt)}
                onManageAttempt={() => activeAttempt && setRecoveryAttempt(activeAttempt)}
                onRecycleScrap={handleRecycleScrap}
              />
            </div>

            <div className="h-full overflow-y-auto overscroll-contain" hidden={screen !== "shop"}>
              <ShopScreen active={screen === "shop"} wallet={wallet} inventory={inventory} onPurchase={handleBuyArticle} onEquipTool={handleEquipTool} />
            </div>

            <div className="h-full overflow-y-auto overscroll-contain" hidden={screen !== "craft"}>
              <CraftScreen
                active={screen === "craft"}
                swords={gallery}
                inventory={inventory}
                wallet={wallet}
                onFuseSwords={handleApplySwordFusion}
                onFuseComponents={handleApplyComponentFusion}
                onPrepareCore={handlePrepareCore}
                onGoShop={() => go("shop")}
                onGoForge={() => go("forgePrep")}
              />
            </div>
          </main>

          <BottomNav
            active={(screen === "home" ? "forgePrep" : MAIN_SCREENS.includes(screen) ? screen : "forgePrep") as WorkshopSection}
            onNavigate={(next) => {
              if (screen !== next) go(next);
            }}
          />
        </div>
      )}

      {flash ? (
        <div
          role="status"
          className="pointer-events-none fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-md border border-emerald-600/60 bg-emerald-950/95 px-3.5 py-2 text-xs text-emerald-100 shadow-2xl"
        >
          {flash}
        </div>
      ) : null}

      {errorToast && (
        <div
          role="alert"
          className="fixed top-4 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-2.5 rounded-md border border-red-500/60 bg-red-950/95 px-4 py-2 font-display text-xs text-amber-200 shadow-2xl"
        >
          <span className="font-bold text-red-400">⚠️</span>
          <span>{errorToast}</span>
        </div>
      )}

      {confirmExitForge && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
          <div className="w-full max-w-sm space-y-3 rounded-xl border border-amber-600/60 bg-[#120e0a] p-5 text-center">
            <div className="text-3xl">⚒️</div>
            <h3 className="font-display text-base font-bold text-amber-300">Sair da bigorna?</h3>
            <p className="text-xs leading-relaxed text-slate-300">
              A tentativa está protegida no save. Se sair agora, a forja é cancelada: antes do primeiro golpe o
              lingote volta; depois dele, você recupera sucata e perde o material.
            </p>
            <div className="flex gap-2 pt-1">
              <Button
                className="flex-1 bg-amber-600 font-display text-xs font-bold text-slate-950 hover:bg-amber-500"
                onClick={() => {
                  setConfirmExitForge(false);
                  try {
                    window.history.pushState({ fioSection: "forge", fio: true }, "", "#forge");
                  } catch {
                    /* ignore */
                  }
                }}
              >
                Continuar martelando
              </Button>
              <Button variant="secondary" className="flex-1 text-xs" onClick={cancelForgeAndExit}>
                Sair e cancelar
              </Button>
            </div>
          </div>
        </div>
      )}

      {recoveryAttempt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
          <div className="w-full max-w-md space-y-4 rounded-xl border border-amber-600/60 bg-[#120e0a] p-6 text-center shadow-2xl">
            <button type="button" aria-label="Fechar opções da tentativa" className="float-right min-h-11 min-w-11 text-slate-200" onClick={() => setRecoveryAttempt(null)}>×</button>
            <div className="text-3xl">⚒️</div>
            <h3 className="font-display text-base font-bold text-amber-300">Forja em Andamento Detectada</h3>
            <p className="text-xs leading-relaxed text-slate-300">
              {recoveryAttempt.isTraining
                ? "Uma sessão de treinamento do aprendiz foi interrompida na bigorna."
                : `Existe uma tentativa ativa de forja (${recoveryAttempt.design.name || "Lâmina"}) com matéria-prima alocada.`}
            </p>
            <div className="space-y-1.5 rounded-lg border border-amber-900/40 bg-black/50 p-3 text-left font-sans text-xs text-slate-300">
              <div><strong className="text-amber-400">Projeto:</strong> {recoveryAttempt.design.name || "Customizado"}</div>
              <div><strong className="text-amber-400">Liga Metálica:</strong> {recoveryAttempt.design.steel}</div>
              <div><strong className="text-amber-400">Progresso:</strong> {recoveryAttempt.status === "ACTIVE" ? "Tarugo deformado (Em forjamento)" : "Preparada na Bigorna (Sem marteladas)"}</div>
              <div><strong className="text-amber-400">Marteladas registradas:</strong> {recoveryAttempt.strikesCount || 0}</div>
            </div>
            <p className="text-xs text-amber-200/80">
              {isForgeSnapshotValid(recoveryAttempt.snapshot)
                ? "A metalurgia é retomada do último ponto confirmado. Golpes são salvos imediatamente; aquecimento e carga podem recuar até 1 segundo."
                : "Esta tentativa antiga não possui checkpoint físico compatível. Cancele para aplicar a recuperação dos insumos, sem inventar novo progresso."}
            </p>
            <div className="flex gap-3 justify-center pt-2">
              <Button
                className="flex-1 bg-amber-600 font-display text-xs font-bold text-slate-950 hover:bg-amber-500"
                disabled={!isForgeSnapshotValid(recoveryAttempt.snapshot)}
                onClick={() => resumeAttempt(recoveryAttempt)}
              >
                Retomar ponto salvo
              </Button>
              <Button
                variant="secondary"
                className="flex-1 border-border font-display text-xs text-slate-400 hover:text-white"
                onClick={() => {
                  const res = executeCancelForgeTransaction(save.current, { strikesCount: recoveryAttempt.strikesCount });
                  if (res.success) {
                    sync(res.save);
                    if (res.payload?.refundedMaterial) {
                      showFlash("Tentativa cancelada: 100% dos insumos foram devolvidos ao inventário.");
                    } else if (res.payload?.scrapAwarded) {
                      showFlash("Tentativa cancelada: +1 sucata metálica recuperada.");
                    }
                    setRecoveryAttempt(null);
                  } else {
                    showError(res.error || "Não foi possível cancelar a tentativa.");
                  }
                }}
              >
                Cancelar / Abandonar
              </Button>
            </div>
          </div>
        </div>
      )}

      {pendingFailedSave && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-xl border border-red-500/60 bg-[#12080a] p-6 shadow-2xl">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-red-300">
              <span>⚠️</span> Falha de Gravação no Armazenamento
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              A lâmina forjada foi concluída, mas o navegador não conseguiu gravar o registro no armazenamento local.
            </p>
            <p className="mt-2 font-display text-xs text-amber-300/90">
              Seu núcleo, seus materiais e os atributos calculados da espada permanecem preservados em memória.
            </p>
            <div className="mt-5 flex gap-2.5">
              <Button
                className="flex-1 bg-amber-600 font-display text-xs font-bold text-black hover:bg-amber-500"
                onClick={handleRetryPersist}
              >
                🔄 Tentar Gravar Novamente
              </Button>
              <Button variant="secondary" className="flex-1 font-display text-xs" onClick={handleCancelFailedPersist}>
                Voltar
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
