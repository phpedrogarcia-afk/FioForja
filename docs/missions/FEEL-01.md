# FEEL-01 — Impacto e excelência visual

**Snapshot:** 28/11/2026. Candidata local de navegador; código experimental não publicado nem integrado à `main`.

## Identidade

- **Branch local:** `codex/forge-feel-excellence-01`.
- **Commit de código:** `1c475dee457ed87ebe64b425d2f803fc04d73abb`.
- **Checkpoint documental local na branch de código:** `95fd6bddacc8dbef9a89956e0e7594189f4df762`.
- **Base:** FORGE-01 `4627720cf23f170755c69a479d594eb7ceb1c13d`.
- **Worktree:** `C:\Users\phped\Projetos\FioForja\worktree-forge-feel-excellence-01\FioForja`.
- **Provas completas:** `experiments/FEEL-01/README.md` e seus arquivos de evidência na branch local de código; não estão presentes nesta branch documental.

## Implementação e provas

O feedback distingue os quatro eventos reais do motor (`perfect`, `good`, `weak`, `hard`). Uma timeline somente visual sincroniza o clarão com o contato e permite apresentar o último golpe após a mudança física para têmpera, sem adiar persistência ou conclusão. A formação interpola estados reais de geometria, e o dano e o metal frio são informados conforme os dados existentes. A têmpera usa faixas **visuais**, sem alterar regras. A revelação utiliza raridade registrada; dados de raridade ausentes recebem apresentação neutra. A classificação legada de quebra por Q≤15 permanece apenas quando não existe estado estrutural explícito.

Os efeitos respeitam movimento reduzido. Não há mudança em simulação, economia, transações, save ou ciclo de áudio. O som do golpe continua disparado no evento físico, antes do contato visual agendado; a sincronização acústica percebida não foi medida nem aprovada. Uma comparação determinística com entradas idênticas observou os mesmos estados físicos, checkpoints, resultado, recompensas e transações com e sem os auxiliares visuais. **Limite:** essa comparação exercita os auxiliares, não o scheduler completo do Canvas.

- **Suíte:** 579 testes encontrados, 572 PASS / 7 SKIP / 0 FAIL; typecheck, build mobile e lint com zero erros / 41 avisos.
- **Navegador:** duas forjas completas em 360×800 e 392×819, com vídeos antes/depois; quatro resultados reais de golpe e três resultados reais de têmpera correlacionados aos dados persistidos. O teste usa gestos automatizados em viewport touch, não aparelho físico.
- **Contato:** em ensaio de quadro com relógio virtual, o sprite de contato e a legenda ocorreram no mesmo desenho; mediu-se distância de 1,86 px até a âncora aproximada da face do martelo. Não é validação humana de percepção.
- **Revelação:** fixtures sintéticas cobrem Comum, Rara, Lendária, Relíquia, raridade ausente, movimento reduzido e estados de quebra; não comprovam aquisição real dessas raridades.
- **Desempenho:** em um ensaio headless por tamanho, RAF p95 foi 18,2→16,9 ms em 360 e 18,1→16,9 ms em 392; custo síncrono de callback p95 foi 0,9→1,1 ms e 0,9→1,5 ms. Não é experimento controlado, nem mede conclusão da GPU ou FPS sustentado no Poco.

## Candidata e limites

APK separado `C:\Users\phped\Documents\FioForja\APK\FioForja-FEEL-01-v0.2.16.apk`, versionCode `18`, SHA-256 `68d4db624e35ee045b1bce3b4ecc71e89680ae172d86d62605f73b89b68ae4a3`. Package ID e certificado debug coincidem com a FORGE-01; o APK padrão foi preservado. **Android interativo, Poco e avaliação humana são NOT_PROVEN**; a candidata não foi instalada no aparelho.

Na baseline e candidata, com dois dedos sobrepostos, soltar o primeiro pode disparar o golpe enquanto o outro permanece pressionado: comportamento preexistente, não corrigido. O HUD passa à têmpera enquanto o contato visual final pode manter a bigorna por até ~380 ms; a entrada não é bloqueada. Sob rajadas extremas e baixa taxa de quadros, não foi demonstrado que toda a fila visual termine antes da revelação.

**Próximo passo:** avaliação independente e teste no Poco somente com autorização específica e proteção do save; não promover release antes do aceite físico. MUSIC-01 permanece frente separada.
