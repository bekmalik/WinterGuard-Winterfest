import { test, expect } from "@playwright/test";

test("visitor can complete the public exercise without accounts or API access", async ({ page }) => {
  const unexpected: string[] = [];
  page.on("pageerror", (e) => unexpected.push(e.message));
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (
      url.pathname.startsWith("/api/") ||
      url.hostname.endsWith("googleapis.com") ||
      url.hostname.endsWith("supabase.co")
    )
      unexpected.push(url.pathname);
  });
  const click = (name: string | RegExp) => page.getByRole("button", { name }).click();
  const fits = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await fits();
  await page.getByRole("link", { name: "Try interactive demo" }).click();
  await expect(page.getByRole("button", { name: "Send demo report" })).toBeDisabled();
  for (const name of ["RU", "ҚАЗ", "EN"]) {
    await click(name);
    await fits();
    await expect(page.locator("dd").nth(1)).toHaveText("3");
  }
  await page.getByRole("checkbox").check();
  await click("Simulate signal loss");
  await click("Send demo report");
  await expect(page.getByRole("heading", { name: /Not sent/ })).toBeVisible();
  await click("Reconnect & deliver");
  await page.getByRole("slider").press("End");
  await expect(page.getByText("50", { exact: false }).first()).toBeVisible();
  for (const name of [
    "Confirm crew",
    "Accept task",
    "Start on scene",
    "Mark resolved",
    "Explore a blackout",
    "Cut power",
    "+3 h",
  ])
    await click(name);
  await expect(page.getByText("Suggested links · 2")).toBeVisible();
  await fits();
  await click("Compare plans");
  await expect(page.getByText(/5.74 km/)).toBeVisible();
  await fits();
  await page.getByRole("slider").first().press("Home");
  await expect(page.getByText(/5.74 km/)).toHaveCount(0);
  await click("Reset demo");
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  expect(unexpected).toEqual([]);
});

test("workspace language persists and switches without discarding input", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "RU", exact: true }).click();
  await page.getByRole("link", { name: "Войти", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Войти" })).toBeVisible();
  await page.getByLabel("Электронная почта").fill("exercise@winterguard.example");
  await page.getByRole("combobox").selectOption("kk");
  await expect(page.getByLabel("Электрондық пошта")).toHaveValue("exercise@winterguard.example");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Кіру" })).toBeVisible();
  await page.getByRole("link", { name: "Құпиясөзсіз демо" }).click();
  await expect(page.getByRole("button", { name: "Оқу өтінішін жіберу" })).toBeDisabled();
});
