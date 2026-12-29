// Safety net for Cloudflare Workers Builds: the deploy command
// (`npx wrangler deploy` -> `opennextjs-cloudflare deploy`) requires the
// compiled `.open-next` output but never builds it. Workers Builds runs
// automatic dependency installation before any configured build/deploy
// command, and npm fires this `prepare` script at the end of that install,
// so the artifacts exist before deploy runs. Gated to Workers Builds only
// (they inject WORKERS_CI=1) so local installs are unaffected.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const workersCi = process.env.WORKERS_CI ?? "";
if (workersCi !== "1" && workersCi !== "true") {
  process.exit(0);
}

const root = path.resolve(import.meta.dirname, "..");
const requiredArtifacts = [
  path.join(root, ".open-next", ".build", "open-next.config.edge.mjs"),
  path.join(root, ".open-next", "worker.js"),
];

if (requiredArtifacts.every((file) => existsSync(file))) {
  console.log("[ensure-open-next] .open-next artifacts present, skipping build.");
  process.exit(0);
}

console.log("[ensure-open-next] .open-next artifacts missing, running opennextjs-cloudflare build...");
const cli = path.join(root, "node_modules", "@opennextjs", "cloudflare", "dist", "cli", "index.js");
// OpenNext runs `next build` via execSync, which resolves `next` from PATH.
// npm adds node_modules/.bin for lifecycle scripts; add it explicitly so this
// also works when invoked directly (node scripts/ensure-open-next.mjs).
const binDir = path.join(root, "node_modules", ".bin");
const result = spawnSync(process.execPath, [cli, "build"], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, PATH: `${binDir}${path.delimiter}${process.env.PATH ?? ""}` },
});
if (result.error) {
  console.error(`[ensure-open-next] failed to start build: ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status ?? 1);
