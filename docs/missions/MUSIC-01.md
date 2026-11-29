# MUSIC-01 — Fogo e Aço

**29/11/2026:** candidata técnica KEEP, aceitação física PARTIAL. ChatGPT implementou via Remote Desktop Commander/ContextBridge, sem Codex, sobre FEEL-01-R1.

- Branch local `chat/music-01-original-score`, commit `a7aa0f66ea9cdb5e90210b6854c916c2ea33ac97`, base `a3652cce263ea8b6d0b9eeb9ac3c466444ade874`.
- Worktree `C:\Users\phped\Projetos\FioForja\worktree-music-01-chat\FioForja`. Relatório/evidências integrais `experiments/MUSIC-01/README.md` **na branch local de código**.
- Duas faixas originais de 48 s, 120 BPM, arranjos oficina/forja, tema A/B/A', síntese sem samples de terceiros. PCM mono 22050 Hz 16-bit, 4.233.688 bytes totais; render reproduzível via `scripts/render-original-score.mjs`. Escolha técnica de baixo risco: sem dependências, streaming ou custos; maior APK e qualidade musical ainda dependente de julgamento humano.
- Um AudioContext, cache local, uma fonte em loop, conserva posição musical na mudança de cena e na retomada; fade-in curto. Reutiliza lifecycle AUD-01/R1; sem som em background. Volume música 45% e efeitos/ambiente 100% iniciais, controles independentes persistidos no campo opcional audioVolumes do save v5; mute geral preservado.
- 4 RED antes e 16/16 testes focados GREEN; suíte integral **584 encontrados, 577 PASS / 7 SKIP / 0 FAIL**. 9/9 cenários browser de música, 8/8 de R1, duas forjas completas 360x800/392x819; typecheck, lint 0 erros/41 avisos, build mobile PASS. Browser offline após carregar/decodificar assets e suspender, não prova primeira abertura Android.
- ContextBridge `CB-20261129114330-v92s` focados, `CB-20261129114431-8vbf` browser, `CB-20261129114505-25wx` regressão e render, `CB-20261129114707-6d5d` APK. Evidências integrais no Oliveira.
- APK `C:\Users\phped\Documents\FioForja\APK\FioForja-MUSIC-01-v0.2.18.apk`, versionCode 20, 16.373.608 bytes, SHA-256 `ee0c1df4d9f3c662a7905c39ccea887a606d34ca73752cd3137d82459f66cd4b`. Certificado idêntico à 0.2.17; APK anterior e padrão intactos. Os WAV dentro do APK têm hashes iguais aos originais.
- Sem alterações no motor físico, transações, economia, raridade, ForgeCanvas, DirectForgeScreen ou CollectionScreen. Save ganhou somente preferências opcionais. Sem merge main, publicação de código ou instalação física.
- **NOT_PROVEN:** qualidade memorável, mix e transição percebidos, hardware Android/Poco, bateria, primeira abertura offline e save físico. Autor fez a revisão, ainda não há segunda revisão independente.
- Cursor ART-01 em `cursor/weapon-identity-art01` observado em `52ebf83`; não assumir aceite. **Próximo: revisar ART-01 e integrar seletivamente sobre MUSIC-01 em nova branch**, depois teste físico autorizado, BALANCE-01 (DS02) e release.
