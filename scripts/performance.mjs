import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { promisify } from "node:util";
import { chromium } from "@playwright/test";
import next from "next";
import { checkDeployment } from "./smoke.mjs";

const browser =
  process.env.CHROME_PATH ??
  (process.platform === "win32"
    ? "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
    : chromium.executablePath());
const app = next({ dev: false });
await app.prepare();
const server = createServer(app.getRequestHandler());
try {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  await checkDeployment(origin);
  await mkdir("reports", { recursive: true });
  for (const [name, path] of [
    ["inicio", "/"],
    ["saiba-mais", "/saiba-mais"],
  ]) {
    const file = "reports/" + name + ".json";
    await promisify(execFile)(
      process.execPath,
      [
        "node_modules/lighthouse/cli/index.js",
        origin + path,
        "--chrome-flags=--headless --disable-gpu --no-first-run",
        "--only-categories=performance,accessibility,seo",
        "--output=json",
        "--output-path=" + file,
        "--quiet",
      ],
      {
        env: { ...process.env, CHROME_PATH: browser },
        windowsHide: true,
        timeout: 150000,
      },
    );
    const { categories, audits, runtimeError } = JSON.parse(await readFile(file, "utf8"));
    if (runtimeError) throw new Error(runtimeError.code);
    const scores = Object.fromEntries(
      Object.entries(categories).map(([key, value]) => [
        key,
        Math.round(value.score * 100),
      ]),
    );
    console.log(
      name,
      scores,
      "LCP",
      audits["largest-contentful-paint"].displayValue,
      "CLS",
      audits["cumulative-layout-shift"].displayValue,
    );
    if (scores.performance < 80 || scores.accessibility < 90) process.exitCode = 1;
  }
} finally {
  server.close();
  server.closeAllConnections();
  await app.close();
}
