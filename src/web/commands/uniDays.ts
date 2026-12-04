// University's achievement days on the web, from the synced rows: the same numbers as
// `achievement_days` in src-tauri/src/features/uni/analytics.rs. No imports from the
// web runtime, so the tests can run it directly.
import { dayKey } from "../../features/playground/stats.ts";

type Days = Record<string, number>;
export interface UniRow { id: string; data: Record<string, unknown> }
export interface UniRows { terms: UniRow[]; modules: UniRow[]; lectures: UniRow[] }

/** How many lectures a module needs for attending all of them to count as Perfect Attendance. */
export const PERFECT_MIN_LECTURES = 6;
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v);
const day = (v: unknown) => (isDay(v) ? v.slice(0, 10) : null);
const localDay = (iso: unknown) => (typeof iso === "string" && !Number.isNaN(Date.parse(iso)) ? dayKey(new Date(iso)) : null);
const add = (days: Days, d: string | null) => { if (d) days[d] = (days[d] ?? 0) + 1; };
const toUtc = (d: string) => { const [y, m, dd] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, dd)); };
const shift = (d: string, n: number) => { const t = toUtc(d); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
/** The Monday of the week a day falls in. */
const monday = (d: string) => shift(d, -((toUtc(d).getUTCDay() + 6) % 7));
const max = (...days: string[]) => days.sort().at(-1)!;

export function uniDays({ terms, modules, lectures }: UniRows, today = dayKey(new Date())): Record<string, Days> {
  const termStart = new Map(terms.map((t) => [t.id, day(t.data.starts_on)]));
  const termOf = new Map(modules.map((m) => [m.id, m.data.term_id as string]));
  /** When a lecture was on: its day, or the Sunday of its teaching week. */
  const due = (l: UniRow) => {
    const own = day(l.data.day);
    if (own) return own;
    const start = termStart.get(termOf.get(l.data.module_id as string) ?? "");
    return start && typeof l.data.week === "number" ? shift(monday(start), (l.data.week - 1) * 7 + 6) : null;
  };
  const noted: Days = {}, attended: Days = {}, handsOn: Days = {}, second: Days = {}, reviewed: Days = {}, solid: Days = {}, triple: Days = {}, onTop: Days = {}, perfect: Days = {};
  const dues: [string, string | null][] = [];
  const byModule = new Map<string, UniRow[]>();
  for (const l of lectures) {
    const when = due(l), a = day(l.data.attended_on), c = day(l.data.caught_up_on), r = day(l.data.reviewed_on);
    if (typeof l.data.notes === "string" && l.data.notes.trim()) add(noted, when && when <= today ? when : localDay(l.data.updated_at));
    if (a) add(l.data.kind === "lecture" ? attended : handsOn, a);
    if (!a && c) add(second, c);
    if (r) add(reviewed, r);
    if (l.data.confidence === 3) add(solid, r ?? c ?? a ?? localDay(l.data.updated_at));
    if (a && c && r) add(triple, max(a, c, r));
    if (when) dues.push([when, c]);
    if (l.data.kind === "lecture") byModule.set(l.data.module_id as string, [...(byModule.get(l.data.module_id as string) ?? []), l]);
  }
  // Weeks (Monday to Sunday) that had something on and ended with nothing behind.
  if (dues.length) {
    for (let start = monday(dues.map(([d]) => d).sort()[0]); shift(start, 6) < today; start = shift(start, 7)) {
      const sunday = shift(start, 6);
      const had = dues.some(([d]) => d >= start && d <= sunday);
      const behind = dues.some(([d, done]) => d <= sunday && (!done || done > sunday));
      if (had && !behind) add(onTop, sunday);
    }
  }
  for (const list of byModule.values()) {
    const days = list.map((l) => day(l.data.attended_on));
    if (list.length >= PERFECT_MIN_LECTURES && days.every(Boolean)) add(perfect, max(...(days as string[])));
  }
  return {
    "uni.noted": noted, "uni.attended": attended, "uni.hands_on": handsOn, "uni.second_chance": second, "uni.reviewed": reviewed,
    "uni.solid": solid, "uni.triple": triple, "uni.on_top": onTop, "uni.perfect": perfect,
  };
}
