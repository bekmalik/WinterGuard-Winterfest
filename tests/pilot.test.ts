import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parsePilot as parse } from "../src/server/pilot";

it("recomputes pilot coverage without trusting a submitted score",()=>{
  expect(parse("WG1/stop/4/2/k.6")).toMatchObject({end:"stop",covered:1,win:false});
  expect(parse("WG1/timer/1/0/-").covered).toBe(0);
  expect(()=>parse("WG1/finish/4/3/k.6,k.6")).toThrow();
  expect(()=>parse("WG1/finish/4/3/7.0")).toThrow();
  expect(()=>parse("WG1/finish/4/6/7.1")).toThrow();
});

// Optional local analysis. Keep raw volunteer codes outside the repository.
const source=process.env.WG_RESULT_CODES;
if(source) it("summarizes consented first attempts",()=>{
  const lines=readFileSync(source,"utf8").trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const rows=lines.map(parse);
  expect(rows.length).toBeGreaterThan(0);
  const finished=rows.filter(r=>r.end!=="stop");
  const graph=(title:string,count:number)=>title+" "+count+" "+"#".repeat(count);
  const report=[
    "Voluntary first attempts returned: "+rows.length,
    "Check repeated codes manually: "+(lines.length-new Set(lines).size),
    ...["finish","timer","stop"].map(key=>graph(key,rows.filter(r=>r.end===key).length)),
    "Mean urgent coverage (finish + timer): "+(finished.length?(finished.reduce((n,r)=>n+r.covered,0)/finished.length).toFixed(2):"n/a"),
    "Wins (finish + timer): "+finished.filter(r=>r.win).length,
    "Mean clarity (all returned): "+(rows.reduce((n,r)=>n+r.rating,0)/rows.length).toFixed(2),
    ...["none","time","skills","controls","scoring","other"].map((name,i)=>graph(name,rows.filter(r=>r.difficulty===i).length))
  ];
  console.log(report.join("\n"));
});
