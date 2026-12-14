import { test, expect, type BrowserContext, type Page } from "@playwright/test";

const password = process.env.WINTERGUARD_DEMO_PASSWORD;
test.skip(!password, "Configure and seed the synthetic Supabase project before running browser tests.");

async function signIn(page: Page, account: string) {
  await page.goto("/signin");
  await page.getByLabel("Email", { exact: true }).fill(account + "@winterguard.example");
  await page.getByLabel("Password", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
  console.info("Signed in", account);
}

test("cloud report lifecycle, role isolation, offline retry and simulator", async ({ browser }, testInfo) => {
  const contexts: BrowserContext[] = [];
  const errors: string[] = [];
  let incidentId: string | undefined;
  async function view(mobile = false) {
    const context = await browser.newContext({ baseURL:testInfo.project.use.baseURL, viewport: mobile ? { width:390,height:844 } : { width:1440,height:1000 } });
    contexts.push(context);
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(new URL(page.url()).pathname + " " + (error.stack ?? error.message)));
    page.on("response", response => {
      const path = new URL(response.url()).pathname;
      if (path.startsWith("/api/") && response.status() >= 400) {
        console.info("API response", response.request().method(), path, response.status());
      }
    });
    return { context,page };
  }
  const citizen = await view(true);
  const coordinator = await view();
  const responder = await view();
  const outsider = await view();
  try {
    await citizen.page.goto("/");
    await expect(citizen.page.getByRole("heading", { level:1 })).toBeVisible();
    await citizen.page.screenshot({ path:testInfo.outputPath("landing-mobile.png"),fullPage:true });
    await Promise.all([
      signIn(citizen.page,"citizen"),
      signIn(coordinator.page,"coordinator"),
      signIn(responder.page,"responder"),
      signIn(outsider.page,"volunteer"),
    ]);

    const exerciseId = Date.now().toString(36);
    const description = "Synthetic cloud browser exercise " + exerciseId + ". Car stuck in snow. 3 people. No injuries.";
    await citizen.page.getByRole("textbox", { name:"Describe the incident" }).fill(description);
    await citizen.context.setOffline(true);
    await citizen.page.getByRole("button",{name:"Save draft",exact:true}).press("Enter");
    await expect(citizen.page.getByRole("button",{name:"Restore draft"})).toBeVisible();
    await citizen.context.setOffline(false);
    await citizen.page.reload();
    await citizen.page.getByRole("button",{name:"Restore draft"}).click();
    await expect(citizen.page.getByRole("textbox",{name:"Describe the incident"})).toHaveValue(description);
    await expect(citizen.page.getByRole("checkbox",{name:/I reviewed these facts/})).not.toBeChecked();
    await expect(citizen.page.getByRole("button",{name:"Send report",exact:true})).toBeDisabled();
    expect(await citizen.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
    await expect(citizen.page.getByText(/Suggestions run on this device/)).toBeVisible();
    const providerTraffic: string[] = [];
    citizen.page.on("request", request => {
      if (request.url().endsWith("/api/ai/parse") || new URL(request.url()).hostname === "generativelanguage.googleapis.com") {
        providerTraffic.push(new URL(request.url()).pathname);
      }
    });
    await citizen.page.getByRole("button",{name:"Use on-device suggestions"}).click();
    await expect(citizen.page.getByText(/On-device suggestions/)).toBeVisible();
    await expect(citizen.page.getByLabel("People affected")).toHaveValue("3");
    expect(providerTraffic).toEqual([]);
    await expect(citizen.page.getByRole("checkbox",{name:/I reviewed these facts/})).not.toBeChecked();
    const disabled = await citizen.page.request.post("/api/ai/parse",{data:{description}});
    expect(disabled.status()).toBe(503);
    await citizen.page.getByRole("radio", { name:/Stuck vehicle/ }).click();
    await citizen.page.getByRole("radiogroup", { name:"Anyone injured?" }).getByRole("radio",{name:"No",exact:true}).click();
    await citizen.page.getByRole("checkbox",{name:/I reviewed these facts/}).check();
    const picker = citizen.page.locator(".leaflet-container");
    await expect(picker).toBeVisible();
    await picker.click({position:{x:170,y:115}});
    await expect(citizen.page.getByRole("button",{name:"Send report",exact:true})).toBeDisabled();
    await citizen.page.getByRole("button",{name:"Confirm this location"}).click();
    await citizen.page.evaluate(() => window.scrollTo(0, 0));
    await citizen.page.screenshot({path:testInfo.outputPath("report-mobile.png"),fullPage:true});
    const submission = citizen.page.waitForResponse(r=>r.url().endsWith("/api/reports") && r.request().method()==="POST");
    await citizen.page.getByRole("button",{name:"Send report",exact:true}).click();
    const response = await submission;
    expect(response.status()).toBe(201);
    const {incident} = await response.json();
    incidentId = incident.id;
    expect(typeof incident.latitude).toBe("number");
    expect(typeof incident.longitude).toBe("number");
    expect(["live","stale","unavailable"]).toContain(incident.weather.source);
    console.info("Cloud weather source", incident.weather.source);
    console.info("Report submitted through the mobile form");
    await expect(citizen.page.getByText("Report delivered to WinterGuard coordinators",{exact:true})).toBeVisible();

    const row = coordinator.page.locator('[data-id="' + incident.id + '"]');
    await expect(row).toBeVisible();
    await row.click();
    await expect(coordinator.page.getByText(description,{exact:true}).last()).toBeVisible();
    await coordinator.page.getByRole("button",{name:"Start review",exact:true}).click();
    await coordinator.page.getByRole("radio",{name:/Demo professional/}).click();
    const assignment = coordinator.page.waitForResponse(r=>r.url().endsWith("/api/incidents/"+incident.id+"/assign") && r.request().method()==="POST",{timeout:120000});
    await coordinator.page.getByRole("button",{name:"Confirm assignment",exact:true}).click();
    expect((await assignment).status()).toBe(200);
    await expect(coordinator.page.getByText("Assigned to",{exact:false})).toBeVisible();
    await expect(coordinator.page.locator(".leaflet-container")).toBeVisible();
    await expect(coordinator.page.locator("img.leaflet-tile-loaded").first()
      .or(coordinator.page.getByText(/Map tiles are unavailable/)).first()).toBeVisible();
    const mapTiles = await coordinator.page.locator("img.leaflet-tile-loaded").count();
    if (mapTiles > 0) {
      await expect(coordinator.page.locator("img.leaflet-tile-loaded").first()).toHaveAttribute("src", /^https:\/\/tile\.openstreetmap\.org\//);
      await expect(coordinator.page.getByRole("link", { name: "OpenStreetMap", exact: true })).toBeVisible();
    }
    console.info("Assignment confirmed, loaded map tiles", mapTiles);
    testInfo.annotations.push({ type:"map-tiles-loaded",description:String(mapTiles) });
    if (mapTiles === 0) await expect(coordinator.page.getByText(/Map tiles are unavailable/)).toBeVisible();
    await coordinator.page.screenshot({path:testInfo.outputPath("command-desktop.png"),fullPage:true});

    const task = responder.page.locator("li").filter({hasText:description}).filter({has:responder.page.getByRole("button",{name:"Accept task"})});
    await expect(task).toBeVisible();
    await task.getByRole("button",{name:"Accept task"}).click();
    await responder.page.getByRole("button",{name:"Start: on scene"}).click();
    await responder.page.getByRole("button",{name:"Mark resolved"}).click();
    await expect(citizen.page.getByText("Marked as resolved.",{exact:true})).toBeVisible();
    console.info("Cross-role workflow resolved");
    await expect(citizen.page.getByRole("heading",{name:"History",exact:true})).toBeVisible();
    const hidden = await outsider.page.request.get("/api/incidents/" + incident.id);
    expect(hidden.status()).toBe(404);

    await citizen.page.getByRole("button",{name:"Sign out",exact:true}).click();
    await expect(citizen.page.getByRole("heading",{name:"Sign in to continue"})).toBeVisible();
    await signIn(citizen.page,"citizen");
    await citizen.page.goto("/report");
    const offlineDescription = "Synthetic offline retry " + Date.now();
    await citizen.page.getByRole("textbox",{name:"Describe the incident"}).fill(offlineDescription);
    await citizen.page.getByRole("radio",{name:/Something else/}).click();
    await citizen.page.getByRole("checkbox",{name:/I reviewed these facts/}).check();
    await citizen.page.getByRole("button",{name:"I can't share location"}).click();
    await citizen.context.setOffline(true);
    await citizen.page.getByRole("button",{name:"Send report",exact:true}).click();
    await expect(citizen.page.getByRole("heading",{name:"Not sent yet"})).toBeVisible();
    const retry = citizen.page.waitForResponse(r=>r.url().endsWith("/api/reports") && r.request().method()==="POST");
    await citizen.context.setOffline(false);
    expect((await retry).status()).toBe(201);
    await expect(citizen.page.getByText("Report delivered to WinterGuard coordinators",{exact:true})).toBeVisible();
    await expect(citizen.page.getByRole("heading",{name:"Not sent yet"})).toHaveCount(0);
    const delivered = await citizen.page.request.get("/api/incidents");
    const payload = await delivered.json();
    expect(payload.incidents.filter((i: {description:string})=>i.description===offlineDescription)).toHaveLength(1);
    console.info("Offline retry delivered exactly once");
    const offlineReport = payload.incidents.find((i: {description:string}) => i.description === offlineDescription);
    const closed = await coordinator.page.request.patch("/api/incidents/" + offlineReport.id + "/status", { data:{status:"cancelled"} });
    expect(closed.status()).toBe(200);

    await coordinator.page.goto("/simulator");
    await expect(coordinator.page.getByRole("heading",{name:"Crisis simulator",exact:true})).toBeVisible();
    await expect(coordinator.page.getByRole("list",{name:"Simulated incidents by server priority"}).locator("li")).toHaveCount(8);
    const rerun = coordinator.page.waitForResponse(r => r.url().endsWith("/api/simulation") && r.request().postDataJSON()?.hours === 48);
    await coordinator.page.getByLabel("Hours elapsed",{exact:true}).press("End");
    expect((await rerun).status()).toBe(200);
    await coordinator.page.screenshot({path:testInfo.outputPath("simulator-desktop.png"),fullPage:true});
    expect(errors).toEqual([]);
  } finally {
    if (incidentId && !coordinator.page.isClosed()) {
      const saved = await coordinator.page.request.get("/api/incidents/" + incidentId);
      if (saved.ok()) {
        const { incident } = await saved.json();
        if (!["resolved","cancelled"].includes(incident.status)) {
          await coordinator.page.request.patch("/api/incidents/" + incidentId + "/status",{data:{status:"cancelled"}});
        }
      }
    }
    await Promise.all(contexts.map(context=>context.close()));
  }
});
