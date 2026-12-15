import { test, expect } from "@playwright/test";

test("judge can change the first dispatch, undo a bottleneck and finish offline", async ({page,context})=>{
  const btn=(name:string|RegExp)=>page.getByRole("button",{name});
  await page.setViewportSize({width:390,height:844});
  await page.goto("/?lang=en");
  await page.getByRole("link",{name:/Judge mode/}).click();
  await expect(page.getByRole("heading",{name:/closest crew/})).toBeVisible();
  await btn(/B3/).click();
  await expect(page.getByText("5 / 7",{exact:true})).toBeVisible();
  await btn(/A3/).click();
  await expect(page.getByText("6 / 7",{exact:true})).toBeVisible();
  for (const [width,name] of [[320,"ҚАЗ"],[360,"RU"],[390,"EN"]] as const) {
    await page.setViewportSize({width,height:740});
    await btn(name).click();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  if(process.env.WG_EVIDENCE_DIR){
    await page.setViewportSize({width:1320,height:900});
    await page.locator("main").screenshot({path:process.env.WG_EVIDENCE_DIR+"/judge.png"});
    await page.setViewportSize({width:390,height:844});
  }
  await context.setOffline(true);
  await btn(/B3/).click();
  await btn("Practice without a timer").click();
  await expect(btn(/#21 · B3/)).toHaveAttribute("aria-pressed","true");
  await btn(/Free B3/).click();
  await expect(page.getByRole("status")).toContainText("6/7");
  await btn(/#21 · A3/).click();
  await btn("Finish").click();
  await expect(page.getByText(/Urgent calls still waiting/)).toBeVisible();
  await btn("Play again").click();
  await expect(btn(/B3/)).toHaveAttribute("aria-pressed","false");
  await context.setOffline(false);
});

test("optional pilot feedback stays in the page and resets",async({page})=>{
  const requests:string[]=[];
  page.on("request",r=>{if(r.method()!=="GET"||r.url().includes("/api/"))requests.push(r.method())});
  await page.setViewportSize({width:360,height:800});
  await page.goto("/demo?mode=pilot&lang=en");
  const btn=(name:string|RegExp)=>page.getByRole("button",{name});
  await btn("Start 60 seconds").click();
  await btn(/#21 · A3/).click();
  await btn("Stop early").click();
  await expect(page.getByLabel("Result code")).toHaveCount(0);
  await page.getByRole("combobox").first().selectOption("4");
  await page.getByRole("combobox").last().selectOption("2");
  await expect(page.getByLabel("Result code")).toHaveValue("WG1/stop/4/2/k.6");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(requests).toEqual([]);
  const send=btn("Send result");
  await expect(send).toBeDisabled();
  await page.getByRole("checkbox").check();
  await page.getByRole("combobox").first().selectOption("5");
  await expect(send).toBeDisabled();
  const receipts:string[]=[];
  await page.route("**/api/pilot",async route=>{
    const data=route.request().postDataJSON();
    receipts.push(data.requestId);
    await route.fulfill({status:receipts.length===1?503:200,json:{received:receipts.length>1}});
  });
  await page.getByRole("checkbox").check();
  await send.click();
  await btn("Retry").click();
  await expect(page.getByText("Received. Thank you!")).toBeVisible();
  expect(receipts).toHaveLength(2);
  expect(receipts[0]).toBe(receipts[1]);
  await btn("Play again").click();
  await expect(page.getByLabel("Result code")).toHaveCount(0);
  expect(requests).toEqual(["POST","POST"]);
});

test("English captions load on the three-minute film",async({page})=>{
  await page.goto("/watch?lang=en");
  await expect(page.getByText(/3:00/)).toBeVisible();
  const video=page.locator("video");
  await expect.poll(()=>video.evaluate(v=>(v as HTMLVideoElement).duration)).toBeCloseTo(180,1);
  await expect.poll(()=>video.evaluate(v=>(v as HTMLVideoElement).textTracks[0].cues?.length??0)).toBeGreaterThan(30);
});
