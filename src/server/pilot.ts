import { z } from "zod";
import { blackout, score, rank } from "@/components/demo/challenge";

export const pilotBucket = "wg-winterfest-pilot-v1";
export const closesAt = Date.parse("2026-12-20T12:00:00Z");
export const pilotSubmission = z.strictObject({
  requestId: z.uuidv4(),
  consent: z.literal(true),
  code: z.string().max(88),
});

const board = blackout();
const baseline = score(board, board.machine);

// Recompute results from legal picks only. Never persist the original code or picks.
export function parsePilot(line: string) {
  const parts = /^WG1\/(stop|timer|finish)\/([1-5])\/([0-5])\/(-|(?:[1-9a-z][0-9a-z]?|0)\.[0-9ab](?:,(?:[1-9a-z][0-9a-z]?|0)\.[0-9ab]){0,11})$/.exec(line);
  if (!parts) throw Error("Invalid result");
  const [, end, rating, difficulty, data] = parts;
  const plan = data === "-" ? [] : data.split(",").map(pair => {
    const [call, crew] = pair.split(".").map(x => Number.parseInt(x, 36));
    return { call, crew };
  });
  const result = score(board, plan);
  return {
    end,
    rating: Number(rating),
    difficulty: Number(difficulty),
    covered: result.covered,
    win: rank(result, baseline) > 0,
  };
}
