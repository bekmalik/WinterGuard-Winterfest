import {expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {blackout,score,firstChoice,fillRoutine,urgent} from "../src/components/demo/challenge";
import {lengthOf,position,route,service,snapshot,timeline} from "../src/components/demo/replay";
const board=blackout();

it("preserves the published challenge inputs and pauses before assigning the seventh report",()=>{
  expect(score(board,board.priority).covered).toBe(4);
  expect(score(board,board.machine).covered).toBe(6);
  const run=timeline(board,board.machine,true);
  expect(run.queue).toHaveLength(1);
  expect(run.proposal[0].call).toBe(run.queue[0]);
  expect(snapshot(board,run,15,false).jobs).toHaveLength(6);
  expect(snapshot(board,run,14,true).jobs).toHaveLength(6);
  expect(snapshot(board,run,15,true).jobs).toHaveLength(7);
});
it("routes through the remaining bridge, leaving same-bank journeys unchanged",()=>{
  expect(lengthOf(route([20,58],[300,58],true))).toBeGreaterThan(lengthOf(route([20,58],[300,58],false)));
  expect(route([20,58],[150,90],true)).toEqual(route([20,58],[150,90],false));
  const open=timeline(board,board.machine,false),closed=timeline(board,board.machine,true);
  expect(open.initial.some((l,i)=>l.arrival<closed.initial[i].arrival)).toBe(true);
  expect(open.initial.every((l,i)=>l.arrival<=closed.initial[i].arrival)).toBe(true);
});
it("honours skills, travel, service, continuity and cumulative wait for full and partial plans",()=>{
  for(const closed of [true,false])for(const plan of [board.priority,board.machine,[],fillRoutine(board,[]),...firstChoice(board).map(p=>[p])]){
    const run=timeline(board,plan,closed);
    const all=[...run.initial,...run.proposal];
    expect(new Set(all.map(l=>l.call)).size).toBe(all.length);
    const done=snapshot(board,run,200,true);
    expect(done.arrived).toBe(7);
    expect(done.wait).toBe(all.filter(l=>urgent(board.incidents[l.call])).reduce((s,l)=>s+l.arrival,0));
    expect(snapshot(board,run,15,true).wait).toBe(snapshot(board,run,15,false).wait);
    for(const [i,l] of all.entries()){
      expect(board.choices[l.call].some(c=>c.crew===l.crew)).toBe(true);
      expect(position(l,l.start)).toEqual(l.path[0]);
      expect(position(l,l.arrival)).toEqual(l.path.at(-1));
      const last=all.slice(0,i).reverse().find(v=>v.crew===l.crew);
      if(last){
        expect(l.start).toBeGreaterThanOrEqual(last.arrival+service);
        expect(l.path[0]).toEqual(last.path.at(-1));
      }
      if(l.followUp) expect(l.start).toBeGreaterThanOrEqual(15);
    }
  }
});
it("reproduces the complete coverage comparison from the published CSV",()=>{
  const [header,...lines]=readFileSync("public/trials.csv","utf8").trim().split(/\r?\n/);
  const fields=header.split(",");
  const rows=lines.map(line=>Object.fromEntries(line.split(",").map((n,i)=>[fields[i],Number(n)]))).filter(r=>r.urgent>0);
  expect(lines.length).toBe(1000);
  expect(rows.length).toBe(990);
  const wg=rows.filter(r=>r.wgUrgent===r.urgent).length;
  const priority=rows.filter(r=>r.priorityUrgent===r.urgent).length;
  expect([wg,priority,((wg/priority-1)*100).toFixed(1)]).toEqual([327,262,"24.8"]);
  const gains=rows.filter(r=>r.wgUrgent>r.priorityUrgent);
  expect([gains.length,gains.filter(r=>r.wgKm<r.priorityKm).length,gains.filter(r=>r.wgKm>r.priorityKm).length]).toEqual([191,147,44]);
});
