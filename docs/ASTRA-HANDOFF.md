# Handoff para o Astra — tornar a espada inesquecível

**Data:** 2026-12-17  
**Base observada:** `main` em `bafcd9f`  
**Status:** proposta de experimento; não é uma decisão de produto

## Direção em uma frase

Faça o jogador reconhecer a espada antes de ler o nome dela.

A bússola viva coloca ART-01 como a próxima frente depois da revisão seletiva de MUSIC-01. A `main` disponível neste ambiente ainda é a linha POV histórica. As candidatas móveis recentes não estão publicadas neste clone. Este documento serve como direção para o trabalho do Astra sem fingir que essas branches já foram integradas.

## O que construir primeiro

Crie um experimento visual chamado **Assinatura da Lâmina**. Ele deve melhorar a leitura da arma em três momentos:

1. **Escolha:** cada projeto mostra uma silhueta grande, um detalhe material e uma frase curta de identidade.
2. **Forja:** a espada permanece legível durante o golpe. O martelo pode cruzar a cena, mas não pode esconder a região que comunica perfil, sulco e qualidade.
3. **Revelação:** o resultado final recebe uma pose, luz e som coerentes com o material e com a execução. A arma é o centro da tela, não uma recompensa em uma lista.

A proposta não adiciona uma nova moeda, raridade, regra de drop ou etapa obrigatória. Ela trabalha com os dados que já existem e deixa a qualidade física aparecer.

## Linguagem visual sugerida

- **Silhueta antes de textura:** o contorno deve ser reconhecível em miniatura e em baixa luminosidade.
- **Um detalhe proprietário por família:** um sulco, guarda, pomo ou transição de lâmina que não seja apenas mudança de cor.
- **Material com comportamento:** aço frio deve devolver uma luz mais seca; material quente deve carregar brilho e resíduo térmico. O efeito visual não altera a simulação.
- **Qualidade com marca física:** desalinhamento, acabamento irregular e reflexo quebrado devem aparecer de modo discreto em notas baixas. Notas altas ganham continuidade de linha e limpeza, não apenas brilho extra.
- **Recompensa com silêncio:** na revelação, retire distrações por um instante e dê prioridade à forma. O jogador precisa conseguir observar a peça antes de decidir guardá-la, reciclarla ou voltar à forja.

## Limites técnicos

- Mantenha simulação e apresentação separadas. Nenhum cálculo de nota, calor, raridade ou recompensa deve nascer no Canvas.
- Não altere o formato do save sem migração e teste de compatibilidade.
- Não substitua instâncias de espadas existentes. A identidade de cada peça precisa permanecer preservada.
- Não crie uma nova tela para resolver um problema que uma composição melhor resolve.
- Não use aleatoriedade para variar a identidade. Variações precisam vir do projeto, do material e do resultado real da execução.
- Preserve a acessibilidade de toque e teclado da forja atual.

## Plano de execução em uma branch própria

1. Registre um baseline com a mesma espada em três estados de qualidade: baixa, média e alta. Faça capturas em landscape e portrait.
2. Escolha no máximo dois arquivos de desenho e um arquivo de tela para a primeira iteração. Evite espalhar a mudança por `GameApp`, save e economia.
3. Implemente primeiro a silhueta e o enquadramento. Só depois adicione brilho, partículas ou áudio.
4. Adicione testes de layout para garantir que a lâmina e a área de contato continuem visíveis nos viewports móveis.
5. Registre uma matriz RED → GREEN com pelo menos: projeto, forja durante golpe, revelação de baixa qualidade e revelação de alta qualidade.
6. Rode `npm test`, `npm run typecheck`, `npm run lint` e `npm run build:dev`. Separe o resultado visual do resultado automatizado.

## Critérios de aceite do experimento

| Pergunta | Aceite mínimo |
|---|---|
| A arma é reconhecível sem o nome? | Duas pessoas conseguem apontar o projeto correto em uma grade pequena. |
| A qualidade deixou uma marca observável? | A comparação baixa/alta mostra diferença de forma ou acabamento sem depender de texto. |
| A lâmina permanece legível durante o golpe? | O perfil e a região de contato continuam visíveis em portrait e landscape. |
| A revelação parece uma conquista? | A primeira leitura visual é a espada, antes de controles e metadados. |
| O core permaneceu intacto? | Os mesmos inputs produzem a mesma simulação, nota, save e recompensa. |

## Ideias que devem esperar

- Uma grande reformulação da economia.
- Relíquias, pity, sorteio ou novos gates.
- Combate, multiplayer ou servidor de jogo.
- Uma reconstrução 3D.
- Integração cega de branches experimentais que não estejam disponíveis para revisão.

## Mensagem para orientar o próximo commit

> Não tente tornar o FioForja maior nesta frente. Torne uma espada específica impossível de confundir com outra e prove isso em uma tela pequena.

Ao terminar, atualize o estado com branch, commit, evidência, status e próximo passo. Use `NOT_PROVEN` para qualquer conclusão que dependa de aparelho físico ou avaliação humana ainda não realizada.
