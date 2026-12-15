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
  await expect(page.getByText(/19.36 km/)).toBeVisible();
  await click("Blackout · 12");
  await expect(page.getByText("4 / 7", { exact: true })).toBeVisible();
  await expect(page.getByText("6 / 7", { exact: true })).toBeVisible();
  await expect(page.getByText(/4.25 km/)).toBeVisible();
  for (const lang of ["RU", "ҚАЗ", "EN"]) {
    await click(new RegExp("^" + lang + "$"));
    await expect(page.getByRole("combobox")).toHaveValue("blackout");
    await fits();
  }
  await page.getByRole("combobox").selectOption("town");
  await expect(page.getByText(/30.41 km/)).toBeVisible();
  await click("Blizzard · 36");
  await expect(page.getByRole("link", {name: /36 test runs/})).toHaveAttribute("href", "/plans.csv");
  await expect(page.getByRole("link", {name: /1,000 runs/})).toHaveAttribute("href", "/trials.csv");
  await fits();
  await page.getByRole("slider").first().press("Home");
  await expect(page.getByText(/5.74 km/)).toHaveCount(0);
  await click("Reset demo");
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  expect(unexpected).toEqual([]);
});

test("report review preserves uncertainty and requires fresh confirmation after edits", async ({ page }) => {
  await page.goto("/demo?lang=en");
  const send = page.getByRole("button", { name: "Send demo report" });
  await page.getByRole("checkbox").check();
  await expect(send).toBeEnabled();
  await page.getByRole("textbox").fill("The lights went out on our whole block. At least 4 people.");
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await expect(page.locator("dd").first()).toHaveText("Power outage");
  await expect(page.locator("dd").nth(1)).toHaveText("—");
  await page.getByRole("checkbox").check();
  await expect(send).toBeDisabled();
  await page.getByRole("textbox").fill("Пропал свет. 4 человека.");
  await page.getByRole("checkbox").check();
  await expect(send).toBeEnabled();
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
