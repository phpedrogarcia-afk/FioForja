import { useEffect, useRef, useState } from "react";
import { CANONICAL_PRESETS } from "../catalog";
import { evaluateBlueprintStatus } from "../blueprints";
import { findCanonicalMaterial, getMaterialStock, getRequiredMaterialForSteel } from "../materials";
import { BAZAAR_ARTICLES } from "../shop";
import { getPreparationBlocker } from "../preparation";
import { WeaponPreview } from "../components/WeaponPreview";
import { Button } from "@/components/ui/button";
import type { ActiveForgeAttempt, CareerStats, FinishedSword, FusionCore, PlayerInventory, SwordDesign } from "../types";

interface Props {
  design: SwordDesign;
  inventory: PlayerInventory;
  career: CareerStats;
  gallery: FinishedSword[];
  activeCore: FusionCore | null;
  coreUnavailable: boolean;
  activeAttempt: ActiveForgeAttempt | null;
  onChange: (next: SwordDesign) => boolean;
  onForge: (training?: boolean) => boolean;
  onResume: () => void;
  onManageAttempt: () => void;
  onOpenShop: (articleId: string) => void;
  onCancelCore: () => void;
  onRecycleScrap: () => boolean;
}

/** Preparation is a view of the existing transaction and catalog, not a new rules engine. */
export function DirectForgeScreen({ design, inventory, career, gallery, activeCore, coreUnavailable, activeAttempt, onChange, onForge, onResume, onManageAttempt, onOpenShop, onCancelCore, onRecycleScrap }: Props) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [reason, setReason] = useState("");
  const picker = useRef<HTMLDialogElement>(null);
  const closePicker = () => {
    setPickerOpen(false);
    if (window.history.state?.fioModal === 'swordPicker') window.history.back();
  };
  useEffect(() => {
    const element = picker.current;
    if (!element) return;
    if (pickerOpen && !element.open) element.showModal();
    if (!pickerOpen && element.open) element.close();
  }, [pickerOpen]);
  useEffect(() => {
    if (!pickerOpen) return;
    const onBack = () => setPickerOpen(false);
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, [pickerOpen]);
  const openPicker = () => {
    setReason("");
    try { window.history.pushState({ fio: true, fioSection: 'forgePrep', fioModal: 'swordPicker' }, '', '#forgePrep'); } catch { /* history can be unavailable */ }
    setPickerOpen(true);
  };

  const display = activeAttempt?.design || design;
  const material = getRequiredMaterialForSteel(design.steel);
  const materialArticle = BAZAAR_ARTICLES.find((article) => article.type === "material" && findCanonicalMaterial(article.id)?.key === material.key);
  const stock = getMaterialStock(inventory.materials, material.key);
  const blocker = getPreparationBlocker(design, inventory, career, gallery, activeCore);
  const ready = !coreUnavailable && !blocker && stock >= 1;
  const options = CANONICAL_PRESETS.map((preset) => {
    const status = evaluateBlueprintStatus(preset, inventory, career, gallery);
    const next = { ...preset.design, id: preset.id };
    const restriction = getPreparationBlocker(next, inventory, career, gallery);
    return { preset, status, next, restriction, unlocked: status.unlocked && !restriction };
  }).sort((a, b) => Number(b.unlocked) - Number(a.unlocked));

  return (
    <section aria-label="Forjar uma espada" className="relative flex h-full min-h-0 flex-col overflow-hidden bg-[#100d0b] text-[#f3e6ce]">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,rgba(145,72,23,0.35),transparent_58%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(20,13,9,0.58),rgba(13,10,8,0.86))]" style={{ backgroundImage: "linear-gradient(180deg,rgba(15,10,7,.76),rgba(15,10,7,.94)),url('/game/experimental/r4b-forge-bg.png')", backgroundSize: "cover", backgroundPosition: "center" }} />
      <div className="relative mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col px-4 pt-2 pb-2 landscape:flex-row landscape:items-stretch landscape:gap-4">
        <p className="shrink-0 text-center font-display text-[0.65rem] uppercase tracking-[0.2em] text-amber-300/80 landscape:hidden">Sua próxima espada</p>
        <figure className="min-h-0 flex-1 landscape:basis-1/2 landscape:flex-none" aria-label="Prévia da espada selecionada">
          <WeaponPreview sword={{ design: display, quality: 92 }} />
        </figure>
        <div className="shrink-0 text-center landscape:min-w-0 landscape:flex-1 landscape:self-center">
          <h1 className="font-display text-xl font-semibold leading-tight text-amber-100 sm:text-2xl">{display.name || "Sua espada"}</h1>
          <p role="status" className="mt-1 text-xs text-[#d4c5a6]">
            {activeAttempt ? "Forja interrompida · pronta para retomar" : coreUnavailable ? "Núcleo preparado indisponível. Libere-o ou escolha outro no Arsenal." : activeCore ? `Potencial ${activeCore.rarity} · resultado depende da forja` : blocker ? "Projeto bloqueado" : stock < 1 ? `Falta 1 ${material.name}.` : "Pronta para fabricar · resultado depende da forja"}
          </p>
          {!activeAttempt && blocker ? <p className="mt-1 text-xs text-amber-200">{blocker.error}</p> : null}
          <div className="mx-auto mt-2 flex w-full max-w-sm flex-col gap-1.5">
            <Button size="lg" className="min-h-12 w-full shadow-lg" disabled={!activeAttempt && !ready} onClick={() => activeAttempt ? onResume() : onForge(false)}>{activeAttempt ? "Retomar forja" : "Forjar agora"}</Button>
            {activeAttempt ? (
              <button type="button" className="min-h-10 text-xs text-amber-200 underline underline-offset-4" onClick={onManageAttempt}>Opções da tentativa</button>
            ) : (
              <div className="flex justify-center gap-5">
                <button type="button" className="min-h-10 text-sm text-amber-200 underline underline-offset-4" onClick={openPicker}>Trocar espada</button>
                {!activeCore && !coreUnavailable ? <button type="button" className="min-h-10 text-xs text-stone-300 underline underline-offset-4" onClick={() => onForge(true)}>Treinar</button> : null}
              </div>
            )}
            {!activeAttempt && stock < 1 && !blocker ? <div className="flex justify-center gap-4 text-xs">{materialArticle ? <button type="button" className="min-h-10 text-amber-200 underline" onClick={() => onOpenShop(materialArticle.id)}>Obter material na loja</button> : <span className="text-stone-300">Material não disponível na loja.</span>}{material.key === "iron_ingot" && (inventory.materials.scrap || 0) >= 2 ? <button type="button" className="min-h-10 text-amber-200 underline" onClick={onRecycleScrap}>Reciclar {Math.floor((inventory.materials.scrap || 0) / 2) * 2} sucatas</button> : null}</div> : null}
            {(activeCore || coreUnavailable) && !activeAttempt ? <button type="button" className="min-h-10 text-xs text-purple-200 underline" onClick={onCancelCore}>Liberar núcleo</button> : null}
          </div>
        </div>
      </div>
      <dialog ref={picker} aria-label="Escolher espada" onCancel={(event) => { event.preventDefault(); closePicker(); }} onClose={() => setPickerOpen(false)} className="m-auto max-h-[85dvh] w-[min(92vw,42rem)] rounded-xl border border-amber-800/70 bg-[#16110d] p-0 text-[#f3e6ce] shadow-2xl backdrop:bg-black/80">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-amber-900/50 bg-[#16110d] px-4 py-3">
          <h2 className="font-display text-lg text-amber-100">Escolher espada</h2>
          <button type="button" aria-label="Fechar seleção" className="min-h-11 min-w-11 text-xl" onClick={closePicker}>×</button>
        </div>
        {activeCore ? <div className="p-4 text-sm text-purple-200">A espada vem do núcleo selecionado. Libere-o para trocar o modelo.</div> : <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3">
          {options.map(({ preset, status, next, restriction, unlocked }) => (
            <button key={preset.id} type="button" className="rounded-lg border border-[#5c4630] bg-[#231b14] p-2 text-left focus-visible:outline-2 focus-visible:outline-amber-300" onClick={() => {
              if (!unlocked) { setReason(restriction?.error || status.requirementText); return; }
              if (onChange(next)) closePicker();
            }}>
              <div className="h-28 rounded bg-[#120e0b]"><WeaponPreview sword={{ design: next, quality: 92 }} /></div>
              <span className="mt-1 block font-display text-sm text-amber-100">{preset.design.name}</span>
              <span className="mt-1 block text-xs text-stone-300">{unlocked ? (status.hasMaterial ? "Projeto disponível" : "Falta material") : "Bloqueada · toque para ver"}</span>
            </button>
          ))}
        </div>}
        {reason ? <p role="status" className="sticky bottom-0 border-t border-amber-800 bg-[#26180e] p-3 text-sm text-amber-200">{reason}</p> : null}
      </dialog>
    </section>
  );
}
