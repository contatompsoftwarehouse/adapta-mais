import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

export async function checkDeployment(origin) {
  const base = new URL(origin);
  assert(
    base.protocol === "https:" || ["localhost", "127.0.0.1"].includes(base.hostname),
  );
  for (const [path, expected] of [
    ["/api/health", 200],
    ["/", 200],
    ["/saiba-mais", 200],
    ["/api/adapt", 400],
  ]) {
    const start = Date.now();
    const response = await fetch(new URL(path, base), {
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      ...(path === "/api/adapt"
        ? { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }
        : {}),
    });
    assert.equal(response.status, expected, path + " HTTP " + response.status);
    if (path.startsWith("/api/")) {
      assert.match(response.headers.get("cache-control") ?? "", /no-store/);
      const data = await response.json();
      if (path === "/api/health") {
        assert.equal(data.app, "Adapta+");
        assert.equal(data.status, "ok");
      } else assert.equal(data.error.code, "VALIDATION_ERROR");
    } else {
      const html = await response.text();
      assert(html.includes('id="conteudo"') && html.includes("Adapta+"), path);
    }
    console.log(path, response.status, Date.now() - start, "ms");
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await checkDeployment(process.argv[2] ?? "http://127.0.0.1:8787");
}
