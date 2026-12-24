import { expect, test } from "@playwright/test";

test("Worker bloqueia IA com orçamento esgotado e desativa documentos no servidor", async ({
  request,
}) => {
  for (const path of ["/api/extract", "/api/export"]) {
    const result = await request.post(path);
    expect(result.status()).toBe(501);
  }
  const result = await request.post("/api/adapt", {
    data: {
      text: "1. Conte os quadrados.",
      profileId: "adhd",
      confirmedNoPersonalData: true,
    },
  });
  expect(result.status()).toBe(429);
  expect(Number(result.headers()["retry-after"])).toBeGreaterThan(0);
  expect((await result.json()).error.code).toBe("AI_QUOTA_EXCEEDED");
});

test("formata e reabre PDF e Word sem transmitir a atividade", async ({ page }) => {
  const posts: string[] = [];
  await page.route("**/*", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    posts.push(route.request().url());
    await route.abort();
  });
  const openEditor = async () => {
    await page.goto("/");
    await page
      .getByRole("button", { name: "Adaptar atividade", exact: true })
      .first()
      .click();
  };
  await openEditor();
  await page
    .locator("textarea")
    .fill("Matemática\n1. Observe os 12 círculos. Quantos faltam para completar 20?");
  for (let step = 0; step < 2; step++)
    await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Só formatar" }).click();
  const files: string[] = [];
  for (const format of ["PDF", "Word"]) {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Baixar " + format }).click();
    const file = await download;
    const path = test.info().outputPath(file.suggestedFilename());
    await file.saveAs(path);
    files.push(path);
  }
  for (const file of files) {
    await openEditor();
    await page.locator('input[type="file"]').setInputFiles(file);
    await expect(page.locator("textarea")).toHaveValue(/12\s+círculos[\s\S]*20/);
  }
  expect(posts).toEqual([]);
});
