import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { Document, Packer, Paragraph, Table, TableCell, TableRow } from "docx";

const original =
  "O ciclo da água.\n1) Como começa o ciclo?\na) Evaporação\nb) Condensação";

async function openEditor(page: Page) {
  await page.goto("/");
  const trigger = page
    .getByRole("banner")
    .getByRole("button", { name: "Adaptar atividade" });
  await trigger.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Adaptar atividade", exact: true });
  await expect(dialog).toBeVisible();
  return { trigger, dialog };
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map(({ target }) => target),
    })),
  ).toEqual([]);
}

test("mantém Tab dentro do modal e devolve o foco ao fechar a confirmação", async ({
  page,
}) => {
  const { trigger, dialog } = await openEditor(page);
  await expect(dialog.getByRole("heading", { name: "Adaptar atividade" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.getByRole("textbox", { name: "Atividade original" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Fechar" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Importar arquivo" })).toBeFocused();
  await dialog.getByRole("textbox", { name: "Atividade original" }).fill(original);
  const clear = dialog.getByRole("button", { name: "Limpar texto" });
  await clear.press("Enter");
  const confirm = page.getByRole("dialog", { name: "Limpar o texto?" });
  await expect(confirm.getByRole("heading")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(confirm.getByRole("button", { name: "Limpar texto" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(confirm.getByRole("button", { name: "Fechar" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(clear).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("o editor identifica e focaliza o primeiro campo inválido", async ({ page }) => {
  const { dialog } = await openEditor(page);
  await dialog.getByRole("textbox", { name: "Atividade original" }).fill(original);
  await dialog.getByRole("button", { name: "Continuar" }).press("Enter");
  await dialog.getByRole("button", { name: "Continuar" }).press("Enter");
  await dialog.getByRole("button", { name: "Só formatar" }).press("Enter");
  const trigger = page.getByRole("button", { name: "Editar atividade" });
  await trigger.press("Enter");
  const editor = page.getByRole("dialog", { name: "Editar atividade" });
  const title = editor.getByRole("textbox", { name: "Título", exact: true });
  await title.fill("");
  await editor.getByRole("button", { name: "Salvar alterações" }).press("Enter");
  await expect(title).toBeFocused();
  await expect(title).toHaveAttribute("aria-invalid", "true");
  await expect(title).toHaveAccessibleDescription("Informe um título para a atividade.");
  await title.fill("Atividade");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("funciona a 320 px e mantém todas as opções da navegação", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { dialog } = await openEditor(page);
  const expectReflow = async () => {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    if (await dialog.isVisible()) {
      expect(await dialog.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(
        await dialog.evaluate((element) => element.clientWidth),
      );
    }
  };
  await expectReflow();
  await dialog
    .getByRole("textbox", { name: "Atividade original" })
    .fill("palavra".repeat(90));
  await dialog.getByRole("button", { name: "Continuar" }).press("Enter");
  await expect(dialog.getByRole("heading", { name: /Etapa 2 de 3/ })).toBeFocused();
  await expectNoAxeViolations(page);
  await dialog.getByRole("button", { name: "Continuar" }).press("Enter");
  await expectReflow();
  await dialog.getByRole("button", { name: "Adaptar com IA" }).press("Enter");
  const consent = page.getByRole("dialog", { name: "Antes de adaptar" });
  const checkbox = consent.getByRole("checkbox");
  await expect(checkbox).toBeFocused();
  await expect(checkbox).toHaveAccessibleDescription(/serviço externo de IA/);
  await expect(checkbox).not.toBeChecked();
  await expectNoAxeViolations(page);
  await page.keyboard.press("Escape");
  await dialog.getByRole("button", { name: "Só formatar" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Resultado" })).toBeFocused();
  await expectReflow();
  await expectNoAxeViolations(page);

  const nav = page.getByRole("navigation", { name: "Principal" });
  await expect(nav.getByRole("link", { name: "Início" })).toBeVisible();
  await nav.getByRole("link", { name: "Saiba mais" }).press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: /Saiba mais/ })).toBeVisible();
  const toc = page.getByRole("navigation", { name: "Nesta página" });
  await toc.getByRole("link", { name: "Limitações" }).press("Enter");
  await expect(
    page.getByRole("region", { name: "Limitações", exact: true }),
  ).toBeFocused();
  await toc.getByRole("link", { name: "Acessibilidade", exact: true }).press("Enter");
  const accessibility = page.getByRole("region", { name: "Acessibilidade", exact: true });
  await expect(accessibility).toBeFocused();
  await expect(
    accessibility.getByRole("link", { name: /Orientações do W3C/ }),
  ).toHaveAttribute("href", "https://www.w3.org/WAI/test-evaluate/");
  await expectReflow();
  await expectNoAxeViolations(page);
});

test("perfis continuam identificáveis com cores forçadas e navegação por setas", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  const { dialog } = await openEditor(page);
  await dialog.getByRole("textbox", { name: "Atividade original" }).fill(original);
  await dialog.getByRole("button", { name: "Continuar" }).press("Enter");
  const dyslexia = dialog.getByRole("radio", { name: "Dislexia", exact: true });
  const adhd = dialog.getByRole("radio", { name: "TDAH", exact: true });
  await expect(dyslexia).toBeChecked();
  await expect(dyslexia).toHaveCSS("opacity", "1");
  await expect(dyslexia).toHaveAccessibleDescription(/./);
  await page.keyboard.press("Tab");
  await expect(dyslexia).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(adhd).toBeChecked();
  await expect(adhd).toBeFocused();
});

test("leva do texto importado aos avisos por teclado", async ({ page }) => {
  const { dialog } = await openEditor(page);
  const buffer = await Packer.toBuffer(
    new Document({
      sections: [
        {
          children: [
            new Table({
              rows: [
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph("Ciclo da água")] }),
                  ],
                }),
              ],
            }),
          ],
        },
      ],
    }),
  );
  await dialog.locator('input[type="file"]').setInputFiles({
    name: "atividade.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer,
  });
  const field = dialog.getByRole("textbox", { name: "Atividade original" });
  await expect(field).toBeFocused();
  await expect(field).toHaveAccessibleDescription(
    /Compare os avisos com o documento original/,
  );
  await page.keyboard.press("Tab");
  const link = dialog.getByRole("link", { name: "Ver avisos da importação" });
  await expect(link).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    dialog.getByRole("region", { name: "Pontos de atenção da importação" }),
  ).toBeFocused();
});

test("um aviso temporário permanece enquanto o botão está com foco", async ({ page }) => {
  await page.clock.install();
  const { dialog } = await openEditor(page);
  await dialog.getByRole("textbox", { name: "Atividade original" }).fill(original);
  await dialog.getByRole("button", { name: "Continuar" }).press("Enter");
  await dialog.getByRole("button", { name: "Continuar" }).press("Enter");
  await dialog.getByRole("button", { name: "Só formatar" }).press("Enter");
  const heading = page.getByRole("heading", { name: "Resultado", exact: true });
  await expect(heading).toBeFocused();
  const dismiss = page.getByRole("button", { name: "Dispensar aviso" });
  await dismiss.focus();
  await page.clock.fastForward(8000);
  await expect(dismiss).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(heading).toBeFocused();
  await expect(dismiss).toHaveCount(0);
});

test("a folha acompanha a ampliação de texto para 200%", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { dialog } = await openEditor(page);
  await dialog.getByRole("textbox", { name: "Atividade original" }).fill(original);
  await dialog.getByRole("button", { name: "Continuar" }).press("Enter");
  await dialog.getByRole("button", { name: "Continuar" }).press("Enter");
  await dialog.getByRole("button", { name: "Só formatar" }).press("Enter");
  const sheet = page.getByRole("article", { name: "Atividade", exact: true });
  const before = await sheet.evaluate((element) =>
    parseFloat(getComputedStyle(element).fontSize),
  );
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  const after = await sheet.evaluate((element) =>
    parseFloat(getComputedStyle(element).fontSize),
  );
  expect(after).toBeCloseTo(before * 2, 1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(1280);
  await expect(page.getByRole("button", { name: "Baixar PDF" })).toBeVisible();
});
