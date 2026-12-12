import { expect, test, type Page } from "@playwright/test";

async function fresh(page: Page) {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem("nexus.onboarded.v1", "true");
  });
  await page.reload();
}

async function send(page: Page, text: string) {
  await page.fill("#nx-composer", text);
  await page.keyboard.press("Enter");
}

test("chat, regenerate and switch versions", async ({ page }) => {
  await fresh(page);
  await send(page, "hello");
  await expect(page.locator("main").getByText("mock", { exact: false }).first()).toBeVisible();
  await page.getByRole("button", { name: "Regenerate response" }).first().click();
  await expect(page.getByTestId("branch-nav").first()).toContainText("2/2");
  await page.getByRole("button", { name: "Previous version" }).first().click();
  await expect(page.getByTestId("branch-nav").first()).toContainText("1/2");
});

test("text adventure shows inventory and choices", async ({ page }) => {
  await fresh(page);
  await send(page, "/adventure a pixel castle");
  await expect(page.getByTestId("adventure-status")).toContainText("torch");
  await expect(page.getByRole("button", { name: /Open the gate/ })).toBeVisible();
});

test("image generation shows the picture", async ({ page }) => {
  await fresh(page);
  await send(page, "/image a purple square");
  await expect(page.getByTestId("generated-image")).toBeVisible();
});

test("html preview runs in a sandbox", async ({ page }) => {
  await fresh(page);
  await send(page, "HTMLDEMO");
  // Wait until the reply has finished streaming.
  await expect(page.getByRole("button", { name: "Regenerate response" })).toBeVisible();
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.frameLocator("iframe[title='Code preview']").locator("#t")).toHaveText("Hello preview");
  await expect(page.getByTestId("preview-console")).toContainText("preview ok");
});

test("Indonesian app language", async ({ page }) => {
  await fresh(page);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("nexus.settings.v1") ?? "{}");
    localStorage.setItem("nexus.settings.v1", JSON.stringify({ ...s, version: 3, uiLanguage: "id" }));
  });
  await page.reload();
  await expect(page.getByRole("button", { name: "Chat baru" }).first()).toBeVisible();
});
