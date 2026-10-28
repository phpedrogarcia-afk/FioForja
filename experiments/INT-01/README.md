# INT-01 — candidato integrado da Forja Viva

**Resultado geral: PARTIAL.** Integração e regressão web verificadas; validação Android incompleta e aceitação física/humana pendentes. Nenhum merge, push ou instalação no Poco.

## Identidade e base

- Repositório: `https://github.com/phpedrogarcia-afk/FioForja.git`.
- Branch: `codex/living-forge-integration-int01`.
- Base: ECO-01 `74b0065415f72b675bbd9b0242f6640842953dc4`, descendente da M04A `0f41576716723432d3754edc08bfe068eceabe35`. Preserva a decisão humana: quebra entrega duas sucatas; ouro somente ao vendê-las.
- Donor: `antigravity/living-forge-longrun-v1`, HEAD `5d2bd6473958b4ba0764fdfd7a7c27ee43a07c14`. Seus seis commits partem de `67ab141`; merge-base com ECO é `82a9fd3`. Foram aproveitados os dez arquivos de renderização/testes relevantes, incluindo o movimento anterior; não houve cherry-pick integral nem promoção da história do donor.
- Main local permanece `4a1cd01`; a main remota anteriormente observada `3ad7239` pertence a outra linha. Não foi escrita nem sincronizada nesta missão.
- DS02 permanece em `680f5688d9f1e3339a48d80c39f230728f98f02f`, sem arquivos incorporados.

## Auditoria e classificação

| Commit / mecanismo | Decisão | Correção ou limite |
|---|---|---|
| `1491a66` câmera, enquadramento | ADAPT | Transição exponencial preservada; ajustados enquadramento da têmpera, margem inicial e encaixe dos perfis longos. |
| `f46e63d` sombras e luz | ADAPT | Sombra/cast acompanham o comprimento real do tarugo; buffer de brasas preservado; instanciação React corrigida. |
| `46d0ad6` metalurgia | ADAPT | Textura/facetas/trincas recortadas pelo contorno real; contorno compartilhado com contato. O gradiente é visual, não uma nova física térmica. |
| `6ca700d` martelo e deflexão | ADAPT | Face acompanha a peça durante deflexão. Centro de cada zona vem da interseção das bordas reais, inclusive com empenamento. |
| `8acdbc2` impacto, vapor, água | ADAPT | Água, fogo e bolhas respeitam movimento reduzido. Som, ouro e hitstop permanecem no evento físico; a animação usa a zona capturada do golpe. |
| `5d2bd64` prova de desempenho | KEEP histórico; REJECT generalizações | 119 intervalos RAF em ~2s não provam estabilidade prolongada. “Zero alocações” é falso: há gradientes, strings e objetos no loop. |

Não alteramos simulação, economia, probabilidades, formato do save ou telas da M04A. [Hashes dos contratos preservados](evidence/preserved-contracts.json).

## Counterexamples e reparos

1. Faíscas e martelo usavam offsets diferentes em portrait; o ponto central também podia ficar além do tarugo de 117,8 unidades. [RED inicial](red.txt).
2. Aproximar a curva por uma fórmula empírica ainda errava uma lâmina longa empenada: contato fora da borda. [RED de empenamento](red-warp.txt). A solução usa literalmente o mesmo contorno que o renderer.
3. Deflexão movia a lâmina sem mover a face do martelo; água ignorava movimento reduzido. Os testes agora verificam essas propriedades. [GREEN](green.txt).
4. O slot de feedback atrasado perdia som de quebra/golpes rápidos e popup econômico. Esses efeitos voltaram ao evento físico canônico. Somente flash/faíscas decorativos aguardam a animação mais recente; golpes muito rápidos podem interromper a apresentação anterior, sem perder efeitos econômicos ou sonoros.
5. Trocar zona durante a descida movia o martelo para outra região. A zona visual fica retida durante aquela animação; a seleção física continua disponível para o próximo golpe.
6. A têmpera cortava a espada em paisagem; agora o perfil completo cabe no enquadramento verificado. A sombra antiga também extrapolava muito além do tarugo; seu comprimento foi corrigido após a matriz principal.

## Evidência executada

- Suíte completa: **533 encontrados, 526 PASS, 7 SKIP, 0 FAIL**. A base ECO tinha 513; os 20 adicionais cobrem os módulos visuais e as regressões desta integração. Nenhum teste da base removido ou desativado. [Log](tests-final.txt).
- O log `build-mobile-intermediate-failed.txt` preserva uma falha transitória de sintaxe na edição, já corrigida. O build mobile final aprovado está no início de [android-build.txt](android-build.txt); esse é o bundle conferido dentro do APK.
- Typecheck PASS; lint geral **0 erros / 41 avisos**, número preexistente, com o parâmetro legado `physicalProfile` ainda não consumido no desenho clássico. Build web e build mobile PASS.
- [90 registros da matriz/fluxos](evidence/checks.json): HUD M04A real em **360×800, 392×819, 1366×768 e 819×392**; primeiro calor, pronto, superaquecimento, repouso, carga, pós-golpe perfeito, frio, reaquecimento, têmpera e quebra. Fixtures produzidas por inputs reais de `stepSim` e checkpoints canônicos; não são saves do proprietário.
- Ciclo real por toque em navegador: oito golpes, reaquecimento, têmpera, uma espada, onboarding concluído e persistência após reload. Erro de gravação congela o checkpoint confirmado; retry salva o mesmo ponto e retoma.
- [288 contatos](evidence/render-checks.json) dentro do `Path2D` realmente pintado: oito perfis × quatro estados de forma × três empenamentos × três zonas. **64 enquadramentos** completos para os oito perfis em forja/têmpera e quatro viewports.
- [8 verificações adicionais](evidence/other-screens.json): preparação, coleção, inspeção e comparador em 360/392, clássico e Weapon DNA, com duas armas produzidas por simulação/transações reais. [Grade de perfis/componentes/runas e deformações](evidence/renderer-profiles.jpg).
- Pequenas provas adicionais, separadas da matriz principal: [sombra corrigida](evidence/checks-post-shadow.json) e [golpe ruim](evidence/checks-bad-strike.json).

As capturas estão em `evidence/`, com prefixos `before-`, `after-`, `live-`, `preparation-`, `collection-`, `inspection-` e `comparison-`. JPEG mantém a resolução original; PNGs originais estão no diretório local ignorado `APK/INT-01-raw-evidence`. As capturas de fixture chamadas “perfect” representam recuperação após um golpe real perfeito; a captura `live-impact-392` é uma amostra temporizada da interação ao vivo, não prova de todos os frames do contato.

## Comparação visual

| Base ECO-01 | Candidato |
|---|---|
| ![Antes 392](evidence/before-rest-392x819.jpg) | ![Depois 392](evidence/after-rest-392x819.jpg) |

![Têmpera em paisagem](evidence/after-quench-819x392.jpg)

A bigorna e a peça ficam desobstruídas em repouso nas amostras verificadas. A nova pose mantém parte do martelo no canto superior; sua sensação de peso/presença exige avaliação humana. Sem declaração de aprovação artística.

## Desempenho — observação de navegador

Dois segmentos ativos por build, com aproximadamente **60s** totais: golpes, partículas, reaquecimento/transição/têmpera quando alcançada e nova atividade contínua na fornalha. Mesmo desktop/Edge headless/viewport 392×819; a execução coexistiu parcialmente com trabalho Android, portanto não é experimento controlado de causalidade.

| Métrica (ms) | ECO baseline P95 / P99 | Integrado P95 / P99 |
|---|---:|---:|
| Intervalo RAF | 16,9 / 16,9 | 16,9 / 16,9 |
| Callback síncrono | 0,6 / 0,9 | 0,7 / 1,1 |
| Submissão Canvas dentro de save/restore externo | 0,4 / 0,6 | 0,5 / 0,8 |

3.550/3.548 intervalos RAF; máximos 33,4/33,5ms. Submissão Canvas não mede conclusão na GPU. Heap antes/depois com GC cruza reload e não prova ausência de vazamento. A medição antecede apenas a redução do comprimento da sombra/cast; essa alteração final teve verificação visual específica, sem repetir o benchmark completo. **Não alegamos melhoria de desempenho, zero alocações ou 60 FPS sustentados no Poco.**

## Android e entrega

- APK final experimental: **0.2.10 / versionCode 12**, **12.138.981 bytes**.
- SHA-256: `dc560b23f241d6eb3e01e881c809ddb74bbc130318b07f5078d45de46b1e029f`.
- Caminho habitual: `C:\Users\phped\Documents\FioForja\APK\FioForja-INT-01-v0.2.10.apk`.
- API mínima 24, alvo 36; assinatura debug validada e assets offline conferidos pelo empacotador existente. Nenhuma nova dependência.
- `npm.cmd run apk -- --candidate-only` exporta somente APK/relatório com nomes experimentais; preserva `FioForja-teste.apk`, seu relatório e instruções habituais.
- APK padrão 0.2.8 preservado: SHA-256 `e4968b73915769e4aa1b1fe63932bf70d848fdbb16a0f8307424f7f5294b404f`.
- [Android PARTIAL](evidence/android-checks.json): AVD iniciou, atualização 0.2.2→candidato preliminar 0.2.10 retornou Success e MainActivity abriu. O emulador desapareceu durante navegação via WebView/CDP, encerrando a prova. Causa UNKNOWN; não atribuída ao jogo sem evidência. O APK final, com ajuste da sombra, foi compilado depois e não foi executado no AVD.
- **Poco: NOT_TESTED.** Nenhuma instalação, desinstalação, limpeza ou alteração de dados no aparelho.
- APK foi produzido a partir do working tree verificado sobre ECO, antes do commit local final; BUILD-INFO registra alterações não commitadas. O [manifesto de fontes/bundle](evidence/build-manifest.json) permite conferir sua correspondência com o código preservado; não alegar build de HEAD limpo.

## Limites e próxima decisão

Aceitação humana, áudio/peso sentidos no aparelho, áreas seguras e Voltar físico Android, ciclo nativo completo, sessões realmente prolongadas e consumo/alocações no Poco continuam NOT_PROVEN. Não há prova de confiabilidade de longo prazo por um ciclo bem-sucedido.

Menor próximo passo: autorizar especificamente a instalação desta candidata no Poco para comparação com a 0.2.8, preservando dados e versão anterior. Main, publicação e balanceamento DS02 continuam fora do escopo.

## Reprodução

- `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run build:dev`, `npm.cmd run build:mobile`.
- `node --experimental-strip-types experiments/INT-01/verify.mjs` (requer baseline ECO com bundle mobile e Edge; somente saves sintéticos).
- `node --experimental-strip-types experiments/INT-01/render-check.mjs` e `other-screens.mjs`.
- `node experiments/INT-01/compact-images.mjs` para compactar novas capturas, mantendo PNGs locais.
- `npm.cmd run apk -- --candidate-only`; não instalar no aparelho sem autorização da candidata.

**STOP: INT-01 encerrada; nenhuma outra missão iniciada.**
