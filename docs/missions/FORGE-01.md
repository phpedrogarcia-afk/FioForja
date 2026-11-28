# FORGE-01 — Aquecimento Inteligente

**Snapshot:** 28/11/2026. Resumo documental para qualquer chat/agente, inclusive sem conexão ao Oliveira. **Código experimental não publicado nem integrado à main.**

## Identidade e entrega

- **Branch local:** `codex/forge-intuitive-heat-forge01`, base SHOP-01+compass `dbe89d1b460a0c59b8e2202f6a8ca9290abb36f0`.
- **Commit de código:** `82ebdebd79be93c41e9050b9ce357a165a91e126`.
- **Worktree:** `C:\Users\phped\Projetos\FioForja\worktree-forge-intuitive-forge01\FioForja`.
- **Provas detalhadas locais (branch FORGE-01):** `experiments/FORGE-01/README.md` e `docs/specs/forge-automatic-heat.md`. Não assumir disponíveis na branch pública de documentação.
- **Status:** implementação e testes web PASS; Android interativo e Poco NOT_PROVEN.

## Mudança de gameplay aprovada e implementada

- Aquecimento inicial automático até o centro da faixa térmica de cada aço, seguido da bigorna sem botão Retirar. Reaquecimento também automático, sem tecla R e sem controles desnecessários.
- Taxas: carvão `0.38/s`, fornalha azul `0.52/s`; em simulação com sete aços: **1,45–1,60 s** (carvão) e **1,05–1,175 s** (azul) até bigorna. Fornalha aprimorada continua mais rápida.
- `heatScore` automático limitado a **82/100**, evitando nota perfeita sem habilidade. Martelo/precisão e têmpera seguem sob controle manual; golpes ruins e excessivos ainda resultam em danos e podem quebrar a espada.
- Reaquecimento automático **não recupera integridade**. Checkpoints v5 antigos aceitos; novo campo opcional `heatInputLatch` previne golpe fantasma por gesto mantido durante aquecimento inicial. Gestos iniciados na bigorna podem continuar carregando após reaquecimento, até soltar.
- `sim.ts`, HUD, Canvas, instruções e testes ajustados. **Sem mudanças** em inventário, preço, fusão, recompensas, probabilidades ou save econômico.

## Evidências medidas

- **567 testes encontrados: 560 PASS / 7 SKIP / 0 FAIL**; typecheck PASS, lint 0 erros/41 avisos herdados; build mobile PASS.
- Navegador Playwright: **4 resoluções PASS** (360×800, 392×819, 819×392, 1366×768). Duas forjas completas com **8 toques para 8 golpes**, têmpera e revelação, em ambos os tamanhos mobile; nenhum botão manual térmico.
- ContextBridge final: `CB-20261128211254-vvxa`, SHA-256 log `ca83c3fd98adab9cdbc8c0321dad6bfd22da7605882680498ab541a638c905d8`. Build APK `CB-20261128211438-75vq`.
- APK candidato: `C:\Users\phped\Documents\FioForja\APK\FioForja-FORGE-01-v0.2.15.apk`, `versionCode=17`, SHA-256 `b6cadde8c545ad403a1f2ada7790a315b2ca60c519e92c745d8ec90af1206c27`, mesmo certificado da SHOP-01. Não instalado no Poco e não substituiu o APK padrão.

## UNKNOWN e próxima prioridade

- Não comprovados: interação Android WebView, avaliação humana no Poco, ritmo percebido, desempenho físico, efeito de `heatScore=82` sobre distribuição de raridades.
- **Próxima frente de código: FEEL-01**, celebrando golpes efetivamente excelentes com eventos canônicos, sem mudar qualidade/raridade/economia.
- Teste do APK 0.2.15 no Poco mediante autorização explícita e preservação do save; não realizar merge, push da branch de código, publicação ou instalação sem autorização.
- Depois: MUSIC-01 (trilha original); balanceamento apenas após verificação independente do DS02.

**Fonte da verdade:** Bússola, State e Git real; esta síntese não substitui evidências locais nem validação física.
