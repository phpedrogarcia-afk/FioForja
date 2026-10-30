# Ciclo de vida sonoro — AUD-01

Estado: candidato local sobre INT-01 `d629a1f`; evidência Android em emulador, Poco pendente. [Relatório e limites](../../experiments/AUD-01/README.md).

## Implementação atual

`src/game/audio.ts` é a única autoridade de reprodução. Há um AudioContext criado no primeiro gesto legítimo em primeiro plano. O ganho master contém dois canais: efeitos (`sfx`, ganho 0,85) e ambiência (`amb`, ganho 0,22). A preferência persistida de silêncio continua sendo `muted`, no save existente.

A ambiência é ruído procedural de fogo, gerado a cada 280 ms. Não há música gravada, HTMLAudioElement nem biblioteca adicional de reprodução. Os efeitos existentes representam martelo, movimento, têmpera, retirada da peça, trinca, quebra, runa, moedas, melhoria, revelação de loot e fusão.

`bindAudioLifecycle` possui os listeners de visibilidade, pagehide/pageshow e, no Android, appStateChange. Um sinal visível nunca sobrepõe outro sinal inativo. A remoção cobre inclusive o caso de registro nativo que termina depois do cleanup. Uma nova vinculação remove a anterior.

O áudio só fica elegível quando há autorização por gesto, todas as fontes indicam atividade e mute está desativado. Ocultar ou silenciar zera o ganho solicitado, cancela a próxima amostra ambiente e interrompe fontes ativas/agendadas. Todas as entradas de efeitos recusam a criação de fontes fora desse estado. As transições assíncronas do contexto são serializadas e reavaliam o estado desejado após cada conclusão. Uma rejeição de resume é contida, mantendo silêncio; o próximo gesto legítimo permite nova tentativa.

O relógio, os checkpoints e as regras físicas da forja não pertencem a esta autoridade e não foram alterados. A atualização do APK conserva o package ID e a assinatura.

## Direção futura — MUSIC-01, ainda não implementada

- Composições originais com identidade melódica própria, fantasia medieval e referências de instrumentação dos jogos online dos anos 2000; nenhuma cópia de Gunbound.
- Arquivos locais otimizados e licenciados para uso offline no Android.
- Preferências independentes para música e efeitos, com migração explícita de `muted` apenas na missão que as implementar.
- Variações de contexto e transições musicais que reutilizem a mesma autoridade de atividade; nenhuma reprodução ou timer musical em background.
- Retomada controlada sem empilhamento, com interrupção de fontes antigas e tratamento de falha/autoplay.
- Verificação de volume, continuidade, tamanho do pacote e consumo em aparelho real. Nenhum asset musical foi incorporado pela AUD-01.
