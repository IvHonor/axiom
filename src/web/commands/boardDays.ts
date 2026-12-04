// The Project Board's achievement days on the web, from the synced rows: the same
// numbers as `achievement_days` in src-tauri/src/features/project_board/analytics.rs.
// (The web only has your own projects; shared ones are the desktop's, and don't count
// there either.) No imports from the web runtime, so the tests can run it directly.
import { dayKey } from "../../features/playground/stats.ts";

type Days = Record<string, number>;
export interface BoardRow { id: string; data: Record<string, unknown> }
export interface BoardRows { tasks: BoardRow[]; labels: BoardRow[]; items: BoardRow[]; templates: BoardRow[] }

/** How many cards a project needs for finishing it all to count as Shipped It. */
export const SHIPPED_MIN_CARDS = 5;
const localDay = (iso: unknown) => (typeof iso === "string" && !Number.isNaN(Date.parse(iso)) ? dayKey(new Date(iso)) : null);
const add = (days: Days, day: string | null, n = 1) => { if (day && n > 0) days[day] = (days[day] ?? 0) + n; };

export function boardDays({ tasks, labels, items, templates }: BoardRows): Record<string, Days> {
  const made: Days = {}, ticked: Days = {}, labelled: Days = {}, brokenDown: Days = {}, onTime: Days = {}, high: Days = {}, shipped: Days = {};
  const ids = new Set(tasks.map((t) => t.id));
  const tagged = new Set(labels.map((l) => l.data.task_id));
  const lists = new Map<unknown, [number, number]>();
  for (const item of items) {
    if (!ids.has(item.data.task_id as string)) continue;
    const entry = lists.get(item.data.task_id) ?? [0, 0];
    entry[0]++;
    if (item.data.done) { entry[1]++; add(ticked, localDay(item.data.updated_at)); }
    lists.set(item.data.task_id, entry);
  }
  const subtasks = new Map<unknown, [number, number]>();
  for (const t of tasks) {
    if (!t.data.parent_task_id) continue;
    const entry = subtasks.get(t.data.parent_task_id) ?? [0, 0];
    entry[0]++;
    if (t.data.completed_at) entry[1]++;
    subtasks.set(t.data.parent_task_id, entry);
  }
  for (const t of tasks) {
    const day = localDay(t.data.completed_at);
    if (!day) continue;
    if (tagged.has(t.id)) add(labelled, day);
    const [itemsTotal, itemsDone] = lists.get(t.id) ?? [0, 0], [subsTotal, subsDone] = subtasks.get(t.id) ?? [0, 0];
    if (itemsTotal + subsTotal > 0 && itemsDone === itemsTotal && subsDone === subsTotal) add(brokenDown, day);
    if (typeof t.data.due_date === "string" && day <= t.data.due_date.slice(0, 10)) add(onTime, day);
    if (typeof t.data.priority === "number" && t.data.priority >= 3) add(high, day);
  }
  const byProject = new Map<unknown, BoardRow[]>();
  for (const t of tasks.filter((t) => !t.data.archived)) byProject.set(t.data.project_id, [...(byProject.get(t.data.project_id) ?? []), t]);
  for (const cards of byProject.values()) {
    if (cards.length < SHIPPED_MIN_CARDS || !cards.every((t) => t.data.completed_at)) continue;
    const last = cards.map((t) => String(t.data.completed_at)).sort().at(-1)!;
    add(shipped, localDay(last));
  }
  for (const t of templates) add(made, localDay(t.data.created_at));
  return {
    "project_board.templates": made, "project_board.ticked": ticked, "project_board.labelled": labelled, "project_board.broken_down": brokenDown,
    "project_board.on_time": onTime, "project_board.high": high, "project_board.shipped": shipped,
  };
}
