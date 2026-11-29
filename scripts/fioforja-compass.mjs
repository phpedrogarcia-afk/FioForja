#!/usr/bin/env node
// Bússola Viva — observação Git local e checkpoint. Não testa, comita ou publica.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const command = process.argv[2] || "status";
const args = process.argv.slice(3);
const git = (cwd, ...parts) => execFileSync("git", ["-C", cwd, ...parts], {
  encoding: "utf8", timeout: 20000, stdio: ["ignore", "pipe", "pipe"]
}).trim();
const data = () => ({
  branch: git(root, "branch", "--show-current") || "(detached)",
  head: git(root, "rev-parse", "HEAD"),
  dirty: git(root, "status", "--porcelain").length > 0
});
const getFlag = (name) => {
  const at = args.indexOf("--" + name);
  if (at === -1 || !args[at + 1] || args[at + 1].startsWith("--")) {
    throw new Error("Falta --" + name + " VALOR");
  }
  return args[at + 1].trim();
};
const fail = (message) => { console.error("COMPASS_ERROR: " + message); process.exitCode = 1; };
try {
  if (command === "status") {
    const here = data();
    const selected = /shop-essential|foundry-simplification|ux-reset|audio-lifecycle|living-forge|economy-ds02|forge-intuitive-heat|forge-feel|feel-01-r1|music-01|weapon-identity|worktree-compass/;
    const lines = git(root, "worktree", "list", "--porcelain").split(/\r?\n/);
    const entries = [];
    let item = null;
    for (const line of [...lines, ""]) {
      if (line.startsWith("worktree ")) { item = { root: line.slice(9) }; }
      else if (line.startsWith("HEAD ") && item) item.head = line.slice(5);
      else if (line.startsWith("branch ") && item) item.branch = line.slice(7).replace("refs/heads/", "");
      else if (!line.trim() && item) {
        if (selected.test(item.root) || selected.test(item.branch || "")) {
          try { item.dirty = git(item.root, "status", "--porcelain").length > 0; }
          catch { item.dirty = "UNKNOWN"; }
          entries.push(item);
        }
        item = null;
      }
    }
    console.log(JSON.stringify({ project: "FioForja", localOnly: true, root, ...here,
      worktrees: entries, stateFile: "docs/PROJECT-STATE.md",
      caveat: "Git atual, não valida testes, versão Android, aprovação humana ou sincronização entre branches."
    }, null, 2));
  } else if (command === "checkpoint") {
    const mission = getFlag("mission");
    const status = getFlag("status").toUpperCase();
    const evidence = getFlag("evidence").replaceAll("\\", "/");
    const summary = getFlag("summary");
    const next = getFlag("next");
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{1,60}$/.test(mission)) throw new Error("Identificador de missão inválido");
    if (!["PASS", "PARTIAL", "BLOCKED", "NOT_PROVEN"].includes(status)) throw new Error("Status inválido");
    if (summary.length > 350 || next.length > 350 || !summary || !next) throw new Error("Resumo/next vazios ou longos demais");
    const candidate = path.resolve(root, evidence);
    if (!candidate.startsWith(root + path.sep) || !fs.existsSync(candidate) || !fs.statSync(candidate).isFile())
      throw new Error("Evidência precisa ser arquivo existente dentro deste worktree");
    const actual = fs.realpathSync(candidate);
    if (!actual.startsWith(root + path.sep)) throw new Error("Evidência aponta fora do projeto");
    const here = data();
    if (here.branch === "main" || here.branch === "master" || here.branch === "(detached)")
      throw new Error("Checkpoint não altera branch principal ou HEAD destacado");
    const statePath = path.join(root, "docs", "PROJECT-STATE.md");
    const old = fs.readFileSync(statePath, "utf8");
    const recorded = new Date().toISOString();
    const block = [
      "## Checkpoint " + mission + " — " + recorded,
      "",
      "- **Status:** " + status + " (escopo descrito na evidência; não provado por este registrador)",
      "- **Branch/HEAD:** " + here.branch + " / " + here.head,
      "- **Estado Git antes do registro:** " + (here.dirty ? "alterado" : "limpo"),
      "- **Evidência:** [" + evidence + "](../" + evidence + ")",
      "- **Resultado informado:** " + summary.replace(/\r?\n/g, " "),
      "- **Próximo passo:** " + next.replace(/\r?\n/g, " "),
      "",
      "---",
      ""
    ].join("\n");
    if (args.includes("--dry-run")) {
      console.log("DRY_RUN — nenhum arquivo modificado\n" + block);
    } else {
      const lock = path.join(root, ".git-compass-checkpoint.lock");
      const fd = fs.openSync(lock, "wx");
      try { fs.writeFileSync(statePath, block + old, "utf8"); }
      finally { fs.closeSync(fd); fs.unlinkSync(lock); }
      console.log("CHECKPOINT_REGISTERED " + mission + " " + status + " " + statePath);
    }
  } else {
    throw new Error("Uso: node scripts/fioforja-compass.mjs status | checkpoint --mission ID --status PASS|PARTIAL|BLOCKED|NOT_PROVEN --evidence CAMINHO --summary TEXTO --next TEXTO [--dry-run]");
  }
} catch (error) { fail(error.message || String(error)); }
