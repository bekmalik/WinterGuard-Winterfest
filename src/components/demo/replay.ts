import { score, urgent, type Board, type Pick } from "./challenge";

// Fictional street grid, separate from the board's straight-line scoring.
// A pair of bridges connects the two banks. All legs use the same speed.
export type Point = [number, number];
export const bridges = [58, 216];
export const reviewAt = 15;
export const service = 8;
const speed = 20;
export const depot = (crew: number): Point => [26 + 28 * (crew % 3), 35 + Math.floor(crew / 3) * 59];
const sites: Point[] = [[151,58],[309,36],[420,58],[151,150],[310,123],[421,173],[325,216]];
export function site(board:Board, call:number):Point {
  const index=board.order.indexOf(call);
  return sites[index] ?? [call%2 ? 118 : 378, 25+(call*37)%195];
}

export function lengthOf(path:Point[]) {
  return path.slice(1).reduce((d,[x,y],i)=>d+Math.hypot(x-path[i][0],y-path[i][1]),0);
}
export function route(from:Point, to:Point, closed:boolean):Point[] {
  const [x,y]=from, [u]=to;
  if ((x<230)===(u<230)) return [from,[u,y],to];
  const paths=bridges.slice(closed?1:0).map((h):Point[]=>[from,[x,h],[u,h],to]);
  return paths.sort((a,b)=>lengthOf(a)-lengthOf(b))[0];
}
export type Leg = Pick & { path:Point[]; start:number; arrival:number; followUp:boolean };
export function position(leg:Leg, minute:number):Point {
  const {path,start,arrival}=leg;
  let distance=lengthOf(path)*Math.max(0, Math.min(1,(minute-start)/(arrival-start)));
  for(let i=1;i<path.length;i++) {
    const [x,y]=path[i-1], dx=path[i][0]-x, dy=path[i][1]-y;
    const len=Math.hypot(dx,dy);
    if(len && distance<len) return [x+dx*distance/len,y+dy*distance/len];
    distance-=len;
  }
  return path[path.length-1];
}

export function timeline(board:Board, plan:Pick[], closed:boolean) {
  score(board,plan);
  const teams=board.team.map((_,i)=>({point:depot(i),ready:0}));
  function leg({call,crew}:Pick,followUp:boolean):Leg {
    const {point,ready}=teams[crew];
    const start=followUp?Math.max(ready,reviewAt):0;
    const path=route(point,site(board,call),closed);
    return {call,crew,start,path,followUp,arrival:start+Math.max(1,Math.ceil(lengthOf(path)/speed))};
  }
  function reserve(l:Leg) {
    teams[l.crew]={point:site(board,l.call),ready:l.arrival+service};
    return l;
  }
  const initial=plan.map(p=>reserve(leg(p,false)));
  const queue=board.order.filter(i=>urgent(board.incidents[i]) && !plan.some(p=>p.call===i));
  const waiting=new Set(queue);
  const proposal:Leg[]=[];
  // Use the earliest feasible arrival across still-unassigned calls. Preserve every
  // existing job, even routine work, and the crew's location after completing it.
  while(waiting.size) {
    const options=[...waiting].flatMap(call=>board.choices[call].map(({crew})=>leg({call,crew},true)));
    const next=options.sort((a,b)=>a.arrival-b.arrival||a.call-b.call||a.crew-b.crew)[0];
    if(!next) break;
    proposal.push(reserve(next));
    waiting.delete(next.call);
  }
  return {initial,queue,proposal};
}

export function snapshot(board:Board, run:ReturnType<typeof timeline>, minute:number, confirmed:boolean) {
  const legs=confirmed&&minute>=reviewAt?[...run.initial,...run.proposal]:run.initial;
  const jobs=legs.filter(l=>urgent(board.incidents[l.call]));
  const arrived=jobs.filter(l=>l.arrival<=minute).length;
  const calls=board.order.filter(i=>urgent(board.incidents[i]));
  const wait=calls.reduce((sum,c)=>sum+Math.min(minute,jobs.find(l=>l.call===c)?.arrival??minute),0);
  return {legs,jobs,arrived,wait:Math.round(wait),calls};
}
