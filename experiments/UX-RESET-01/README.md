# UX-RESET-01 — Forja direta

**Estado:** candidata em branch isolada, sem integração à main; direção aprovada, avaliação humana no Poco pendente. Base AUD-01 `b11c985d4a52aabb9e60de041f5a7010ff5a347d`, que contém INT-01 e ECO-01. A [decisão de produto](../../docs/DECISIONS.md) distingue esta direção das decisões anteriores.

## Mudança

A abertura apresenta a prévia real da espada, seu nome, disponibilidade, **Forjar agora** e seleção de modelo. Um save novo oferece Guarda da Fronteira; um save existente conserva sua última espada, inclusive campos personalizados. Os oito modelos vêm do catálogo existente: requisitos e metal continuam sujeitos às regras reais; a raridade final não é prometida pelo projeto. A navegação é Forjar, Arsenal, Fundição e Loja; a oficina anterior, com carreira, encomendas e configurações, permanece no acesso secundário.

O início continua usando a transação existente. Um núcleo preparado é salvo com a seleção, validado ao reabrir e aplicado à tentativa; seleção indisponível exige liberação explícita. Uma tentativa recuperável bloqueia a preparação de outro núcleo e oferece retomada. Quando falta metal, a ficha do produto correspondente abre sem compra automática; sucata pode ser reciclada conforme a transação existente. Nem simulação, recompensas, probabilidades, câmera, áudio nem o motor de fusão foram alterados.

## Comparação e testes

- Capturas antes/depois: [360×800 anterior](evidence/baseline-360x800.png), [360×800 candidata](evidence/candidate-360x800.png), [392×819 anterior](evidence/baseline-392x819.png), [392×819 candidata](evidence/candidate-392x819.png), [paisagem](evidence/candidate-819x392.png) e [desktop](evidence/candidate-1366x768.png). São capturas de navegador, não aprovação humana.
- Nas quatro resoluções testadas, a nova abertura não apresentou overflow nem contêiner rolável; a tela anterior tinha um contêiner rolável e não mostrava prévia da espada. O botão principal estava visível. A área do canvas mediu 491 px de altura em 360×800, 510 px em 392×819 e 246 px em 819×392; esses números não medem o contorno da arma.
- [Doze cenários de navegador](evidence/scenarios.json) passaram: save novo, forja real com um toque, bloqueios, seleção e persistência, falha de gravação, falta de metal, save legado, rotas antigas, treino, navegação e dois percursos de núcleo com recuperação. Dados sintéticos, não o save do proprietário.
- Suíte: 546 testes, 539 PASS e 7 SKIP; typecheck PASS; lint sem erros, 41 avisos. [Saída de testes](evidence/tests.log) e [lint](evidence/lint.log).

## Android e limites

APK candidato debug `0.2.12` / versionCode `14`, SHA-256 `105ed757052f1ca3ce7419fb2e1c6342c8b5b0c60adda8e076c109dd3a2d08eb`, gerado separado do APK padrão e da versão AUD-01. [Registro de build](evidence/apk-build.log). O certificado debug coincide com a AUD-01 (`29896d7ad281e0f642a44d513b2b277a3e1723de2df0d796ea0eff1a8af195bc`).

No AVD isolado e sem rede, a atualização sobre a AUD-01 preservou um save sintético byte a byte; quatro destinos, início real com um toque e confirmação de saída pelo Voltar foram observados. [Resultado Android](evidence/android.json), [tela inicial](evidence/android-home.png) e [confirmação de saída](evidence/android-safe-back.png). O teste em aparelho físico e a aprovação visual humana permanecem **NOT_PROVEN**; esta missão não autoriza instalação da candidata no Poco.

A apresentação de fusão de componentes não foi removida nem redesenhada: seu tratamento pertence à FUND-01. A ligação de um núcleo preparado a uma tentativa já concluída, qualidade de animação sustentada e todos os estados possíveis de save não são provados pela amostra acima.
