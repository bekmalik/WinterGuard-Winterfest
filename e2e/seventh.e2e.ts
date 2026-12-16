import {test,expect} from "@playwright/test";

test("two routes, explicit follow-up, offline playback, mobile and restart",async({page,context})=>{
  await page.setViewportSize({width:1320,height:1050});
  await page.goto("/demo?step=6&lang=en");
  const button=(name:string|RegExp)=>page.getByRole("button",{name,exact:true});
  const cards=page.locator("article").filter({hasText:"Initially waiting"});
  const area=page.getByRole("heading",{name:"The Seventh Call"}).locator("../../..");
  const capture=async(name:string)=>{
    if(process.env.WG_EVIDENCE_DIR)await area.screenshot({path:process.env.WG_EVIDENCE_DIR+"/"+name+".png",animations:"disabled"});
  };
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText("4/7 assigned");
  await expect(cards.last()).toContainText("6/7 assigned");
  await expect(button("Confirm both plans")).toHaveCount(0);
  await context.setOffline(true);
  await capture("routes");
  const bridge=page.getByLabel("North bridge closed");
  const before=await cards.last().innerText();
  await bridge.uncheck();
  await expect(cards.last()).not.toHaveText(before);
  expect(await cards.last().innerText()).not.toEqual(before);
  await capture("crossing");
  await bridge.check();
  const now=Date.now();
  await page.clock.install({time:now});
  await page.clock.pauseAt(now+3000);
  await button("Play both").click();
  for(let i=1;i<=15;i++) {
    await page.clock.runFor(440);
    if(process.env.WG_EVIDENCE_DIR)await capture("minute"+i);
  }
  await expect(button("Confirm both plans")).toBeVisible({timeout:5000});
  await expect(cards.last()).toContainText("6/7 assigned");
  await capture("seventh");
  await button("Confirm both plans").click();
  await expect(cards.last()).toContainText("7/7 assigned");
  if(process.env.WG_EVIDENCE_DIR){
    for(let i=16;i<=32;i++){
      await page.clock.runFor(440);
      await capture("minute"+i);
    }
  }
  await page.clock.runFor(60000);
  await expect(cards.getByText("7/7",{exact:true})).toHaveCount(2);
  await expect(page.getByRole("status")).toContainText("Total wait");
  await capture("outcome-seventh");
  await button("Reset").click();
  await button("Jump to +15").click();
  await bridge.uncheck();
  await expect(button("Confirm both plans")).toHaveCount(0);
  await page.setViewportSize({width:360,height:800});
  for(const name of ["RU","ҚАЗ","EN"]){
    await button(name).click();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await context.setOffline(false);
});

test("a player's partial first round persists into the follow-up",async({page})=>{
  await page.goto("/demo?mode=judge&lang=en");
  const button=(name:RegExp)=>page.getByRole("button",{name});
  await button(/A3/).click();
  await button(/Practice without/).click();
  await button(/Finish/).click();
  await button(/continue your plan/).click();
  await expect(page.getByText("1/7 assigned",{exact:true})).toBeVisible();
  await button(/Jump to/).click();
  await button(/Confirm both/).click();
  await button(/See outcome/).click();
  await expect(page.getByText("7/7 assigned",{exact:true})).toHaveCount(2);
});
