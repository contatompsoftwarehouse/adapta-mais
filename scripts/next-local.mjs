import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

// O Next repassa flags do Node aos processos filhos por NODE_OPTIONS.
if (existsSync(".dev.vars")) loadEnvFile(".dev.vars");

await import("next/dist/bin/next");
