import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Flame, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WeaponPreview } from "../components/WeaponPreview";
import { Sheet } from "../components/Sheet";
import {
  fuseSwords,
  getFusionOdds,
  getSwordFusionCost,
  RANK_VALUE_TO_RARITY,
  RARITY_RANK_VALUES,
  swordFusionBlockReason,
  swordFusionSelectionIssue,
  type ComponentFusionOutcome,
  type SwordFusionOutcome,
} from "../fusion";
import { playFusionHum, playFusionSuccess } from "../audio";
import type { FinishedSword, FusionCore, PlayerInventory, PlayerWallet, RarityGrade } from "../types";

const RARITIES: RarityGrade[] = ["Comum", "Incomum", "Rara", "Épica", "Lendária", "Relíquia"];
const COLORS: Record<RarityGrade, string> = {
  Comum: "#cac5b8", Incomum: "#9ecf9a", Rara: "#93bdf0",
  Épica: "#c39bea", Lendária: "#f0c169", Relíquia: "#f39aa8",
};
type Panel = "picker" | "review" | null;

function Odds({ rarity, catalyst }: { rarity: RarityGrade; catalyst: boolean }) {
  const odds = getFusionOdds(rarity, "swords", catalyst);
  const rank = RARITY_RANK_VALUES[rarity];
  const entries = [
    { chance: odds.refined, grade: rarity, label: "Refinada" },
    { chance: odds.superior, grade: RANK_VALUE_TO_RARITY[Math.min(6, rank + 1)], label: "+1 grau" },
    { chance: odds.exceptional, grade: RANK_VALUE_TO_RARITY[Math.min(6, rank + 2)], label: "+2 graus" },
  ].filter((entry) => entry.chance > 0);
  return (
    <div className="flex gap-2" aria-label={catalyst ? "Chances com catalisador" : "Chances sem catalisador"}>
      {entries.map((entry) => (
        <div key={entry.label} className="min-w-0 flex-1 rounded-md border border-amber-900/60 bg-black/30 px-1 py-1.5 text-center">
          <p className="font-display text-base font-bold tabular-nums" style={{ color: COLORS[entry.grade] }}>{Math.round(entry.chance * 100)}%</p>
          <p className="text-[0.65rem] font-semibold text-amber-50">{entry.grade}</p>
          <p className="text-[0.58rem] text-stone-400">{entry.label}</p>
        </div>
      ))}
    </div>
  );
}

function CoreArt({ core, tier }: { core: FusionCore; tier: SwordFusionOutcome["tierJump"] }) {
  return (
    <div role="img" aria-label={`Núcleo de fusão ${core.rarity}`} className={`relative grid h-36 place-items-center ${tier !== "refined" ? "motion-safe:animate-[pulse_0.7s_ease-out_1]" : ""}`}>
      <div className={`absolute rounded-full blur-2xl ${tier === "exceptional" ? "size-48 opacity-75" : tier === "superior" ? "size-40 opacity-50" : "size-32 opacity-25"}`} style={{ background: `radial-gradient(circle, ${COLORS[core.rarity]}99, transparent 70%)` }} />
      {tier === "exceptional" ? <span aria-hidden className="absolute top-3 text-2xl tracking-[1rem] text-amber-200">✦ ✦ ✦</span> : null}
      <div className="relative grid h-16 w-32 -skew-x-12 rotate-[-14deg] place-items-center rounded border bg-gradient-to-br from-stone-300 via-stone-600 to-stone-900 shadow-[8px_10px_0_#302923]" style={{ borderColor: COLORS[core.rarity], color: COLORS[core.rarity] }}>
        <Flame size={24} />
      </div>
    </div>
  );
}

interface Props {
  active?: boolean;
  swords: FinishedSword[];
  inventory: PlayerInventory;
  wallet: PlayerWallet;
  onFuseSwords: (outcome: SwordFusionOutcome) => boolean;
  onFuseComponents: (outcome: ComponentFusionOutcome) => boolean;
  onPrepareCore: (core: FusionCore) => boolean;
  onGoShop: () => void;
  onGoForge: () => void;
}

/** A visual entry point to the existing sword-fusion transaction. */
export function CraftScreen({ active = true, swords, inventory, wallet, onFuseSwords, onPrepareCore, onGoForge }: Props) {
  const [ids, setIds] = useState<string[]>([]);
  const [useCatalyst, setUseCatalyst] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [outcome, setOutcome] = useState<SwordFusionOutcome | null>(null);
  const [error, setError] = useState("");
  const busy = useRef(false);

  const selected = ids.map((id) => swords.find((sword) => sword.id === id)).filter((sword): sword is FinishedSword => Boolean(sword));
  const rarity: RarityGrade = selected[0]?.rarity || "Comum";
  const cost = selected.length === 4 ? getSwordFusionCost(rarity) : null;
  const affordable = Boolean(cost && wallet.gold >= cost.gold && wallet.rubies >= cost.rubies);
  const issue = swordFusionSelectionIssue(selected);
  const catalysts = inventory.materials?.catalyst_astral || 0;
  const baseOdds = getFusionOdds(rarity, "swords", false);
  const boostedOdds = getFusionOdds(rarity, "swords", true);
  const catalystHelpful = baseOdds.refined !== boostedOdds.refined || baseOdds.superior !== boostedOdds.superior || baseOdds.exceptional !== boostedOdds.exceptional;
  const catalystActive = useCatalyst && catalysts > 0 && catalystHelpful;

  const groups = useMemo(() => RARITIES.map((grade) => {
    const seen = new Set<string>();
    const members = swords.filter((sword) => {
      if ((sword.rarity || "Comum") !== grade || seen.has(sword.id)) return false;
      seen.add(sword.id);
      return true;
    });
    return { grade, members, eligible: members.filter((sword) => !swordFusionBlockReason(sword)) };
  }).filter((group) => group.members.length > 0).sort((a, b) => Number(b.eligible.length >= 4) - Number(a.eligible.length >= 4)), [swords]);
  const bestGroup = [...groups].sort((a, b) => b.eligible.length - a.eligible.length)[0];
  const suggestedGroup = groups.find((group) => group.eligible.length >= 4);
  const cores = inventory.fusionCores || [];

  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const next = event.state?.fioFoundryPanel;
      setPanel(next === "picker" || next === "review" ? next : null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    if (catalysts < 1 || !catalystHelpful || selected.length === 0) setUseCatalyst(false);
  }, [catalysts, catalystHelpful, selected.length]);
  useEffect(() => {
    setIds((current) => current.filter((id) => swords.some((sword) => sword.id === id)));
  }, [swords]);

  const openPanel = (next: Exclude<Panel, null>) => {
    setError("");
    try { window.history.pushState({ ...window.history.state, fioSection: "craft", fio: true, fioFoundryPanel: next }, "", "#craft"); } catch { /* history unavailable */ }
    setPanel(next);
  };
  const closePanel = () => {
    if (window.history.state?.fioFoundryPanel) window.history.back();
    else setPanel(null);
  };
  const toggleSword = (sword: FinishedSword) => {
    setError("");
    if (ids.includes(sword.id)) { setIds((old) => old.filter((id) => id !== sword.id)); return; }
    if (swordFusionBlockReason(sword) || ids.length >= 4) return;
    if (selected.length && (sword.rarity || "Comum") !== rarity) return;
    setIds((old) => [...old, sword.id]);
  };
  const suggest = () => {
    if (!suggestedGroup) return;
    const choices = [...suggestedGroup.eligible].sort((a, b) => (a.quality ?? 0) - (b.quality ?? 0) || (a.value ?? 0) - (b.value ?? 0) || a.id.localeCompare(b.id));
    setIds(choices.slice(0, 4).map((sword) => sword.id));
    setError("");
  };
  const confirm = () => {
    if (busy.current) return;
    const currentIssue = swordFusionSelectionIssue(selected);
    if (currentIssue || !cost || !affordable) { setError(currentIssue || "Recursos insuficientes para a fundição."); return; }
    if (useCatalyst && !catalystActive) { setError("O catalisador selecionado não está disponível ou não altera as chances."); return; }
    busy.current = true;
    try {
      playFusionHum();
      const result = fuseSwords(selected, { useCatalyst: catalystActive });
      if (!onFuseSwords(result)) { setError("Esta tentativa não consumiu espadas. Atualize a seleção e tente novamente."); busy.current = false; return; }
      playFusionSuccess();
      setOutcome(result);
      setIds([]);
      setUseCatalyst(false);
      closePanel();
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível realizar a fundição.");
      busy.current = false;
    }
  };

  return (
    <main className="mx-auto w-full max-w-2xl space-y-2.5 px-3 pt-3 pb-6 text-[#f3e6ce]">
      <header className="flex items-center justify-between">
        <div><h1 className="font-display text-xl font-bold text-amber-100">Fundição</h1><p className="text-xs text-stone-300">Junte quatro espadas da mesma raridade.</p></div>
        <Flame className="text-amber-500" size={28} />
      </header>
      {error ? <p role="alert" className="rounded border border-red-700 bg-red-950/50 p-2 text-xs text-red-100">{error}</p> : null}
      {outcome ? (
        <section aria-label="Revelação do núcleo" className="space-y-3 rounded-xl border border-amber-700/60 bg-[#1b140f] p-4 text-center">
          <p className="font-display text-sm text-amber-300">{outcome.tierJump === "exceptional" ? "Dois graus acima!" : outcome.tierJump === "superior" ? "Um grau acima!" : "Núcleo refinado"}</p>
          <CoreArt core={outcome.resultCore} tier={outcome.tierJump} />
          <p className="font-bold" style={{ color: COLORS[outcome.resultCore.rarity] }}>{outcome.resultCore.rarity}</p>
          <h2 className="font-display text-lg font-bold text-amber-50">{outcome.resultCore.name}</h2>
          <p className="text-sm text-stone-300">O núcleo está guardado. Agora você precisa forjar a espada.</p>
          <Button size="lg" className="w-full" onClick={() => { if (onPrepareCore(outcome.resultCore)) { setOutcome(null); busy.current = false; } }}>Forjar agora <ArrowRight size={16} /></Button>
          <button type="button" className="min-h-11 text-sm text-amber-200 underline" onClick={() => { setOutcome(null); busy.current = false; }}>Guardar núcleo</button>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2" aria-label="Quatro espaços de espadas">
            {[0, 1, 2, 3].map((index) => {
              const sword = selected[index];
              return <div key={index} className="relative h-32 overflow-hidden rounded-lg border border-amber-900/70 bg-[radial-gradient(ellipse_at_50%_45%,#33251a,#100d0b)]">
                {sword ? <>
                  <div className="h-24"><WeaponPreview sword={sword} padded={false} /></div>
                  <button type="button" aria-label={`Remover ${sword.design.name}`} onClick={() => setIds((old) => old.filter((id) => id !== sword.id))} className="absolute top-0 right-0 grid size-10 place-items-center rounded-full bg-black/70 text-amber-100"><X size={16} /></button>
                  <div className="absolute inset-x-0 bottom-0 bg-black/85 px-2 py-1"><p className="truncate text-xs font-semibold">{sword.design.name}</p><p className="text-[0.6rem]" style={{ color: COLORS[sword.rarity || "Comum"] }}>{sword.rarity || "Comum"} · Q{sword.quality}</p></div>
                </> : <button type="button" aria-label={`Selecionar espada ${index + 1}`} className="flex h-full w-full flex-col items-center justify-center gap-1 text-xs text-amber-200" onClick={() => openPanel("picker")}><Plus size={24} /><span>Selecionar espada</span></button>}
              </div>;
            })}
          </div>
          {selected.length === 0 && suggestedGroup ? <button type="button" className="min-h-10 w-full text-xs text-amber-200 underline" onClick={suggest}>Sugerir 4 espadas <span className="text-stone-400">· menor qualidade primeiro</span></button> : null}
          {(!suggestedGroup && selected.length < 4) ? <div className="rounded border border-amber-900/50 bg-black/20 px-3 py-2 text-xs text-stone-300"><p>Você precisa de quatro espadas elegíveis da mesma raridade.</p>{bestGroup?.eligible.length ? <p>{bestGroup.eligible.length} de 4 {bestGroup.grade}.</p> : swords.length ? <p>Espadas protegidas, quebradas, de treino ou entregues não podem ser usadas.</p> : null}<button type="button" className="min-h-10 text-amber-200 underline" onClick={onGoForge}>Forjar mais espadas</button></div> : null}
          <section className="rounded-lg border border-amber-900/60 bg-[#1b140f]/90 p-2.5">
            <p className="mb-1 text-xs font-semibold text-amber-100">Possíveis núcleos</p>
            {selected.length ? <Odds rarity={rarity} catalyst={catalystActive} /> : <p className="text-xs text-stone-400">Escolha uma espada para ver as chances.</p>}
            <label className="mt-2 flex min-h-10 items-center gap-2 text-xs text-stone-200"><input type="checkbox" checked={catalystActive} disabled={!selected.length || catalysts < 1 || !catalystHelpful} onChange={(event) => setUseCatalyst(event.target.checked)} className="size-4 accent-amber-500" /> Melhorar chances · {catalysts} catalisador(es)</label>
            {selected.length && !catalystHelpful ? <p className="text-xs text-stone-400">Catalisador não altera chances nesta raridade.</p> : catalysts < 1 ? <p className="text-xs text-stone-400">Nenhum catalisador disponível.</p> : selected.length ? <p className="text-xs text-stone-400">Custo: 1 catalisador se ativado.</p> : null}
            {catalystActive ? <div className="mt-2"><p className="mb-1 text-xs text-stone-400">Sem catalisador</p><Odds rarity={rarity} catalyst={false} /></div> : null}
          </section>
          {cost ? <p className="text-center text-xs text-stone-300">Custo: {cost.gold} ouro · {cost.rubies} rubis{!affordable ? " · recursos insuficientes" : ""}</p> : null}
          <Button size="lg" className="w-full" disabled={Boolean(issue) || !affordable} onClick={() => openPanel("review")}>Fundir espadas ({selected.length}/4)</Button>
          {cores.length ? <section className="rounded-lg border border-amber-900/60 bg-[#1b140f] p-3"><h2 className="font-display text-sm text-amber-100">Espadas aguardando fabricação</h2><ul className="mt-1 space-y-1">{cores.map((core) => <li key={core.id} className="flex items-center justify-between gap-2 text-xs"><span className="min-w-0"><span className="block truncate">{core.name}</span><span style={{ color: COLORS[core.rarity] }}>{core.rarity}</span></span><button type="button" aria-label={`Forjar ${core.name}`} className="min-h-11 px-2 text-amber-200 underline" onClick={() => onPrepareCore(core)}>Forjar</button></li>)}</ul></section> : null}
        </>
      )}
      <Sheet open={active && panel === "picker"} onOpenChange={(open) => { if (!open) closePanel(); }} title="Escolha as doadoras" description="Espadas protegidas ou incompatíveis continuam no Arsenal." footer={<Button className="w-full" onClick={closePanel}>Usar seleção ({selected.length}/4)</Button>}>
        <div className="space-y-3">
          {groups.length === 0 ? <p className="text-sm text-stone-400">Ainda não há espadas no Arsenal.</p> : groups.map((group) => <section key={group.grade}><h3 className="mb-1 text-xs font-semibold" style={{ color: COLORS[group.grade] }}>{group.grade} · {group.eligible.length} elegíveis</h3><ul className="space-y-1">{group.members.map((sword) => {
            const picked = ids.includes(sword.id);
            const reason = swordFusionBlockReason(sword) || (!picked && selected.length > 0 && (sword.rarity || "Comum") !== rarity ? `Precisa ser ${rarity}` : "");
            return <li key={sword.id}><button type="button" aria-label={`${picked ? "Remover" : "Selecionar"} ${sword.design.name}`} aria-pressed={picked} disabled={!picked && (Boolean(reason) || selected.length >= 4)} onClick={() => toggleSword(sword)} className={`flex min-h-16 w-full items-center gap-2 rounded border p-1.5 text-left disabled:opacity-55 ${picked ? "border-amber-400 bg-amber-950/40" : "border-stone-700 bg-black/20"}`}><div className="h-14 w-12 shrink-0"><WeaponPreview sword={sword} padded={false} /></div><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{sword.design.name}</span><span className="block text-[0.65rem] text-stone-300">{group.grade} · Q{sword.quality}</span>{reason ? <span className="block text-[0.6rem] text-amber-300">{reason}</span> : null}</span><span className="text-xs text-amber-200">{picked ? "Remover" : "Escolher"}</span></button></li>;
          })}</ul></section>)}
        </div>
      </Sheet>
      <Sheet open={active && panel === "review"} onOpenChange={(open) => { if (!open) closePanel(); }} title="Confirmar as quatro doadoras" description="As quatro espadas serão consumidas definitivamente para criar um núcleo." footer={<div className="grid gap-1"><Button size="lg" className="w-full" disabled={Boolean(issue) || !affordable || (useCatalyst && !catalystActive)} onClick={confirm}>Confirmar fundição</Button><button type="button" className="min-h-10 text-sm text-amber-200 underline" onClick={closePanel}>Voltar</button></div>}>
        <ul className="space-y-1">{selected.map((sword) => <li key={sword.id} className="flex items-center gap-2 rounded border border-stone-700 bg-black/20 p-1"><div className="h-12 w-10"><WeaponPreview sword={sword} padded={false} /></div><span className="min-w-0 text-xs"><span className="block truncate">{sword.design.name}</span><span style={{ color: COLORS[sword.rarity || "Comum"] }}>{sword.rarity || "Comum"}</span></span></li>)}</ul>
        <p className="my-2 text-xs">Custo: {cost?.gold ?? 0} ouro · {cost?.rubies ?? 0} rubis{catalystActive ? " · 1 catalisador" : ""}</p>
        <Odds rarity={rarity} catalyst={catalystActive} />
        {error ? <p role="alert" className="mt-2 text-xs text-red-200">{error}</p> : null}
      </Sheet>
    </main>
  );
}
