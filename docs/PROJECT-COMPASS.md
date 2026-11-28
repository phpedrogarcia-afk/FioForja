# FioForja — Bússola Viva

> **Fonte de orientação e direção.** Para resultado de testes e histórico, veja [Estado](PROJECT-STATE.md); para autoridade de produto, [Decisões](DECISIONS.md); para regras invioláveis, [Invariantes](INVARIANTS.md). Esta Bússola não duplica esses contratos.
>
> **Snapshot de orientação: 28/11/2026.** Os commits e status abaixo são o último estado verificado, **não** uma promessa de atualização automática. Rode `node scripts/fioforja-compass.mjs status` e consulte o Git antes de agir.

## 1. O que é e para quem é

FioForja é um jogo de forjar, conquistar, fundir e colecionar espadas, pensado primeiro para **Android com toque** (Poco M3 Pro 5G como aparelho de validação) e executável também no navegador. Stack: React 19, TypeScript, Vite, Canvas 2D e Capacitor; progresso mantido em save local. Não é serviço comercial, ERP de oficina ou simples gerenciador de itens.

**Promessa:** abrir, admirar uma espada, fabricar com poucos controles, perceber a precisão do martelo, receber uma arma individual e perseguir modelos especiais.

**Identidade:** THE WEAPON IS THE HERO. THE PLAYER FORGES THE TROPHY.

**Direção aprovada:** MENOS ESCOLHAS, MAIS JOGO. Complexidade deve trabalhar internamente; o jogador não deve precisar entender um sistema para encontrar diversão.

## 2. Experiência-alvo (o que existe versus o que falta)

| Experiência | Direção aprovada | Estado da implementação |
|---|---|---|
| Entrada | Espada grande e ação **Forjar agora** | UX-RESET-01 em branch experimental |
| Navegação | **Forjar · Arsenal · Fundição · Loja** | UX-RESET-01 candidata |
| Espadas | Modelos originais predefinidos com identidade, requisitos e material; **cabo e runas** como personalização intuitiva | Oito presets e preparação direta implementados; refino de cabos/runas pendente |
| Fundição | **4 espadas elegíveis da mesma raridade → sorteio → núcleo → forja manual** | FUND-01 candidata; componente/Craft retirado da vitrine, legado preservado |
| Loja | Três benefícios verdadeiros: precisão, material para outra forja, catalisador | **SHOP-01 implementada em branch local** `f7d46b7`; web PASS, Android/Poco NOT_PROVEN |
| Forja física | Martelo/precisão e têmpera significativos; aquecimento/reaquecimento automáticos para reduzir atrito | Forja Viva integrada; **automação do calor NÃO implementada** |
| Feedback | Golpes excelentes e espadas extraordinárias visíveis/sonoros, sem falsificar resultado | Efeitos visuais existentes; FEEL-01 futuro |
| Som | Áudio para ao minimizar; trilha original memorável e offline | AUD-01 validou suspensão em emulador; **música original ainda não existe** |
| Economia | Raridades valiosas; material raro precisa oferecer vantagens reais; sem farm trivial | DS01/DS02 investigaram; ajustes NÃO aprovados/implantados |

A raridade da espada e sua **qualidade física (Q0–100)** são diferentes. Preservar habilidade real: a Fundição não concede espada concluída. Nenhum efeito visual pode alterar a simulação, salvar ou duplicar recompensa.

## 3. Onde estamos — trilha verificável

**Linha integrada experimental de produto (não é `main`):**
M04A `0f41576` → ECO-01 `74b0065` → INT-01 `d629a1f` → AUD-01 `b11c985` → UX-RESET-01 `750e320` → FUND-01 `fb11471` → **SHOP-01 `f7d46b7` (LOCAL; não integrada à main)**.

- **FUND-01:** branch `codex/foundry-simplification-fund01`, worktree `%USERPROFILE%\.codex\worktrees\foundry-simplification-fund01\FioForja`; 546 PASS/7 SKIP, 13 cenários de navegador; Android parcial (emulador interrompido). APK candidato `FioForja-FUND-01-v0.2.13.apk`, versionCode 15. **Poco não recebeu essa candidata.**
- **SHOP-01 (candidata web pronta; dispositivo pendente):** branch **local** `codex/shop-essential-direct-v1`, HEAD `f7d46b77df68bfd3be3026cd79c0284153842987`, base FUND-01. Worktree limpa após commit. Três benefícios reais, compras contextuais sem automatismo, nove cenários browser PASS, suíte **552 PASS/7 SKIP/0 FAIL**, typecheck PASS, lint 0 erros/41 avisos, build Android PASS. APK experimental `FioForja-SHOP-01-v0.2.14.apk` (código 16), certificado igual ao anterior; **não instalado no Poco**, sem teste Android interativo porque `adb devices` estava vazio. Evidência completa em `experiments/SHOP-01/README.md` **na branch SHOP local**; mais rolagem em paisagem é limitação conhecida.
- **Forja Viva do Antigravity:** `antigravity/living-forge-longrun-v1`, `5d2bd64`; incorporada seletivamente na INT-01. Desempenho real sustentado no Poco NÃO comprovado.
- **DeepSeek:** `deepseek/progression-economy-lab-v1` `2569064`, `deepseek/economy-alternatives-ds02` `680f568`. Laboratórios experimentais; não implantar probabilidades, A1/B1/pity sem decisão e testes independentes.
- **`main`:** linha histórica não integrada ao candidato mobile recente. O checkout `%USERPROFILE%\Projetos\FioForja\FioForja` está numa branch Antigravity antiga; não tratar como ponto de partida atual.
- **Validação humana:** efeitos e usabilidade de FUND/SHOP, aquecimento e música no Poco permanecem pendentes. Testes de navegador e emulador NÃO os substituem.

Os detalhes, hashes e limitações pertencem aos relatórios `experiments/<MISSÃO>/README.md` e ao [Estado](PROJECT-STATE.md), não a resumos de conversas.

## 4. Para onde vamos (ordem racional; revisar conforme prova)

1. **SHOP-01 — KEEP / ANDROID PENDENTE:** implementação e commit local concluídos; não refazer Loja. Validar no Poco mediante autorização e ajustar apenas regressões observadas.
2. **POCO — ACEITE:** instalar por cima somente após autorização específica e backup, observar toque, legibilidade, forja completa, Fundição/Loja, áudio e preservação do save.
3. **FORGE-01 — CALOR INTUITIVO:** automatizar aquecimento e reaquecimento **sem eliminar habilidade** nem regalar bônus; revalidar simulador, checkpoints e qualidade.
4. **FEEL-01 — IMPACTO:** golpes excelentes, formação e acabamento legíveis; feedback e movimento proporcionais à qualidade real, com `reducedMotion`.
5. **MUSIC-01 — IDENTIDADE:** trilhas **originais**, memoráveis, offline, com volume e ciclo de vida corretos; sem copiar Gunbound.
6. **BALANCE — PROVAS:** reavaliar economia/Relíquias com DS02, validar perfis e efeitos adversos antes de alterar regras.
7. **RELEASE:** integração seletiva, regressões, revisão independente e prova física; só então publicação autorizada.

Reordene se uma falha comprovada bloquear segurança/progresso. Não abra cinco frentes disputando os mesmos arquivos.

## 5. Mapa do código e caminhos de decisão

| Precisa mexer em… | Fonte/limite |
|---|---|
| Tela/fluxo | `src/game/GameApp.tsx`, `src/game/screens/` — UI não reimplementa regras |
| Abertura / preparação | `WorkshopHome.tsx`, `DesignScreen.tsx`, presets e `blueprints.ts` |
| Fundição | `src/game/fusion.ts`, `CraftScreen.tsx`, `transactions.ts` — UI mostra chances reais do motor |
| Loja | `src/game/shop.ts`, `ShopScreen.tsx`, `transactions.ts` — preço/ID validados no motor |
| Física/temperatura/qualidade | `src/game/sim.ts` — simulação autoritativa, não Canvas |
| Arte, martelo, efeitos | `src/game/ForgeCanvas.tsx`, `swordDraw.ts`, `visuals/` — obedecem snapshots |
| Áudio | `src/game/audio.ts` + ciclo de vida `GameApp.tsx` — sem sons em background |
| Persistência, carreira e inventário | `src/game/save.ts`, `transactions.ts`, `types.ts` — compatibilidade com save v5 |
| Progressão/economia | `materials.ts`, `blueprints.ts`, `loot.ts`, `commissions.ts` |
| Experimentos/provas | `experiments/` — testes/capturas não substituem aceitação humana |
| Invariantes e direção | `docs/CONSTITUTION.md`, `docs/INVARIANTS.md`, `docs/DECISIONS.md` |
| Estado e histórico | `docs/PROJECT-STATE.md`, `docs/AI-START-HERE.md`, `docs/HANDOFF-CODEX.md` |

**Não confundir documentação histórica com estado atual:** o `README.md` antigo ainda descreve escolhas extensas, substituídas pela direção UX-RESET; consultar a Bússola e o código efetivo.

## 6. Agentes, FioOS e evidências

- **Chat de coordenação:** escolhe prioridades, audita provas, confronta relatórios e evita sobreposição; não declara missão concluída por intenção.
- **Codex:** implementação e integração em worktree isolado, testes e APK candidato. Nenhum merge/push automático.
- **Antigravity:** artes/cena/performance, fronteira de arquivo explícita; sua entrega visual foi integrada na INT-01.
- **DeepSeek Harness:** simulações adversariais de economia em laboratório, sem alterar produção sem aprovação.
- **OpenMausBot:** app local instalado, mas bot dedicado FioForja/engine Codex **NÃO confirmado**; tentativa de criação via API retornou 403 (não contornar). Não confundir missão salva em disco com execução agendada.
- **ProjetoFio/FioOS:** `%USERPROFILE%\Projetos\FioOS\fio.cmd conectar RAIZ_EXATA --resumo` prepara handoff verificado; o comando não libera escrita/publicação. Skill `%USERPROFILE%\Projetos\FioBase\Fiobase\skills\fiobase-bootstrap\SKILL.md`.
- **Remote Desktop Commander + ContextBridge:** em chat mobile/web usar `%LOCALAPPDATA%\ContextBridge\bridge.mjs` para logs volumosos; preservar evidências originais e recuperar por ID. V3 nativo só se aparecer como ferramenta real.

**Missão/estado operativo no Oliveira:** `%USERPROFILE%\Projetos\FioForja\codex-artifacts\FIOFORJA-OPERATIONS-20261128\MISSION.md` e `STATE.md`. São handoffs locais; não substituir contratos do repositório nem assumir disponibilidade fora do computador.

## 7. Protocolo da Bússola Viva — obrigatório após missões

1. **Orientar:** leia `AGENTS.md`, esta Bússola, o topo de `PROJECT-STATE.md` e a decisão aplicável. Expanda só o que a tarefa exigir.
2. **Verificar ao vivo:** `node scripts/fioforja-compass.mjs status` + `git status`, `git worktree list`; identifique branch, HEAD, dirty e agente dono. Documentos/sumários não substituem runtime.
3. **Executar:** baseline → mudança mínima → testes e evidência, no **próprio worktree**; não tocar em outro agente ou saves. Não promover `PARTIAL` a `PASS`.
4. **Atualizar:** para cada resultado material, acrescentar **checkpoint** ao topo de `docs/PROJECT-STATE.md` com missão, branch/HEAD, PASS/PARTIAL/BLOCKED/NOT_PROVEN, evidência, riscos e próximo passo. Pode usar `node scripts/fioforja-compass.mjs checkpoint --mission MISSÃO --status PARTIAL --evidence experiments/MISSÃO/README.md --summary "..." --next "..."`. Exige arquivo de evidência existente; registra checkpoint, **não** executa testes, não comita nem publica. Quem altera o código deve fazer commit de seu checkpoint junto à missão.
5. **Atualizar direção apenas quando mudar:** `docs/DECISIONS.md` para decisão humana, esta Bússola para mapa/prioridade, `docs/PROJECT-STATE.md` para execução. Sem inventar estado; use FACT / INFERENCE / UNKNOWN / NOT_PROVEN e cite evidência.
6. **Consolidar:** coordenador valida e transporta seletivamente checkpoints aprovados para o branch de documentação e, futuramente, `main` com autorização. **Git não sincroniza automaticamente documentos entre worktrees**; se a Bússola ficar desatualizada, prefira Git/evidência e corrija o snapshot.

## 8. Regras inegociáveis e prova

- Save, inventário, ouro, núcleos, assinaturas Android e dados existentes: **não destruir**. Mudar save exige migração testada. Consumir recursos e recompensar sempre por transações seguras/idempotentes.
- Quatro espadas elegíveis da **mesma raridade**, confirmação explícita, núcleo só vira arma após forjamento. Não explorar quebra, treinamento ou falhas de persistência.
- `main` intocada sem autorização. Branch experimental separada, commits rastreáveis, sem sobrescrever changeset não commitado; `git push`, merge e instalação física exigem autorização própria.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run build:mobile`, testes de navegador e Android conforme impacto. Reportar escopo exato e SKIP, não só "tudo passou".
- Para qualquer afirmação de eficiência ou diversão, medir antes/depois; 120 frames no navegador não provam FPS sustentado no Poco; 1 jornada simulada não prova retenção.

**Próximo passo comprovado em 28/11/2026:** SHOP-01 em commit local `f7d46b7` e APK candidato 0.2.14; testar em Android/Poco com autorização, depois FORGE-01 (calor intuitivo). O fluxo de atualização acima mantém orientação durável **se cada missão efetivamente o executar**.
