import { afterEach, expect, it, vi } from "vitest";
import { checkDeployment } from "../../scripts/smoke.mjs";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("detecta regressão mesmo com health verde e valida o retorno à versão estável", async () => {
  let broken = true;
  const origin = "http://127.0.0.1:8787";
  const fetchMock = vi.fn(async (url: URL, init: RequestInit) => {
    const headers = { "Cache-Control": "no-store" };
    if (url.pathname === "/api/health")
      return Response.json({ app: "Adapta+", status: "ok" }, { headers });
    if (url.pathname === "/api/adapt") {
      expect(init.body).toBe("{}");
      return Response.json(
        { error: { code: "VALIDATION_ERROR" } },
        { status: broken ? 500 : 400, headers },
      );
    }
    return new Response('<main id="conteudo">Adapta+</main>');
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "log").mockImplementation(() => {});
  await expect(checkDeployment(origin)).rejects.toThrow("/api/adapt HTTP 500");
  broken = false;
  await expect(checkDeployment(origin)).resolves.toBeUndefined();
  expect(fetchMock).toHaveBeenCalledTimes(8);
});
