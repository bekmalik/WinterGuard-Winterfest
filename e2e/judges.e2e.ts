import {test,expect,type Page} from "@playwright/test";

async function capture(page: Page, name: string) {
  if(process.env.WG_EVIDENCE_DIR)
    await page.locator("main").screenshot({path: process.env.WG_EVIDENCE_DIR+"/"+name+".png", animations:"disabled"});
}

test("the player can win the blackout round, review the result and retry",async({page})=>{
  await page.setViewportSize({width:1320,height:960});
  const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  const btn=(name:string | RegExp)=>page.getByRole("button",{name});
  await page.goto("/demo?step=4&lang=en");
  await expect(page.getByRole("heading",{name:"Can you beat WinterGuard?"})).toBeVisible();
  await btn("Practice without a timer").click();
  await btn(/#08 · B1/).click();
  await expect(btn(/#34 · B1/)).toBeDisabled();
  await btn(/#08 · B1/).click();
  await expect(btn(/#34 · B1/)).toBeEnabled();
  for(const pair of ["#08 · B1","#21 · A3","#34 · B2","#47 · B3","#60 · A4","#73 · B4"]) await btn(pair).click();
  await capture(page,"round");
  await btn(/Fill spare crews/).click();
  await btn("Finish").click();
  await expect(page.getByText("You beat WinterGuard")).toBeVisible();
  await page.getByText("Review urgent assignments").click();
  await expect(page.getByRole("cell",{name:/#86/})).toBeVisible();
  await capture(page,"outcome");
  await btn("Play again").click();
  await btn("Practice without a timer").click();
  await expect(btn(/#08 · B1/)).toHaveAttribute("aria-pressed","false");
  await btn(/View 89/).click();
  await expect(btn(/#01 · B1/)).toBeVisible();
  await btn("Show urgent").click();
  await btn("Finish").click();
  await expect(page.getByText(/WinterGuard wins this round/)).toBeVisible();
  expect(errors).toEqual([]);
});

test("timer locks the plan after a minute and phone layout fits all languages",async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.clock.install();
  await page.goto("/demo?step=4&lang=en");
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  await button("Start 60 seconds").click();
  await expect(button("Finish")).toBeVisible();
  for (const name of ["RU","ҚАЗ","EN"]) {
    await button(name).click();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await page.clock.fastForward(61000);
  await expect(page.getByText("Time is up")).toBeVisible();
  await expect(button("Finish")).not.toBeVisible();
  await button("Watch the storm").click();
  await expect(button("Play storm")).toBeVisible();
});

test("storm playback, branching, timeline and replay work without remote tiles",async({page})=>{
  await page.setViewportSize({width:1320,height:900});
  await page.goto("/demo?step=5&lang=en");
  const btn=(name:string|RegExp)=>page.getByRole("button",{name});
  await btn("Play storm").click();
  await expect(btn(/09:00 North bridge blocked/)).toHaveAttribute("aria-pressed","true",{timeout:15000});
  await btn("Pause").click();
  await btn(/12:00 Cold exposure/).click();
  await expect(page.getByText("Possible links · 2")).toBeVisible();
  await capture(page,"storm");
  await page.getByLabel("Backup heating").check();
  await expect(page.getByText("Possible links · 0")).toBeVisible();
  await expect(btn(/12:00 Shelter stays warm/)).toBeVisible();
  await page.getByLabel(/Close north/).uncheck();
  await expect(btn(/09:00 North bridge open/)).toBeVisible();
  await btn("Rewind").click();
  await expect(btn(/08:00 Blizzard begins/)).toHaveAttribute("aria-pressed","true");
  await page.setViewportSize({width:375,height:812});
  for(const name of ["RU","ҚАЗ","EN"]){
    await page.getByRole("button",{name,exact:true}).click();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await btn("Try the challenge").click();
  await expect(btn("Start 60 seconds")).toBeVisible();
});
