import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function audit(page: Page, screen: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const violations = (
    await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze()
  ).violations;
  expect
    .soft(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      screen,
    )
    .toEqual([]);
  expect
    .soft(
      await page.evaluate(() => {
        const root = document.querySelector("dialog[open]") ?? document.documentElement;
        return [
          root,
          ...root.querySelectorAll("form, form > div, dialog[open] > div > div"),
        ]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.className);
      }),
      screen,
    )
    .toEqual([]);
}

test("navegação por teclado, consentimento e recuperação", async ({ page }) => {
  test.setTimeout(150000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/adapt", (route) =>
    route.fulfill({
      status: 429,
      json: { error: { message: "Limite de uso atingido." } },
    }),
  );
  await page.goto("/");
  await audit(page, "Início");
  const start = page
    .getByRole("button", { name: "Adaptar atividade", exact: true })
    .first();
  await start.focus();
  await page.keyboard.press("Enter");
  const input = page.getByLabel("Atividade original", { exact: true });
  await expect(input).toBeVisible();
  await audit(page, "Editor");
  await page.keyboard.press("Escape");
  await expect(start).toBeFocused();
  await page.keyboard.press("Enter");
  await input.fill("1. Quantas letras há em sol?");
  const next = page.getByRole("button", { name: "Continuar" });
  await next.press("Enter");
  await expect(page.locator("#activity-step-title")).toBeFocused();
  await audit(page, "Perfil");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio").first()).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio").nth(1)).toBeChecked();
  await next.press("Enter");
  await audit(page, "Revisão");
  const send = page.getByRole("button", { name: "Adaptar com IA", exact: true }).last();
  await send.press("Enter");
  await expect(send).toBeDisabled();
  await audit(page, "Consentimento");
  await page.keyboard.press("Escape");
  await expect(send).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByRole("checkbox").press("Space");
  await send.press("Enter");
  await expect(
    page.getByRole("status").filter({ hasText: "Sua folha está disponível sem IA." }),
  ).toBeVisible();
  await audit(page, "Recuperação sem IA");
  await expect(page.getByRole("button", { name: "Baixar PDF" })).toBeEnabled();
  await expect(page.locator("#result-heading")).toBeFocused();
  await page.getByRole("button", { name: "Editar texto original" }).press("Enter");
  await next.press("Enter");
  await next.press("Enter");
  await page.getByRole("button", { name: "Só formatar" }).press("Enter");
  await expect(page.locator("#fallback-status")).toHaveCount(0);
  await audit(page, "Resultado");
  await page.goto("/saiba-mais");
  await audit(page, "Saiba mais");
});
