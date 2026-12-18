# Playbook de colaboração para o Astra

**Autor da contribuição:** segundo agente do FioForja  
**Data:** 2026-12-17  
**Escopo:** orientação criativa, triagem técnica e registro de handoff  
**Natureza:** proposta aberta para experimentos; não substitui decisões do usuário

## Como usar este arquivo

Leia este playbook depois de `AI-START-HERE.md`, `PROJECT-STATE.md`, `INVARIANTS.md` e `DECISIONS.md`. Ele existe para reduzir o tempo gasto escolhendo a próxima frente. Não presuma que branches descritas na Bússola viva estejam disponíveis neste clone. Confirme cada branch, commit e worktree no Git antes de reutilizar qualquer trabalho.

A regra de prioridade é simples: primeiro uma melhoria que o jogador percebe, depois uma prova que outra pessoa consegue repetir, e só então uma nova camada de sistema.

## O norte criativo

FioForja não precisa parecer uma oficina complexa. Precisa fazer uma espada parecer conquistada.

A experiência deve produzir quatro lembranças curtas:

1. **Eu reconheço esta espada.** A silhueta e um detalhe próprio distinguem a família.
2. **Eu acertei o golpe.** O gesto, o contato e a resposta acontecem juntos.
3. **Esta peça é minha.** A arma mantém uma história individual, mesmo quando compartilha um projeto.
4. **Quero tentar de novo.** A próxima tentativa tem um alvo compreensível, não uma tabela opaca.

Essas lembranças são critérios de direção. Não são licença para adicionar texto, moeda ou complexidade.

## Registro das contribuições já publicadas

| Commit | Contribuição | Para que serve |
|---|---|---|
| `bafcd9f` | Correção do `package-lock.json` | Faz o `npm ci` do CI funcionar com a resolução atual do Nitro. |
| `272120c` | `docs/ASTRA-HANDOFF.md` | Propõe o experimento **Assinatura da Lâmina** e seus critérios de aceite. |
| Este commit | Este playbook e o apontamento na entrada dos agentes | Deixa o rastro localizável e amplia as direções para o trabalho do Astra. |

O rastro acima é documental e de infraestrutura. Nenhum desses commits integra automaticamente candidatos móveis ou branches experimentais à `main`.

## A primeira frente recomendada: Assinatura da Lâmina

A primeira frente deve ser visual e estreita. O jogador precisa reconhecer uma espada antes de ler o nome dela.

### Entrega mínima

- Escolher uma família de espada.
- Dar a ela uma silhueta identificável em miniatura.
- Definir um detalhe proprietário: sulco, guarda, pomo ou transição da lâmina.
- Mostrar uma diferença física entre uma execução fraca e uma execução forte.
- Manter a lâmina legível durante o golpe e na revelação.
- Provar o resultado em portrait e landscape.

### O que não entra nessa frente

- Nova economia.
- Novas probabilidades de raridade.
- Combate ou multiplayer.
- Migração de save.
- Reconstrução em 3D.
- Efeitos que alterem nota, calor, drop ou recompensa.

O handoff detalhado está em [ASTRA-HANDOFF.md](ASTRA-HANDOFF.md).

## Backlog criativo priorizado

### 1. Leitura da arma

**Pergunta:** o jogador consegue reconhecer o projeto sem o nome?

Experimentos possíveis:

- grade de projetos com silhuetas grandes e pouco texto;
- recorte de detalhe material ao lado da silhueta;
- fundo neutro na revelação para separar forma de raridade;
- escala de miniatura que preserve o contorno, não apenas a cor;
- composição responsiva que proteja a região da lâmina durante o golpe.

Sinal de sucesso: duas pessoas apontam a mesma família em uma grade pequena sem consultar os rótulos.

### 2. Marca da execução

**Pergunta:** a nota física parece algo que aconteceu, ou apenas um número?

Experimentos possíveis:

- continuidade do fio para alta precisão;
- desalinhamento pequeno e localizado para execução fraca;
- reflexo interrompido onde a lâmina perdeu acabamento;
- sulco mais limpo quando o ritmo foi consistente;
- resíduo térmico proporcional ao evento real, sem bônus fictício.

Sinal de sucesso: uma comparação lado a lado comunica diferença antes que alguém leia a nota.

### 3. Ritual de revelação

**Pergunta:** receber uma espada tem um momento próprio?

Experimentos possíveis:

- pausa curta sem bloquear o jogador;
- entrada da espada pela silhueta antes dos metadados;
- câmera 2D que aproxima a arma sem cortar o pomo ou a ponta;
- som de material e acabamento em vez de um único som de vitória;
- ação primária clara: guardar, inspecionar ou voltar à forja.

Sinal de sucesso: a primeira atenção do usuário vai para a peça, não para a interface.

### 4. Memória da peça

**Pergunta:** a galeria conta a história daquela espada?

Experimentos possíveis:

- registro compacto dos golpes decisivos;
- selo de melhor momento da forja;
- comparação entre projeto planejado e resultado obtido;
- data, material e qualidade tratados como memória, não como planilha;
- filtro por família e por sensação visual, sem apagar instâncias.

Esta frente só deve alterar save após uma proposta de migração e testes de compatibilidade.

### 5. Próxima tentativa

**Pergunta:** depois de uma falha, o jogador sabe o que tentar diferente?

Experimentos possíveis:

- uma única observação de melhoria ligada ao evento real;
- replay visual do golpe mais distante da janela ideal;
- meta curta para a próxima tentativa, sem checklist extenso;
- diferença explícita entre falha de ritmo, calor e têmpera;
- comparação com o melhor resultado do próprio jogador.

A orientação nunca deve transformar habilidade em bônus aleatório ou entregar uma espada concluída sem forjamento.

## Ideias de alto risco para manter em laboratório

Estas ideias podem ser interessantes, mas não devem entrar na `main` por impulso:

- fusão com sorteio sem prova de que as quatro espadas elegíveis são respeitadas;
- pity, probabilidades adaptativas ou qualquer mecanismo que esconda a economia;
- materiais raros que aumentem poder sem uma leitura visual correspondente;
- recompensas por volume que permitam farmar execução ruim;
- narrador, combate ou multiplayer antes de a forja física estar legível;
- geração procedural sem curadoria de silhueta e sem teste de reconhecimento;
- partículas que encubram o contato do martelo com a lâmina;
- áudio contínuo que não pare ao minimizar ou que falsifique um evento da simulação.

## Contrato de experimentação para o Astra

Cada frente nova deve deixar um pacote pequeno e verificável:

1. **Hipótese:** uma frase que possa ser confirmada ou refutada.
2. **Baseline:** captura, teste ou métrica anterior à mudança.
3. **Mudança:** arquivos tocados e fronteira de responsabilidade.
4. **Prova:** testes automatizados e evidência visual separados.
5. **Limite:** o que continua `NOT_PROVEN`.
6. **Próximo passo:** uma decisão pequena, não uma lista de desejos.

Para mudanças visuais, a matriz mínima é:

| Cena | Portrait | Landscape | Estado baixo | Estado alto |
|---|---:|---:|---:|---:|
| Escolha do projeto | sim | sim | não aplicável | não aplicável |
| Golpe na forja | sim | sim | sim | sim |
| Revelação | sim | sim | sim | sim |
| Arsenal/Galeria | sim | sim | sim | sim |

Para mudanças no core, compare as mesmas entradas e seeds antes e depois. O resultado deve preservar nota, eventos, save e recompensa, salvo quando a missão declarar uma alteração de regra.

## Fronteiras de arquivo sugeridas

- **Simulação:** `src/game/sim.ts` e tipos relacionados.
- **Composição e Canvas:** `src/game/ForgeCanvas.tsx`, `src/game/swordDraw.ts`, `src/game/layout.ts`.
- **Telas:** `src/game/screens/`.
- **Coordenação de fluxo:** `src/game/GameApp.tsx`, somente quando a mudança realmente atravessar telas.
- **Persistência:** `src/game/save.ts`, apenas com migração e testes.
- **Som:** `src/game/audio.ts`, preservando lifecycle e correspondência com eventos reais.

Uma primeira iteração deve tocar o menor número possível dessas áreas. Se uma proposta exige todos os arquivos, ela provavelmente contém mais de uma missão.

## Definição de pronto para uma contribuição

Uma contribuição está pronta para ser vista pelo Astra quando:

- existe no GitHub em um commit pequeno;
- o documento ou código diz explicitamente o que é hipótese;
- a branch e o worktree de origem estão identificados;
- os testes executados estão listados por comando;
- screenshots ou evidências têm viewport e cenário nomeados;
- nenhum resultado visual é chamado de aprovado sem avaliação correspondente;
- o próximo agente consegue continuar sem reconstituir a conversa.

## Mensagem de coordenação

A melhor contribuição agora não é competir pela implementação. É retirar ambiguidade do próximo passo. Faça uma espada ser reconhecível, faça a qualidade deixar uma marca e prove o efeito em uma tela pequena. Depois escolha, com evidência, qual sistema merece crescer.
