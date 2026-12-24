import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Download, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { extractText } from "unpdf";
import { activityToPlainText } from "../../src/core/domain/activity-text";
import { getProfile } from "../../src/core/profiles";
import { DocxReader } from "../../src/infrastructure/documents/readers/docx-reader";

const original = "A água congela a 0 °C.\n1) Qual é o estado sólido?\na) Gelo\nc) Vapor";

async function openActivity(page: Page) {
  await page
    .getByRole("button", { name: "Adaptar atividade", exact: true })
    .first()
    .click();
  await expect(page.getByRole("dialog", { name: "Adaptar atividade" })).toBeVisible();
}

async function reachReview(page: Page) {
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
}

async function submitWithConsent(page: Page) {
  await page.getByRole("button", { name: "Adaptar com IA" }).click();
  const dialog = page.getByRole("dialog", { name: "Antes de adaptar" });
  await expect(dialog.getByRole("button", { name: "Adaptar com IA" })).toBeDisabled();
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Adaptar com IA" }).click();
}

test("formata localmente, edita, exporta e importa os arquivos no navegador", async ({
  page,
}) => {
  const opened = await page.goto("/");
  expect(opened?.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  const documentRequests: string[] = [];
  page.on("request", (request) => {
    if (/\/api\/(?:adapt|extract|export)$/.test(request.url()))
      documentRequests.push(request.url());
  });
  await openActivity(page);
  await page
    .getByRole("textbox", { name: "Atividade original", exact: true })
    .fill(original);
  await reachReview(page);
  await page.getByRole("button", { name: "Só formatar" }).click();
  await expect(page.getByText("Formatação sem IA")).toBeVisible();
  await page.getByRole("button", { name: "Editar atividade" }).click();
  await page.getByLabel("Título", { exact: true }).fill("Estados da água");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByRole("heading", { name: "Estados da água" })).toBeVisible();
  const sheet = page.getByRole("article", { name: "Estados da água" });
  await expect(
    sheet.getByText(/Adapta\+|Revisada sem IA|Revise esta sugestão/i),
  ).toHaveCount(0);

  const documents: Download[] = [];
  for (const [button, extension] of [
    ["Baixar PDF", "pdf"],
    ["Baixar Word", "docx"],
  ]) {
    const pendingDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: button }).click();
    const downloaded = await pendingDownload;
    expect(downloaded.suggestedFilename()).toBe(`atividade-adapta-mais.${extension}`);
    documents.push(downloaded);
  }
  for (const document of documents) {
    await openActivity(page);
    const dialog = page.getByRole("dialog", { name: "Adaptar atividade" });
    await dialog.locator('input[type="file"]').setInputFiles(await document.path());
    await page
      .getByRole("button", { name: "Substituir e importar", exact: true })
      .click();
    await expect(dialog.getByText(/Texto importado/)).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Atividade original", exact: true }),
    ).toHaveValue(/Estados da água/);
    await expect(
      page.getByRole("textbox", { name: "Atividade original", exact: true }),
    ).toHaveValue(/Qual é o estado sólido/);
    await expect(
      page.getByRole("textbox", { name: "Atividade original", exact: true }),
    ).toHaveValue(/c\)\s*Vapor/);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  }
  expect(documentRequests).toEqual([]);
});

test("exporta e copia o texto da prévia na mesma ordem, com enunciados e alternativas", async ({
  page,
  context,
}) => {
  const activity = {
    title: "Problemas de Matemática na Feira",
    passage: [
      "Na feira, um quilo (1 kg) de maçãs custa R$ 6,00.",
      "Um quilo (1 kg) de bananas custa R$ 5,00.",
      "Um quilo (1 kg) de laranjas custa R$ 4,00.",
      "Uma cliente comprou 2 kg de maçãs e 3 kg de bananas.",
      "Ela pagou com uma nota de R$ 50,00.",
    ],
    instructions: [
      "Leia o texto com atenção.",
      "Resolva as [[questões]] na ordem.",
      "Mostre a conta nas questões que pedem explicação.",
    ],
    questions: [
      {
        number: 1,
        statement: "Quanto a cliente [[gastou]] com as maçãs?",
        options: ["R$ 6,00", "R$ 8,00", "R$ 12,00", "R$ 18,00"],
      },
      { number: 2, statement: "Quanto ela [[gastou]] com as bananas?" },
      {
        number: 3,
        statement: "Qual foi o valor [[total]] da compra?",
        options: ["R$ 17,00", "R$ 22,00", "R$ 27,00", "R$ 30,00"],
      },
      { number: 4, statement: "Quanto de [[troco]] ela recebeu?" },
      {
        number: 5,
        statement:
          "Com o troco, ela poderia [[comprar]] 5 kg de laranjas? Explique sua resposta usando uma conta.",
      },
    ],
  };
  await page.route("**/api/adapt", (route) =>
    route.fulfill({
      json: { activity, profile: getProfile("dyslexia") },
    }),
  );
  await page.goto("/");
  await openActivity(page);
  await page
    .getByRole("textbox", { name: "Atividade original", exact: true })
    .fill(activityToPlainText(activity));
  await reachReview(page);
  await submitWithConsent(page);
  const sheet = page.getByRole("article", { name: activity.title });
  await expect(
    sheet
      .getByRole("region", { name: "Questões" })
      .getByRole("list")
      .first()
      .locator(":scope > li"),
  ).toHaveCount(5);
  await expect(sheet.locator("strong").filter({ hasText: "total" })).toBeVisible();
  await page.getByRole("checkbox", { name: /Conferi o texto adaptado/ }).check();

  const expected = activityToPlainText(activity);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copiar texto" }).click();
  await expect(page.getByText("Texto copiado.")).toBeVisible();
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboard.replace(/\r\n/g, "\n")).toBe(expected);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar PDF" }).click();
  const file = await readFile(await (await download).path());
  const { text, totalPages } = await extractText(Uint8Array.from(file), {
    mergePages: true,
  });
  const normalize = (value: string) => value.replace(/\s+/g, " ").trim();
  expect(normalize(text)).toBe(normalize(expected));
  expect(totalPages).toBe(1);

  const wordDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar Word" }).click();
  const word = await readFile(await (await wordDownload).path());
  expect(normalize((await new DocxReader().read(word)).text)).toBe(normalize(expected));
});

test("exige revisão para copiar ou exportar uma adaptação", async ({ page }) => {
  await page.route("**/api/adapt", async (route) => {
    expect(route.request().postDataJSON()).toMatchObject({
      text: original,
      confirmedNoPersonalData: true,
    });
    await route.fulfill({
      json: {
        profile: getProfile("dyslexia"),
        activity: {
          title: "Água sólida",
          passage: ["A água vira gelo."],
          instructions: [],
          questions: [
            {
              number: 1,
              statement: "Qual é o estado sólido?",
              options: ["Gelo", "Vapor"],
              optionLabels: ["a", "c"],
            },
          ],
        },
      },
    });
  });
  await page.goto("/");
  await openActivity(page);
  await page
    .getByRole("textbox", { name: "Atividade original", exact: true })
    .fill(original);
  await reachReview(page);
  await submitWithConsent(page);
  await expect(page.getByRole("region", { name: "Texto original" })).toContainText(
    "0 °C",
  );
  await expect(
    page.getByRole("heading", { name: "Resultado", exact: true }),
  ).toBeFocused();
  await expect(page.getByText(/Confira estes valores/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Baixar PDF" })).toBeDisabled();
  await page.getByRole("checkbox", { name: /Conferi o texto adaptado/ }).check();
  await expect(page.getByRole("button", { name: "Baixar PDF" })).toBeEnabled();
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
});

test("entrega a folha sem IA, permite revisar e preserva as edições após nova falha", async ({
  page,
  context,
}) => {
  const source = `A água vira gelo. ${original}`;
  const requests: string[] = [];
  const retryResponse = Promise.withResolvers<void>();
  await page.route("**/api/adapt", async (route) => {
    requests.push(route.request().postDataJSON().text);
    if (requests.length > 1) await retryResponse.promise;
    return route.fulfill({
      status: 429,
      json: {
        error: { code: "AI_LIMIT_REACHED", message: "A IA atingiu o limite de uso." },
      },
    });
  });
  await page.goto("/");
  await openActivity(page);
  await page
    .getByRole("textbox", { name: "Atividade original", exact: true })
    .fill(source);
  await reachReview(page);
  await submitWithConsent(page);
  await expect(page.getByText("Sua folha está disponível sem IA.")).toBeVisible();
  await expect(page.getByText("Formatação sem IA")).toBeVisible();
  await expect(page.getByRole("button", { name: "Baixar PDF" })).toBeEnabled();
  await page.getByRole("button", { name: "Editar texto original" }).click();
  await expect(
    page.getByRole("textbox", { name: "Atividade original", exact: true }),
  ).toHaveValue(source);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Revisar com sugestões" }).click();
  const editor = page.getByRole("dialog", { name: "Editar atividade" });
  await expect(
    editor.getByRole("region", { name: "Texto original para comparação" }),
  ).toContainText("0 °C");
  const accessibility = await new AxeBuilder({ page })
    .include("dialog[open]")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await editor.getByRole("button", { name: "Dividir parágrafos" }).click();
  await expect(editor.getByRole("textbox", { name: "Parágrafo 2" })).toHaveValue(
    "A água congela a 0 °C.",
  );
  await editor.getByLabel("Título", { exact: true }).fill("Água e gelo");
  await editor.getByRole("button", { name: "Desfazer última sugestão" }).click();
  await expect(editor.getByRole("textbox", { name: "Parágrafo 2" })).toHaveCount(0);
  await expect(editor.getByLabel("Título", { exact: true })).toHaveValue("Água e gelo");
  await editor.getByLabel("Palavras para destacar").fill("água, gelo");
  await editor.getByRole("button", { name: "Aplicar destaques" }).click();
  await editor.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText("Revisão manual")).toBeVisible();
  await expect(
    page.getByRole("article").locator("strong").filter({ hasText: "gelo" }),
  ).toBeVisible();

  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copiar texto" }).click();
  await expect(page.getByText("Texto copiado.")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Água e gelo");
  expect(copied).toContain("c) Vapor");
  for (const [button, extension] of [
    ["Baixar PDF", "pdf"],
    ["Baixar Word", "docx"],
  ]) {
    const downloaded = page.waitForEvent("download");
    await page.getByRole("button", { name: button }).click();
    const file = await downloaded;
    expect(file.suggestedFilename()).toBe(`atividade-adapta-mais.${extension}`);
    const bytes = new Uint8Array(await readFile(await file.path()));
    const { text } =
      extension === "pdf"
        ? await extractText(bytes, { mergePages: true })
        : await new DocxReader().read(bytes);
    expect(text.replace(/\s+/g, " ").trim()).toBe(copied.replace(/\s+/g, " ").trim());
  }
  await page.getByRole("button", { name: "Tentar IA novamente" }).click();
  await page
    .getByRole("dialog", { name: "Tentar adaptar com IA?" })
    .getByRole("button", { name: "Tentar IA novamente" })
    .click();
  const consent = page.getByRole("dialog", { name: "Antes de adaptar" });
  await expect(consent.getByRole("checkbox")).not.toBeChecked();
  await consent.getByRole("checkbox").check();
  await consent.getByRole("button", { name: "Adaptar com IA" }).click();
  await expect(page.getByText("Tentando a IA novamente.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Baixar PDF" })).toBeEnabled();
  retryResponse.resolve();
  await expect(page.getByText("Sua folha está disponível sem IA.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Água e gelo" })).toBeVisible();
  await expect.poll(() => requests).toEqual([source, source]);
});

test("organiza comandos do TDAH em passos numerados", async ({ page }) => {
  await page.goto("/");
  await openActivity(page);
  await page
    .getByRole("textbox", { name: "Atividade original", exact: true })
    .fill("O ciclo da água.\nLeia o texto. Observe o mapa.\n1) Qual é o tema?");
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByRole("radio", { name: /TDAH/ }).press("Space");
  await expect(page.getByRole("radio", { name: /TDAH/ })).toBeChecked();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByRole("button", { name: "Só formatar" }).click();
  await page.getByRole("button", { name: "Editar atividade" }).click();
  const editor = page.getByRole("dialog", { name: "Editar atividade" });
  await editor.getByLabel("Trecho de comandos").selectOption("1");
  await editor.getByRole("button", { name: "Mover para os passos" }).click();
  await expect(editor.getByRole("textbox", { name: "Passo 1" })).toHaveValue(
    "Leia o texto.",
  );
  await expect(editor.getByRole("textbox", { name: "Passo 2" })).toHaveValue(
    "Observe o mapa.",
  );
  await editor.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(
    page
      .getByRole("article")
      .getByRole("listitem")
      .filter({ hasText: "Observe o mapa." }),
  ).toBeVisible();
});

test("acrescenta a orientação de resposta à questão escolhida no perfil autismo", async ({
  page,
}) => {
  await page.goto("/");
  await openActivity(page);
  await page
    .getByRole("textbox", { name: "Atividade original", exact: true })
    .fill(original);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByRole("radio", { name: /Autismo/ }).press("Space");
  await expect(page.getByRole("radio", { name: /Autismo/ })).toBeChecked();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByRole("button", { name: "Só formatar" }).click();
  await page.getByRole("button", { name: "Editar atividade" }).click();
  const editor = page.getByRole("dialog", { name: "Editar atividade" });
  await editor.getByLabel("Questão a orientar").selectOption("0");
  await editor
    .getByLabel("Como responder", { exact: true })
    .fill("Marque uma alternativa.");
  await editor.getByRole("button", { name: "Acrescentar orientação" }).click();
  await editor.getByRole("button", { name: "Salvar alterações" }).click();
  const sheet = page.getByRole("article");
  await expect(sheet.getByText(/Como responder: Marque uma alternativa/)).toBeVisible();
  await expect(sheet.getByText("Vapor")).toBeVisible();
});

test("mantém o resultado local quando o pedido à IA perde a conexão", async ({
  page,
}) => {
  await page.route("**/api/adapt", (route) => route.abort("internetdisconnected"));
  await page.goto("/");
  await openActivity(page);
  await page
    .getByRole("textbox", { name: "Atividade original", exact: true })
    .fill(original);
  await reachReview(page);
  await submitWithConsent(page);
  await expect(page.getByText(/Sem conexão com o servidor/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Copiar texto" })).toBeEnabled();
  await expect(page.getByRole("article").getByText("Vapor")).toBeVisible();
});

test("Home, modal de entrada e Saiba mais passam nas verificações automáticas em tela pequena", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const check = async () => {
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(result.violations).toEqual([]);
  };
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Ir para o conteúdo" })).toBeFocused();
  await check();
  await openActivity(page);
  await check();
  await page.keyboard.press("Escape");
  await page.goto("/saiba-mais");
  await check();
});
