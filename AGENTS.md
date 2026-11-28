# FioForja — entrada obrigatória para agentes

Projeto: jogo Android de fabricação, conquista e coleção de espadas (React/TypeScript/Canvas/Capacitor).

**Leia primeiro [a Bússola Viva](docs/PROJECT-COMPASS.md).** Em seguida consulte [Estado](docs/PROJECT-STATE.md), [Decisões](docs/DECISIONS.md) e [Invariantes](docs/INVARIANTS.md), apenas no escopo necessário. [AI Start Here](docs/AI-START-HERE.md) contém referências históricas úteis, não substitui a Bússola.

## Antes de agir
1. Verifique a identidade real do Git, a branch/HEAD e alterações não commitadas. Não assuma que `main` ou o checkout principal é o candidato mais novo.
2. No Oliveira, quando disponível, use o FioOS: `%USERPROFILE%\Projetos\FioOS\fio.cmd conectar RAIZ_EXATA --resumo`. Isso fornece handoff, **não** execução nem autorização automática.
3. Rode `node scripts/fioforja-compass.mjs status` para visão **ao vivo do Git local**. O estado das missões é documentado no [Estado](docs/PROJECT-STATE.md); status Git não prova teste ou aprovação.
4. Não edite uma worktree de outro agente. A FORGE-01 está em commit local `82ebdeb` com APK candidato 0.2.15 e provas web; Android/Poco ainda NOT_PROVEN. Próxima frente de desenvolvimento: FEEL-01 em worktree própria, conforme a Bússola. Para prova e limitações, consultar `docs/missions/FORGE-01.md`.
5. Para cada missão: baseline → mudança estreita → testes → evidência local → checkpoint → relatório. Preserve FACT / INFERENCE / UNKNOWN / NOT_PROVEN.

## Fronteiras de autorização
Sem autorização específica: não tocar na `main`, não fazer merge/push/deploy, não instalar APK no Poco, não apagar saves, não mudar economia/probabilidades, não gastar recursos nem publicar dados/credenciais. Nunca reverter trabalho não commitado de outro agente.

## Após cada avanço material
Atualize a primeira seção de `docs/PROJECT-STATE.md` com missão, branch/HEAD, testes, evidências, UNKNOWN e próximo passo. Para acrescentar um registro verificável sem sobrescrever histórico, use `node scripts/fioforja-compass.mjs checkpoint --mission ... --status ... --evidence ... --summary ... --next ...`. Atualize `docs/DECISIONS.md` **somente** quando houver decisão efetivamente aprovada; ajuste `docs/PROJECT-COMPASS.md` quando mudar direção, mapa, prioridade ou protocolo. Commit no branch de trabalho autorizado, nunca alegue atualização global de outras branches automaticamente.

Referências permanentes: `docs/CONSTITUTION.md`, `docs/INVARIANTS.md`, `docs/specs/`, `experiments/`, `src/game/`, `docs/PROJECT-COMPASS.md`.
