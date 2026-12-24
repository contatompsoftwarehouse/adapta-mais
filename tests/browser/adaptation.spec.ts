import { test, expect, type Page } from "@playwright/test";
import { getProfile } from "../../src/core/profiles";

const original = "1. Uma caixa tem 12 lápis. Retire 5. Quantos ficam?";
const send = (page: Page) =>
  page.getByRole("button", { name: "Adaptar com IA", exact: true }).last();
async function openReview(page: Page, text = original) {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Adaptar atividade", exact: true })
    .first()
    .click();
  await page.locator("textarea").fill(text);
  for (let i = 0; i < 2; i++)
    await page.getByRole("button", { name: "Continuar" }).click();
}
async function confirm(page: Page) {
  const check = page.getByRole("checkbox");
  await expect(check).not.toBeChecked();
  await check.check();
  await send(page).click();
}

test("dados pessoais bloqueiam IA no editor e na API, sem impedir formatação", async ({
  page,
  request,
}) => {
  const text = "E-mail: exemplo@example.org";
  await openReview(page, text);
  await expect(send(page)).toBeDisabled();
  await expect(
    page.getByRole("alert").filter({ hasText: "Possível e-mail" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Só formatar" }).click();
  await expect(page.getByText("Formatação sem IA", { exact: false })).toBeVisible();
  const result = await request.post("/api/adapt", {
    data: { text, confirmedNoPersonalData: true, profileId: "adhd" },
  });
  expect(result.status()).toBe(400);
  expect(await result.text()).not.toContain(text);
});

test("erro, novo consentimento, comparação, edição e limpeza", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/adapt", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      text: original,
      profileId: "dyslexia",
      confirmedNoPersonalData: true,
    });
    calls++;
    if (calls === 1)
      return route.fulfill({
        status: 502,
        json: { error: { message: "IA indisponível." } },
      });
    const { id, label, visual } = getProfile("dyslexia");
    await route.fulfill({
      json: {
        profile: { id, label, visual },
        activity: {
          title: "Lápis",
          instructions: [],
          passage: [],
          questions: [{ number: 1, statement: "Há 12 lápis. Tire 5. Quantos restam?" }],
        },
      },
    });
  });
  await openReview(page);
  await send(page).click();
  const privacy = page.getByRole("link", { name: /Entenda como/ });
  await expect(privacy).toHaveAttribute("target", "_blank");
  expect(calls).toBe(0);
  await confirm(page);
  await expect(page.getByText("IA indisponível.")).toBeVisible();
  await page.getByRole("button", { name: "Tentar IA novamente" }).click();
  expect(calls).toBe(1);
  await confirm(page);
  await expect(page.getByRole("region", { name: "Texto original" })).toContainText(
    original,
  );
  await expect(
    page.getByRole("checkbox", { name: /Conferi o texto adaptado/ }),
  ).not.toBeChecked();
  await expect(page.getByText(original, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Editar texto original" }).click();
  await expect(page.locator("textarea")).toHaveValue(original);
  await page.getByRole("button", { name: "Limpar texto" }).click();
  await page
    .getByRole("dialog", { name: "Limpar o texto?" })
    .getByRole("button", { name: "Limpar texto" })
    .click();
  await expect(page.locator("textarea")).toBeFocused();
  await expect(page.locator("textarea")).toHaveValue("");
  await expect(page.locator("#result-heading")).toHaveCount(0);
  expect(calls).toBe(2);
});

test("cancelamento preserva o rascunho e permite formatar", async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/adapt", async (route) => {
    await pending;
    await route.abort();
  });
  await openReview(page);
  await send(page).click();
  await confirm(page);
  try {
    await page.getByRole("button", { name: "Cancelar adaptação" }).click();
  } finally {
    release();
  }
  await expect(page.getByText(original, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Só formatar" }).click();
  await expect(page.getByText("Formatação sem IA", { exact: false })).toBeVisible();
});
