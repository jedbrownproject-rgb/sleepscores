// Pure head-to-head rules (tested). Same device: higher score wins.
// Different devices score on different scales, so we compare "form": how far each
// person is above or below their own recent average. Without enough history it's a draw.
export type Side = { score: number; device: string; average: number | null };
export type Outcome = {
  mode: "same" | "form" | "scales";
  result: "win" | "lose" | "draw";
  myDelta: number | null;
  theirDelta: number | null;
};

export function decideVersus(me: Side, them: Side): Outcome {
  if (me.device === them.device) {
    const result = me.score > them.score ? "win" : me.score < them.score ? "lose" : "draw";
    return { mode: "same", result, myDelta: null, theirDelta: null };
  }
  if (me.average === null || them.average === null) return { mode: "scales", result: "draw", myDelta: null, theirDelta: null };
  const myDelta = Math.round(me.score - me.average);
  const theirDelta = Math.round(them.score - them.average);
  const result = myDelta > theirDelta ? "win" : myDelta < theirDelta ? "lose" : "draw";
  return { mode: "form", result, myDelta, theirDelta };
}

/** Average of up to 7 prior nights; needs at least 3. */
export function recentAverage(scores: number[]): number | null {
  const s = scores.slice(0, 7);
  return s.length >= 3 ? s.reduce((a, b) => a + b, 0) / s.length : null;
}
