import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { parseEnv } from "node:util";

const envFiles = [
  ".env",
  ".env.local",
  ".env.production",
  ".env.production.local",
  ".env.development",
  ".env.development.local",
  ".env.test",
  ".env.test.local",
];
const sensitive = ["GEMINI_API_KEY", "OPENAI_API_KEY"];
if (sensitive.some((key) => process.env[key]?.trim())) {
  throw new Error("Configure as chaves de IA nos segredos de execução do Worker, fora do ambiente de build.");
}
for (const file of envFiles) {
  if (!existsSync(file)) continue;
  const values = parseEnv(readFileSync(file, "utf8"));
  if (sensitive.some((key) => values[key]?.trim())) {
    throw new Error(
      `Use .dev.vars na prévia ou os segredos do Worker. O build Cloudflare pode incorporar chaves de ${file}.`,
    );
  }
}

const require = createRequire(import.meta.url);
const manifestPath = require.resolve("@opennextjs/cloudflare/package.json");
const { bin } = JSON.parse(readFileSync(manifestPath, "utf8"));
const cli = resolve(dirname(manifestPath), bin["opennextjs-cloudflare"]);
const buildEnv = {
  ...process.env,
  NEXT_PUBLIC_DOCUMENTS_MODE: "browser",
  NEXT_PUBLIC_WORKER_BUILD: "true",
};
for (const key of sensitive) delete buildEnv[key];
const result = spawnSync(process.execPath, [cli, "build"], {
  env: buildEnv,
  stdio: "inherit",
});

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
