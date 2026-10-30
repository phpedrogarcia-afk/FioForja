# AUD-01 — áudio sob controle

Base real: INT-01 `d629a1fe3db6206081f8f4f1ebb07ed837f14c5b`. Branch: `codex/audio-lifecycle-aud01`. A candidata anterior `ada92a3` mistura áudio, HUD e disponibilidade térmica; continua preservada e não é base desta missão. ECO-01, M04A e a integração visual Antigravity já pertencem à INT-01; DS02 e main não foram integradas.

## Causa reproduzida e inventário

O APK anterior 0.2.10 foi executado no AVD `FioForja_API36_APK`, em instância `-read-only` sem gravação de snapshot. O [baseline Android](evidence/android-baseline.json) mostra o AudioContext ainda `running`, ganho ativo e **9 → 116 fontes iniciadas** durante o percurso de 30 segundos fora do aplicativo. O código anterior retomava no evento de visibilidade, sem suspensão simétrica; startFire mantinha o timer de 280 ms.

A única fonte contínua é a ambiência procedural de fogo. Os 12 efeitos exportados são clang, whoosh, hiss, pull, crack, shatter, rune hum, coin jingle, upgrade chime, loot fanfare e os dois efeitos de fusão. ForgeCanvas aciona os efeitos físicos; GameApp aciona moedas, melhorias e loot; CraftScreen aciona fusão. Não foram encontrados música gravada, HTMLAudioElement, outros AudioContexts ou reprodutores na aplicação.

## Correção

Uma autoridade em `audio.ts` combina documento, página e atividade nativa. Autorização por gesto e mute também participam da decisão. Fontes ativas e agendadas são interrompidas, o timer é cancelado e novos efeitos são recusados quando inativos. Suspensão/retomada são idempotentes, assíncronas e serializadas. A preferência de silêncio continua no save atual. O binder centralizado remove listeners e trata registros nativos tardios. A ambiência anterior é preservada em primeiro plano.

Consulta Kev consultiva favoreceu serialização (0,3485; evidência insuficiente 0,3121). A decisão se apoia nas corridas reproduzidas nos testes, não na confiança do classificador.

`sim.ts`, ForgeCanvas, HUD, câmera, temperaturas, precisão, transações, checkpoints e save econômico têm diff vazio contra a base. As alterações de empacotamento limitam-se à versão e à identificação da candidata no script já existente, conservando o nome padrão dos candidatos INT-01.

## Verificação

- Unitários: nove testes agrupados cobrem contexto não inicializado, primeiro plano, ocultação, mute, cancelamento de efeito ativo, cinco ciclos, página encerrada/oculta, criação/retomada pendente, resume rejeitado, timers, cleanup e registro nativo tardio, bloqueio de fontes em background e retorno dos 12 efeitos. RED inicial: quatro falhas de ausência da API necessária; GREEN final incluído na suíte completa.
- Suíte completa: **542 descobertos, 535 PASS, 7 SKIP, 0 FAIL** (203 scripts: 196 PASS/7 SKIP; 339 TypeScript PASS). Os nove focais estão incluídos, não são somados novamente. [Log](evidence/tests.txt).
- Typecheck PASS. Lint geral: 0 erros/41 avisos; nenhum novo aviso no código de áudio. Build mobile e APK PASS; [log Android](evidence/apk-build.txt).
- Browser: Chromium/Edge com AudioContext real; cinco ciclos de eventos de visibilidade sintéticos, pagehide/pageshow e mute, mantendo um contexto. Não equivale a teste físico. [Evidência](evidence/browser.json).
- Android: [resultado e trajetória](evidence/android-candidate.json). Home por 30 segundos, retorno, cinco ciclos, mute, bloqueio/desbloqueio e fabricação. Contadores e tempo do contexto congelados em background; nenhum novo som iniciado após suspensão. Atualização **0.2.10/código 12 → 0.2.11/código 13**, sem desinstalar, preservou o save sintético byte por byte e a chave de controle. Forja manteve identidade e recursos.

### Limites e scars do ensaio

A inspeção WebView exigiu `noDefaults: true` no Playwright instalado; a tentativa inicial de configurar downloads não é suportada pela WebView. Os toques nativos passaram a incluir o deslocamento vertical da WebView. Os logs iniciais foram preservados.

A primeira comparação de upgrade foi feita enquanto o checkpoint ainda gravava; as únicas diferenças foram revision, elapsedTime e warp. A comparação estabilizada em background passou byte por byte. Uma medição inicial de fontes começava antes de a animação Home entregar a atividade inativa; passou a aguardar a suspensão efetiva. Um teste de bloqueio assumia 800 ms, mas o evento Android chegou depois. A espera por requestAnimationFrame também parava junto da página oculta; o harness agora consulta o contexto pelo host, sem depender de animação na página. A medição final confirma `mWakefulness=Asleep` e suspensão.

O getter AudioParam.gain.value reteve o último valor renderizado durante suspensão. Por isso não é critério válido de audibilidade com o contexto parado. A prova de 30 segundos foi congelada e reutilizada na continuação dos demais percursos do **mesmo APK**, sem fingir que foi um run único. [Observação original e falha de asserção](evidence/android-background-proof.json). O resultado comprova estados, fontes e continuidade no AVD; não inclui escuta humana nem medição acústica no Poco.

**POCO_AUDIO=NOT_PROVEN**. Nenhum dispositivo físico conectado. Não houve instalação no Poco nem substituição de FioForja-teste.apk. O AVD utiliza apenas dados sintéticos. A documentação antiga da INT-01 continua sendo evidência histórica; não foi reescrita como aprovação física.

## APK e continuidade

`C:\Users\phped\Documents\FioForja\APK\FioForja-AUD-01-v0.2.11.apk`

SHA-256: `1deb98bbcafbfdff600d70cac00b7cb42a22b65d03d6595e5882fb716f987d9b`. Package: `com.projetofio.fioforja`. Certificado SHA-256 igual ao APK anterior: `29896d7ad281e0f642a44d513b2b277a3e1723de2df0d796ea0eff1a8af195bc`. [Identidade](evidence/apk.json). BUILD-INFO declara corretamente base INT-01 e alterações AUD-01 ainda não commitadas no momento do build. O APK exato acima foi o objeto da verificação Android.

Scripts de recuperação: `node experiments/AUD-01/browser.mjs`; `node --experimental-strip-types experiments/AUD-01/android.mjs baseline` e `candidate`, somente em AVD descartável. A opção `--continue` reutiliza explicitamente a prova de upgrade/background congelada. Não executar esse harness no telefone do proprietário.

[Arquitetura atual e requisitos MUSIC-01](../../docs/specs/audio-lifecycle.md). Próximo passo: instalação desta candidata no Poco somente após autorização específica e teste de escuta/toque. Sem main, merge ou push.
