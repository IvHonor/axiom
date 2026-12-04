// Where every achievement stands, worked out from this computer's data: the
// Playground's days (each area's activity, day by day), Lemma's look, friends
// and secrets found. Nothing is stored yet, so it's always up to date and
// counts everything done before achievements existed.
import { useEffect, useMemo, useState } from "react";
import { EXTENSIONS } from "../../../extensions";
import { useInstalled } from "../../../shell/useInstalled";
import { isWeb } from "../../../lib/platform";
import { getDays } from "../../playground/api";
import { RULES } from "../../playground/rules";
import { usePlayground } from "../../playground/store";
import { STANDARD, useLook, type Look } from "../look";
import { ACHIEVEMENT_METRICS, ACHIEVEMENTS, AREAS, COMING_SOON_AREAS, type Achievement, type Known, type SharedCounts } from "./catalog";
import { progressOf, type Progress } from "./progress";
import { useSecrets } from "./secrets";
import { useSharedCounts } from "./useAchievementRewards";

export type State =
  | { kind: "soon" }
  | { kind: "unknown"; why: string }
  | ({ kind: "counted"; count: number } & Progress);

export interface Standing { achievement: Achievement; state: State }
export interface AreaStanding { area: string; standings: Standing[] }

/** The web can't read encrypted areas (Journal, Goals, Finance, Notes, Birthdays), so these aren't counted there (see src/web/commands/playground.ts). */
const ENCRYPTED = ["journal.", "goals.", "finance.", "notes.", "birthdays."];
const NOT_ON_WEB = ["active", "journal.days", "goals.checkins", ...ACHIEVEMENT_METRICS.filter((metric) => ENCRYPTED.some((area) => metric.startsWith(area)))];
const LOOKS: (keyof Look)[] = ["glow", "shell", "shape", "accessory", "facewear", "neckwear", "finish", "holding", "glowEffect"];

export function stateOf(a: Achievement, known: Known | null, shared: SharedCounts = {}): State {
  if (!a.count || COMING_SOON_AREAS.includes(a.area)) return { kind: "soon" };
  const here = known ? a.count(known) : undefined;
  // Another device may have counted further, or be the only one able to.
  const count = shared[a.id] === undefined ? here : Math.max(here ?? 0, shared[a.id]);
  if (count === undefined) return known ? { kind: "unknown", why: a.unknown ?? "Not counted here yet." } : { kind: "unknown", why: "Counting…" };
  return { kind: "counted", count, ...progressOf(count, a.levels) };
}

export function useAchievements() {
  const [days, setDays] = useState<Known["days"] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const look = useLook();
  const secrets = useSecrets();
  const { me, friends } = usePlayground();
  const { isOn } = useInstalled();
  const shared = useSharedCounts();

  useEffect(() => {
    let live = true;
    getDays().then(
      (all) => {
        if (!live) return;
        // A metric with no days yet still counts, as 0.
        const known: Known["days"] = { ...all };
        for (const id of [...RULES.map((rule) => rule.id), ...ACHIEVEMENT_METRICS]) known[id] ??= {};
        if (isWeb) for (const metric of NOT_ON_WEB) delete known[metric];
        setDays(known);
      },
      (e) => live && setError(String(e)),
    );
    return () => { live = false; };
  }, []);

  const known: Known | null = useMemo(() => days && {
    days,
    lookChanged: LOOKS.some((k) => look[k] !== STANDARD[k]),
    friends: me && friends ? friends.friends.length : undefined,
    secrets,
  }, [days, look, me, friends, secrets]);

  const areas: AreaStanding[] = useMemo(() => {
    const on = (area: string) => area === "axiom" || EXTENSIONS.some((e) => e.id === area && isOn(e));
    return AREAS.filter(on).map((area) => ({
      area,
      standings: ACHIEVEMENTS.filter((a) => a.area === area).map((achievement) => ({ achievement, state: stateOf(achievement, known, shared) })),
    }));
  }, [known, isOn, shared]);

  const bookFinished = !!days?.["reading.quiet_finished"] && Object.values(days["reading.quiet_finished"]).some((n) => n > 0);
  return { areas, loading: !days && !error, error, bookFinished, secrets };
}
