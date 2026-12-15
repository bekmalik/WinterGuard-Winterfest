import { expect,it } from "vitest";
import { blackout, assign, fillRoutine, score, rank, urgent, ceiling, firstChoice } from "../src/components/demo/challenge";

const board = blackout();
it("uses actual eligibility to show both outcomes before the clock starts",()=>{
  expect(firstChoice(board)).toMatchObject([{call:20,crew:7,limit:5},{call:20,crew:6,limit:6}]);
  expect(ceiling(board,[])).toBe(6);
  expect(ceiling(board,board.machine)).toBe(6);
  expect(ceiling(board,fillRoutine(board,[]))).toBe(0);
});
it("matches independent exhaustive search on partial boards",()=>{
  const best=(used:Set<number>,calls:number[]):number=>{
    if(!calls.length)return 0;
    const [call,...rest]=calls;
    return Math.max(best(used,rest), ...board.choices[call].filter(c=>!used.has(c.crew))
      .map(c=>1+best(new Set([...used,c.crew]),rest)));
  };
  for(const call of board.order.slice(0,7)){
    for(const {crew} of board.choices[call]){
      const remaining=board.order.slice(0,7).filter(i=>i!==call);
      expect(ceiling(board,[{call,crew}])).toBe(1+best(new Set([crew]),remaining));
    }
  }
});
it("gives both players the same constraints and allows undo without double booking", () => {
  expect(board.order.slice(0,7)).toEqual([7,20,33,46,59,72,85]);
  const pick = {call:7, crew:1};
  const start = assign(board, [], pick);
  expect(start).toEqual([pick]);
  expect(assign(board, start, {call:33, crew:1})).toEqual(start);
  expect(assign(board, start, {call:20, crew:2})).toEqual(start);
  expect(assign(board, start, pick)).toEqual([]);
  expect(() => score(board, [pick, pick])).toThrow();
  expect(fillRoutine(board, []).some(p=>urgent(board.incidents[p.call]))).toBe(false);
});
it("lets the player beat the weighted solver on the published tie break", () => {
  const machine = score(board, board.machine);
  expect(machine).toEqual({covered:6,total:12,metres:22740});
  const picks = [1,6,4,7,9,10].map((crew,i)=>({crew,call:board.order[i]}));
  const human = score(board, fillRoutine(board,picks));
  expect(rank(machine,machine)).toBe(0);
  expect(rank(score(board,[]),machine)).toBe(-1);
  expect(human.covered).toBe(6);
  expect(human.total).toBe(12);
  expect(human.metres).toBeLessThan(machine.metres);
  expect(rank(human,machine)).toBe(1);
});
