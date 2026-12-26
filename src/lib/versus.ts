import "server-only";
import { supabaseAdmin } from "./supabase/server";
import { decideVersus, recentAverage, type Outcome } from "./versusLogic";

async function averageBefore(userId: string, before: string): Promise<number | null> {
  const { data } = await supabaseAdmin()
    .from("submissions")
    .select("score")
    .eq("user_id", userId)
    .in("status", ["approved", "review", "guest"])
    .lt("wake_date", before)
    .order("wake_date", { ascending: false })
    .limit(7);
  return recentAverage((data ?? []).map((d) => d.score as number));
}

export async function versusOutcome(
  me: { userId: string; score: number; device: string; wakeDate: string },
  them: { userId: string; score: number; device: string; wakeDate: string },
): Promise<Outcome> {
  const same = me.device === them.device;
  const [a, b] = same ? [null, null] : await Promise.all([averageBefore(me.userId, me.wakeDate), averageBefore(them.userId, them.wakeDate)]);
  return decideVersus({ score: me.score, device: me.device, average: a }, { score: them.score, device: them.device, average: b });
}
