// Learning's achievement days on the web, from the synced rows: the same numbers
// as `achievement_days` in src-tauri/src/features/learning/analytics.rs. No
// imports from the web runtime, so the tests can run it directly.
import { dayKey } from "../../features/playground/stats.ts";

type Days = Record<string, number>;
export interface LearningRow { id: string; data: Record<string, unknown> }
export interface LearningRows { sources: LearningRow[]; units: LearningRow[]; sessions: LearningRow[] }

/** A skill counts towards Polymath once it's had this many minutes. */
const POLYMATH_MINUTES = 60;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v);
const localDay = (iso: unknown) => (typeof iso === "string" && !Number.isNaN(Date.parse(iso)) ? dayKey(new Date(iso)) : null);
const add = (days: Days, day: unknown, n = 1) => {
  if (isDay(day) && n > 0) days[day.slice(0, 10)] = (days[day.slice(0, 10)] ?? 0) + n;
};

export function learningDays({ sources, units, sessions }: LearningRows): Record<string, Days> {
  const finished: Days = {}, early: Days = {}, learnt: Days = {}, noted: Days = {}, skillsHour: Days = {};
  for (const s of sources) {
    const day = s.data.finished_on, by = s.data.finish_by;
    if (!isDay(day)) continue;
    add(finished, day);
    if (isDay(by) && day.slice(0, 10) <= by.slice(0, 10)) add(early, day);
  }
  for (const u of units) {
    add(learnt, u.data.learnt_on);
    if (typeof u.data.notes === "string" && u.data.notes.trim()) add(noted, isDay(u.data.done_on) ? u.data.done_on : localDay(u.data.updated_at));
  }
  // The day each skill reached an hour, counting the time on all its sources.
  const skillOf = new Map(sources.map((s) => [s.id, String(s.data.skill_id)]));
  const soFar = new Map<string, number>();
  const logged = sessions.filter((s) => isDay(s.data.day)).sort((a, b) => String(a.data.day).localeCompare(String(b.data.day)));
  for (const s of logged) {
    const skill = skillOf.get(String(s.data.source_id));
    if (!skill) continue;
    const before = soFar.get(skill) ?? 0, after = before + Math.max(0, num(s.data.minutes));
    soFar.set(skill, after);
    if (before < POLYMATH_MINUTES && after >= POLYMATH_MINUTES) add(skillsHour, s.data.day);
  }
  return { "learning.finished": finished, "learning.early": early, "learning.learnt": learnt, "learning.noted": noted, "learning.skills_hour": skillsHour };
}
