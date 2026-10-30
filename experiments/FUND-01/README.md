# FUND-01 — Fundição direta

**Estado:** candidata isolada sobre UX-RESET-01 `750e320e9559cbc0c4f3c1b410fb18669dc2f8af`. A [direção de produto](../../docs/DECISIONS.md) foi aprovada; avaliação humana no Poco e integração à main permanecem pendentes.

## Experiência

A Fundição reúne quatro espadas elegíveis da mesma raridade em espaços com o renderizador real. O seletor agrupa as armas por raridade e informa restrições; a sugestão opcional escolhe deterministicamente as quatro elegíveis de menor qualidade, desempata por valor e ID, e pode ser modificada antes de confirmar. Para uma coleção insuficiente, a tela informa o progresso por raridade e oferece acesso à Forja.

As chances e os custos vêm de `getFusionOdds` e `getSwordFusionCost`. O catalisador é opcional e, quando selecionado, apresenta as chances sem e com ele; na Relíquia, é desativado porque não muda as probabilidades. A confirmação lista as quatro doadoras, custos e resultados e avisa sobre o consumo. Só o clique final sorteia e chama a transação existente; a revelação apresenta o núcleo já gravado, oferece a preparação na Forja e não desaparece se a preparação falhar. Núcleos antigos continuam acessíveis. O sistema interno e os dados de fusão de componentes foram preservados, embora a modalidade não apareça mais na Fundição.

## Evidências

- Comparação em [360×800 antes](evidence/baseline-360x800.png) / [depois](evidence/candidate-360x800.png) e [392×819 antes](evidence/baseline-392x819.png) / [depois](evidence/candidate-392x819.png). Também foram capturados [paisagem](evidence/candidate-819x392.png) e [desktop](evidence/candidate-1366x768.png).
- Com quatro doadoras sintéticas disponíveis, a abertura tinha 12 controles com alguma parte visível e uma região rolável; a candidata tinha 11 controles e nenhuma rolagem no retrato. Essa contagem inclui a navegação global e controles parcialmente visíveis; não é medida de compreensão humana. Em paisagem há rolagem.
- Seleção manual exige oito toques desde abrir o seletor até confirmar, no cenário de quatro armas imediatamente visíveis; a sugestão opcional reduz a seleção a um toque, mantendo a revisão e a confirmação. [Seleção](evidence/selection-392x819.png), [confirmação](evidence/confirmation-392x819.png) e [revelação](evidence/reveal-392x819.png).
- [13 cenários de navegador](evidence/scenarios.json) passaram, incluindo probabilidades, catalisador, cancelamento, clique duplo, bloqueios, erro de gravação, núcleo antigo e preparação. Sete testes transacionais adicionais cobrem revalidação de doadoras/recursos, persistência, replay, componentes legados e ciclo do núcleo até a conclusão.
- Suíte: 553 testes, 546 PASS e 7 SKIP; typecheck PASS; lint 0 erros e 41 avisos. [Testes](evidence/tests.log) e [lint](evidence/lint.log).

## Limites

O motor bloqueia armas favoritas, de treino, quebradas e marcadas como entregues em encomenda. Não foi identificado um estado persistente para reservar uma arma para uma encomenda **antes** da entrega; essa capacidade não é comprovada. O núcleo permanece no inventário até a conclusão da tentativa, inclusive durante preparação e abandono; a conclusão também o consome se a lâmina quebrar. Nenhuma alteração foi feita no motor de fusão, nas transações, simulação, economia ou probabilidades.

O APK candidato debug `0.2.13`, versionCode `15`, SHA-256 `c286454b5ed5acebcd20c285c8b05edc5c57fa1ba03d6b64ccc20defed90b0bd`, foi gerado separadamente, com certificado igual ao de UX-RESET-01. [Build](evidence/apk-build.log). No AVD, a atualização sobre a versão anterior preservou um save sintético byte a byte e a ausência de rede foi observada; o emulador caiu antes da verificação de toque. O Windows registrou [falhas do processo](evidence/emulator-crashes.json) `qemu-system-x86_64-headless.exe` com exceção `0xc0000005`; a causa raiz é desconhecida. Uma tentativa com configuração diferente também terminou com o AVD desconectado. [Resultado inicial](evidence/android.json) e [tentativa adicional](evidence/android-retry.json). **Android PARTIAL:** o percurso de toque/Voltar e o funcionamento offline do fluxo não foram comprovados. A avaliação visual e o toque físico no Poco permanecem **NOT_PROVEN**; a candidata não foi instalada no aparelho.
