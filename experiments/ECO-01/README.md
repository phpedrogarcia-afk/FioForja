# ECO-01 — Recompensa de lâmina quebrada

Base: M04A `0f41576716723432d3754edc08bfe068eceabe35`. Branch local: `codex/broken-blade-reward-eco01`. Trabalho isolado, sem merge/push, sem APK.

## Causa e RED
A finalização excluía a lâmina fisicamente quebrada da galeria e limpava a tentativa ativa. O resgate exigia uma espada íntegra da galeria e rejeitava a recompensa com `REWARD_SWORD_NOT_FOUND`; a Revelação quebrada nem oferecia esse caminho. O gerador também preparava quatro cartas para quebra, que não deveriam ser habilitadas pela correção.

O [RED preservado](evidence/red-baseline.txt) executa contra uma cópia isolada do código M04A original, usando aquecimento/retirada/golpes frios excessivos reais e checkpoints aceitos pela transação. Não injeta `broken=true` nem força atributos finais. Reprodução: `python experiments/ECO-01/reproduce-red.py`.

## Decisão humana e escopo
O crédito simultâneo de ouro e duas sucatas criaria um ciclo direto sem consumo de material: ferro → quebra → duas sucatas → ferro, mais ouro em novas tentativas. O proprietário escolheu: **receber duas sucatas e poder vendê-las por ouro em vez de reciclá-las**.

O [documento canônico](../../docs/canon/economia.md) fala em 15–25 ouro por sucata vendida; o código existente calcula 15–30. A missão mantém o cálculo implementado 15–30 e registra a divergência, sem promovê-lo a novo cânone de balanceamento. A tabela documental de falha (85% sucata/cinzas, 15% ferro) também fica registrada como distinta da recuperação garantida de duas sucatas escolhida pelo proprietário. Não altera custos, probabilidades das forjas íntegras, progressão ou física.

## Correção
- Finalização real quebrada conserva carreira e +2 sucatas; grava junto uma oferta persistente vinculada ao runId, sem rubis, diamantes ou cartas.
- Venda valida a oferta salva, payload e run; consome duas sucatas fungíveis do estoque, credita o ouro e marca a tentativa uma única vez, na mesma gravação. Nenhuma dependência de espada quebrada na galeria.
- Reciclagem continua 2→1, mas encerra as ofertas correspondentes. Isso fecha o acúmulo/reroll gratuito de preços observado na revisão. Venda ou reciclagem retiram a oferta e impedem que um checkpoint físico antigo a recrie.
- Erro de gravação preserva saldo, estoque, oferta e checkpoint anteriores. Retry de finalização usa o estado-base esperado e rejeita sobrescrever progresso posterior, inclusive uma venda já confirmada.
- Revelação e Início mostram a oferta real, explicam consumo e confirmam somente após sucesso. A tela geral de recompensas também deixa de marcar coleta antes da confirmação da gravação.
- Save v5 recebe campo opcional, sanitizado, sem apagar o histórico. Treino continua sem moeda/loot/avanço de carreira. Forja íntegra mantém quatro cartas, inclusive quando a qualidade baixa usa o tier de nome BROKEN: a supressão depende da quebra física.

## Verificação e auditoria
- **9 testes transacionais novos PASS**, com [saída GREEN](evidence/green-transactions.txt): quebra real, repetição/reload, treino, falha de finalização e retry, falta de sucata, falha de venda, troca versus reciclagem, legado, forja íntegra/fusão, encerramento de ofertas na reciclagem e proteção contra retry obsoleto.
- **513 testes descobertos / 506 PASS / 7 SKIP / 0 FAIL**, `npm test` (203 scripts + 310 TypeScript). Logs completos locais em `suite.log`, ignorados pelo Git.
- Typecheck PASS; lint **0 erros / 41 avisos em código preexistente** (inclui aviso no comparador M04A). Nenhum aviso novo da ECO-01. Build mobile PASS para o teste de navegador; nenhum APK produzido.
- **10 checagens UI PASS**, [resultados](evidence/browser-checks.json), em 392×819 com saves sintéticos: checkpoint quebrado recuperado, falha sem falso sucesso, venda exata/persistida, oferta após reload no Início, ofertas encerradas após reciclar, falta de estoque em fixture legada inconsistente coleta íntegra com falha/sucesso e recuperação obsoleta que retorna ao estado confirmado.
- Revisão independente encontrou e reproduziu 12 ofertas acumuláveis pelo mesmo ferro reciclado; o teste novo falhou antes da correção e passou ao encerrar ofertas atomicamente na reciclagem. Outro RED demonstrou que retry antigo podia restaurar oferta/recursos; a comparação com a base esperada passou a rejeitá-lo. Retorno de retry com nova falha também conserva o estado confirmado.
- Consulta Kev anterior à decisão humana sugeriu uma limitação automática (0.4408; digest `68742fc0140155970e226453f206a5e2369856c1e4cde84126b8e917319bb7b3`). Essa sugestão foi rejeitada como autoridade para rebalancear: prevaleceram a prova do ciclo e a decisão humana de venda alternativa.

## Limites
PASS restrito à correção e aos percursos verificados. Não é prova de inexistência de todas as explorações econômicas preexistentes nem garantia entre sessões concorrentes editando o mesmo armazenamento. Não há autenticação contra edição manual do save. Quebras já concluídas em saves antigos, sem tentativa ou oferta persistida, não possuem dados suficientes para pagamento retroativo. UI física no Poco e aprovação humana pendentes. Texto legado de orientação por cursor observado no mobile foi preservado fora do escopo.

O APK padrão permaneceu 0.2.8, SHA-256 `e4968b73915769e4aa1b1fe63932bf70d848fdbb16a0f8307424f7f5294b404f`. Main local preservada em `4a1cd01c269277df76f0b593657144ee5dce28cd`; sim, ForgeCanvas, animações, câmera, preparação, onboarding e assets sem diff.
