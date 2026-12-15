import { compare } from "./model";
import { eligible, distanceKm, optimize } from "@/server/intelligence/coordination";

export type Pick = { call: number; crew: number };
export type Board = ReturnType<typeof blackout>;
export const urgent = (i: { assessment?: { priority: string } }) => i.assessment?.priority === "urgent";
export const code = (call: number) => "#" + String(call + 1).padStart(2, "0");
export const badge = (crew: number) => ["A","B","V"][crew % 3] + (1 + Math.floor(crew / 3));

export function blackout() {
  const { incidents, team, recommended } = compare(12, 12, "blackout");
  const choices = incidents.map(i => team.flatMap((r, crew) => eligible(i, r)
    ? [{ crew, metres: Math.round(distanceKm(i, r)! * 100) * 10 }] : [])
    .sort((a,b) => a.metres - b.metres || a.crew - b.crew));
  const machine = recommended.pairs.map(p => ({
    call: incidents.findIndex(i => i.id === p.incidentId),
    crew: team.findIndex(t => t.id === p.resourceId),
  }));
  const order = incidents.map((_, call) => call).sort((a,b) =>
    Number(urgent(incidents[b])) - Number(urgent(incidents[a])) || a-b);
  return { incidents, team, choices, machine, order };
}

export function assign(board: Board, plan: Pick[], next: Pick) {
  if (!board.choices[next.call]?.some(c => c.crew === next.crew)) return plan;
  if (plan.some(p => p.crew === next.crew && p.call !== next.call)) return plan;
  const rest = plan.filter(p => p.call !== next.call);
  return plan.some(p => p.call === next.call && p.crew === next.crew) ? rest : [...rest, next];
}

// This optional shortcut only uses spare crews on routine calls, never the urgent queue.
export function fillRoutine(board: Board, plan: Pick[]) {
  const { incidents, team } = board;
  const free = team.filter((_, n) => !plan.some(p => p.crew === n));
  const open = incidents.filter((i, n) => !urgent(i) && !plan.some(p => p.call === n));
  const extra = optimize(open, free).nearest.pairs.map(p => ({
    call: incidents.findIndex(i => i.id === p.incidentId),
    crew: team.findIndex(t => t.id === p.resourceId),
  }));
  return [...plan, ...extra];
}

export function score(board: Board, plan: Pick[]) {
  let metres = 0, covered = 0;
  const used = new Set<number>(), calls = new Set<number>();
  for (const {call, crew} of plan) {
    const choice = board.choices[call]?.find(c => c.crew === crew);
    if (!choice || used.has(crew) || calls.has(call)) throw Error("Invalid exercise plan");
    used.add(crew);
    calls.add(call);
    if (urgent(board.incidents[call])) covered++;
    metres += choice.metres;
  }
  return { covered, total: plan.length, metres };
}
export function rank(a: ReturnType<typeof score>, b: ReturnType<typeof score>) {
  return Math.sign(a.covered - b.covered || a.total - b.total || b.metres - a.metres);
}
