// Every achievement, by area. Each has levels (bronze, silver, gold, …) and,
// once Axiom can count it, a `count` worked out from what this computer knows.
// One without a `count` shows as coming soon. Adding an achievement is adding
// an entry here. Pure (no React), so the tests can check the whole list.
import { bestStreak, bestWithin, largest, monthsWith, total, weeksTotalling, weeksWith, type Days } from "./progress.ts";

/** What achievements are counted from. */
export interface Known {
  /** Each Playground metric's days (see src-tauri/src/playground.rs). A
   *  metric missing here isn't counted on this device (the web can't read
   *  Journal or Goals, which are encrypted). */
  days: Record<string, Days>;
  /** Lemma's look isn't the one it came with. */
  lookChanged: boolean;
  /** Playground friends, or undefined while not in the Playground. */
  friends?: number;
  /** Secrets found (see secrets.ts). */
  secrets: string[];
}

export type RewardId = "tie" | "fedora" | "verdigris" | "cog-bolo" | "loupe" | "gearwright-hat" | "skeleton" | "automaton" | "long-hour"
  | "ribbon-bookmark" | "muse" | "scribe-cap" | "mood-ink" | "living-ink" | "last-word"
  | "griffin-goggles" | "three-realms" | "jekyll" | "deerstalker" | "counts-collar" | "dragon-helm" | "pack-of-cards" | "voyage" | "gyges-ring" | "true-compass"
  | "stardust-lenses" | "planetary-halo" | "zodiac-collar" | "galactic-crown" | "eclipse-shades" | "meteor-shower" | "galaxy" | "astrologer" | "event-horizon"
  | "gorgon-mask" | "jamshid-crown" | "ariadne-thread" | "boar-helm" | "green-girdle" | "farr" | "somersault-cloud" | "herald" | "hercules-club"
  | "gladiator-mask" | "laurel-wreath" | "phalerae" | "general-cloak" | "centurion-helm" | "triumph" | "thunderbolt" | "stoic" | "eagle-standard"
  | "lab-goggles" | "mortarboard" | "tesla-collar" | "chemists-cap" | "curie-vials" | "equations" | "dna-helix" | "professor" | "newtons-apple"
  | "night-vision" | "jumpsuit-hood" | "gold-bars" | "cash-bandolier" | "heist-mask" | "money" | "cash-storm" | "mastermind" | "loot-bag"
  | "eye-of-horus" | "nemes" | "crook-flail" | "scarab-crown" | "anubis-mask" | "hieroglyphs" | "desert-sands" | "sphinx" | "sarcophagus"
  | "party-glasses" | "party-hat" | "balloon-garland" | "confetti" | "disco-ball" | "birthday-cake"
  | "heart-shades" | "aviators" | "cat-eye" | "tinted-glasses" | "bucket-hat" | "beret" | "flat-cap" | "headband" | "sun-hat" | "scarf" | "bandana" | "chain-necklace" | "lanyard" | "bead-necklace";

/** What kind of thing each reward is, for the icon on its step. */
export type RewardKind = "headwear" | "neckwear" | "facewear" | "holding" | "material" | "glow" | "personality";
export const REWARD_KINDS: Record<RewardId, RewardKind> = {
  tie: "neckwear", "cog-bolo": "neckwear", fedora: "headwear", "gearwright-hat": "headwear", loupe: "facewear",
  "long-hour": "holding", skeleton: "material", verdigris: "glow", automaton: "personality",
  "ribbon-bookmark": "neckwear", "scribe-cap": "headwear", "last-word": "holding", "living-ink": "material", "mood-ink": "glow", muse: "personality",
  "griffin-goggles": "facewear", "three-realms": "facewear", jekyll: "personality", deerstalker: "headwear", "counts-collar": "neckwear",
  "dragon-helm": "headwear", "pack-of-cards": "glow", voyage: "material", "gyges-ring": "holding", "true-compass": "holding",
  "stardust-lenses": "facewear", "planetary-halo": "headwear", "zodiac-collar": "neckwear", "galactic-crown": "headwear", "eclipse-shades": "facewear",
  "meteor-shower": "glow", galaxy: "material", astrologer: "personality", "event-horizon": "holding",
  "gorgon-mask": "facewear", "jamshid-crown": "headwear", "ariadne-thread": "neckwear", "boar-helm": "headwear", "green-girdle": "neckwear",
  farr: "glow", "somersault-cloud": "material", herald: "personality", "hercules-club": "holding",
  "gladiator-mask": "facewear", "laurel-wreath": "headwear", "phalerae": "neckwear", "general-cloak": "neckwear", "centurion-helm": "headwear",
  triumph: "glow", thunderbolt: "material", stoic: "personality", "eagle-standard": "holding",
  "lab-goggles": "facewear", mortarboard: "headwear", "tesla-collar": "neckwear", "chemists-cap": "headwear", "curie-vials": "neckwear",
  equations: "glow", "dna-helix": "material", professor: "personality", "newtons-apple": "holding",
  "night-vision": "headwear", "jumpsuit-hood": "neckwear", "gold-bars": "headwear", "cash-bandolier": "neckwear", "heist-mask": "facewear",
  money: "glow", "cash-storm": "material", mastermind: "personality", "loot-bag": "holding",
  "eye-of-horus": "facewear", nemes: "headwear", "crook-flail": "neckwear", "scarab-crown": "headwear", "anubis-mask": "facewear",
  hieroglyphs: "glow", "desert-sands": "material", sphinx: "personality", sarcophagus: "holding",
  "party-glasses": "facewear", "party-hat": "headwear", "balloon-garland": "neckwear", confetti: "glow", "disco-ball": "material", "birthday-cake": "holding",
  "heart-shades": "facewear", aviators: "facewear", "cat-eye": "facewear", "tinted-glasses": "facewear",
  "bucket-hat": "headwear", beret: "headwear", "flat-cap": "headwear", headband: "headwear", "sun-hat": "headwear",
  scarf: "neckwear", bandana: "neckwear", "chain-necklace": "neckwear", lanyard: "neckwear", "bead-necklace": "neckwear",
};

/**
 * Counts only the desktop can work out, shared through the profile so the web
 * shows them too. Journal and Goals stay out: they're end-to-end encrypted, and
 * the profile isn't, so their numbers shouldn't sit there in the clear.
 */
export const SHARED_COUNTS = ["axiom.showing_up", "axiom.regular"];

/** Set once The Interview has been answered. */
export const INTERVIEW_SECRET = "non-drifter";
/** Set once Lemma has given its one quiet hint. */
export const WHISPER_SECRET = "quiet-word";
/** Kept with the secrets, so they sync: "theme:<id>" for each theme tried, "area:<id>" for each area opened. */
export const THEME_MARK = "theme:";
export const AREA_MARK = "area:";

/** Counted for achievements alone: not Playground metrics, and they don't make a day "active". */
export const ACHIEVEMENT_METRICS = ["daily_plan.planned", "daily_plan.shutdown", "daily_plan.routines", "journal.written", "journal.words", "journal.long_entries", "journal.prompted", "journal.moods", "journal.full_pages",
  "reading.read_pages", "reading.active_days", "reading.finished_print", "reading.finished_ebook", "reading.finished_audio", "reading.longest", "reading.rereads", "reading.reviews", "reading.notes", "reading.quiet_started", "reading.quiet_finished",
  "learning.finished", "learning.early", "learning.learnt", "learning.noted", "learning.skills_hour",
  "goals.thought", "goals.areas", "goals.milestones", "goals.on_time", "goals.completed", "goals.early", "goals.long",
  "project_board.templates", "project_board.ticked", "project_board.labelled", "project_board.broken_down", "project_board.on_time", "project_board.high", "project_board.shipped",
  "uni.noted", "uni.attended", "uni.hands_on", "uni.second_chance", "uni.reviewed", "uni.solid", "uni.triple", "uni.on_top", "uni.perfect",
  "finance.statements", "finance.rules", "finance.categorised", "finance.bills", "finance.logged", "finance.saved", "finance.green", "finance.on_budget",
  "notes.written", "notes.colours", "notes.tagged", "notes.filed", "notes.links", "notes.revisited", "notes.words", "notes.hub", "notes.writing",
  "birthdays.people", "birthdays.noted", "birthdays.reminders", "birthdays.relations", "birthdays.months", "birthdays.remembered"];

export interface Achievement {
  /** Stable: unlocks are remembered by it. "area.name". */
  id: string;
  /** The extension it belongs to, or "axiom" for Axiom as a whole. */
  area: string;
  name: string;
  /** What reaching `target` takes: "Write 7 days in a row". */
  goal: (target: number) => string;
  /** The count each level needs, lowest first. One level for a one-off. */
  levels: number[];
  /** Something for Lemma, kept for good: earned at the first level, or the last with `atTop`. */
  reward?: { id: RewardId; name: string; atTop?: boolean; from?: string };
  /** Instead of `reward`: one item for each level, in order. */
  stepRewards?: { id: RewardId; name: string }[];
  /** Shown as ??? until earned. */
  secret?: boolean;
  /** The count so far, or undefined when it can't be counted here. Left
   *  out until Axiom counts it. */
  count?: (k: Known) => number | undefined;
  /** Why it can't be counted here, when `count` gives undefined. */
  unknown?: string;
  /** How a count reads: "3h 20m". Plain numbers by default. */
  format?: (n: number) => string;
}

/** Areas whose achievements all show "Coming soon" for now, whatever they could count. */
export const COMING_SOON_AREAS = ["lemma", "playground"];

/** Areas in the order the page shows them. */
export const AREAS = ["axiom", "daily_plan", "journal", "reading", "learning", "goals", "project_board", "uni", "finance", "notes", "birthdays", "lemma", "playground"];

const n = (x: number) => Math.round(x).toLocaleString("en-GB");
const s = (x: number, one: string, many = `${one}s`) => `${n(x)} ${x === 1 ? one : many}`;
/** Minutes as hours: "10h", or "4h 20m" on the way there. */
export const hours = (m: number) => {
  const h = Math.floor(m / 60), r = Math.round(m % 60);
  return h && r ? `${h}h ${r}m` : h ? `${h}h` : `${r}m`;
};
const sum = (metric: string) => (k: Known) => (k.days[metric] ? total(k.days[metric]) : undefined);
const streak = (metric: string) => (k: Known) => (k.days[metric] ? bestStreak(k.days[metric]) : undefined);
const DESKTOP = "Counted in the desktop app, where it can read this area.";
const pad = (x: number) => String(x).padStart(2, "0");
const localDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Only days that have happened: a day can be planned ahead, but that isn't a streak yet. */
const soFar = (days: Days) => { const today = localDay(); return Object.fromEntries(Object.entries(days).filter(([day]) => day <= today)); };
const daysTotal = (metric: string) => (k: Known) => (k.days[metric] ? total(soFar(k.days[metric])) : undefined);
const daysStreak = (metric: string) => (k: Known) => (k.days[metric] ? bestStreak(soFar(k.days[metric])) : undefined);
/** A number worked out from a metric's days so far. */
const fromDays = (metric: string, work: (days: Days) => number) => (k: Known) => (k.days[metric] ? work(soFar(k.days[metric])) : undefined);
const FORMAT_METRICS = ["reading.finished_print", "reading.finished_ebook", "reading.finished_audio"];
/** What was made at least a week ago and still exists. */
const keptAWeek = (metric: string) => (k: Known) => {
  if (!k.days[metric]) return undefined;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 7);
  const latest = localDay(cutoff);
  return total(Object.fromEntries(Object.entries(k.days[metric]).filter(([day]) => day <= latest)));
};

/** Areas opened, plus any with activity from before they were being noted. */
function areasTried(k: Known) {
  const areas = new Set(k.secrets.filter((id) => id.startsWith(AREA_MARK)).map((id) => id.slice(AREA_MARK.length)));
  for (const [metric, days] of Object.entries(k.days)) if (metric.includes(".") && total(soFar(days)) > 0) areas.add(metric.split(".")[0]);
  return [...areas].filter((area) => area !== "axiom" && AREAS.includes(area)).length;
}

/** Weeks with any goal progress: a check-in, a milestone or a goal completed. */
function goalWeeks(k: Known) {
  if (!k.days["goals.checkins"]) return undefined;
  const any: Days = {};
  for (const metric of ["goals.checkins", "goals.milestones", "goals.completed"]) for (const [day, n] of Object.entries(soFar(k.days[metric] ?? {}))) any[day] = (any[day] ?? 0) + n;
  return weeksWith(any, 1);
}

export const ACHIEVEMENTS: Achievement[] = [
  // ---------- Axiom ----------
  // Made for beginners: everyday clothes at every step, and nothing longer than a couple of months.
  { id: "axiom.showing_up", area: "axiom", name: "Showing Up", levels: [3, 7, 14, 21, 31], stepRewards: [{ id: "tie", name: "Tie" }, { id: "heart-shades", name: "Heart Sunglasses" }, { id: "bucket-hat", name: "Bucket Hat" }, { id: "scarf", name: "Scarf" }, { id: "aviators", name: "Aviators" }], goal: (t) => `Use Axiom ${s(t, "day")} in a row`, count: streak("active"), unknown: DESKTOP },
  { id: "axiom.regular", area: "axiom", name: "Regular", levels: [5, 10, 20, 40, 60], stepRewards: [{ id: "bandana", name: "Bandana" }, { id: "fedora", name: "Fedora" }, { id: "beret", name: "Beret" }, { id: "chain-necklace", name: "Chain Necklace" }, { id: "flat-cap", name: "Flat Cap" }], goal: (t) => `Use Axiom on ${s(t, "day")}`, count: sum("active"), unknown: DESKTOP },
  { id: "axiom.explorer", area: "axiom", name: "Explorer", levels: [2, 4, 6], stepRewards: [{ id: "headband", name: "Headband" }, { id: "cat-eye", name: "Cat-Eye Glasses" }, { id: "lanyard", name: "Lanyard" }], goal: (t) => `Try ${t} different areas`, count: areasTried },
  { id: "axiom.change_of_scene", area: "axiom", name: "Change of Scene", levels: [1, 3, 5], stepRewards: [{ id: "bead-necklace", name: "Bead Necklace" }, { id: "tinted-glasses", name: "Tinted Glasses" }, { id: "sun-hat", name: "Sun Hat" }], goal: (t) => (t === 1 ? "Switch to a new theme" : `Try ${t} different themes`), count: (k) => k.secrets.filter((id) => id.startsWith(THEME_MARK)).length },
  { id: "axiom.off_the_map", area: "axiom", name: "Off the Map", secret: true, levels: [1], goal: () => "Find the hidden city", count: (k) => (k.secrets.includes("nexus") ? 1 : 0) },

  // ---------- Daily Plan ----------
  // Easiest first; the hardest takes no more than about a month.
  { id: "daily_plan.creature_of_habit", area: "daily_plan", name: "Creature of Habit", levels: [1, 2, 3], reward: { id: "verdigris", name: "Verdigris Glow", atTop: true }, goal: (t) => `Keep ${s(t, "routine")} going for a week`, count: keptAWeek("daily_plan.routines") },
  { id: "daily_plan.task_crusher", area: "daily_plan", name: "Task Crusher", levels: [20, 50, 100], reward: { id: "cog-bolo", name: "Cog Bolo", atTop: true }, goal: (t) => `Finish ${s(t, "task")}`, count: sum("daily_plan.done") },
  { id: "daily_plan.flawless", area: "daily_plan", name: "Flawless", levels: [1, 3, 7], reward: { id: "loupe", name: "Watchmaker's Loupe", atTop: true }, goal: (t) => (t === 1 ? "Plan the day, finish your top priorities and shut down" : `Plan, finish your top priorities and shut down on ${s(t, "day")}`), count: sum("daily_plan.perfect") },
  { id: "daily_plan.perfect_week", area: "daily_plan", name: "Perfect Week", levels: [3, 4, 5], reward: { id: "automaton", name: "Automaton personality", atTop: true }, goal: (t) => `Have ${t} perfect days within 7 days`, count: (k) => (k.days["daily_plan.perfect"] ? bestWithin(soFar(k.days["daily_plan.perfect"]), 7) : undefined) },
  { id: "daily_plan.deep_focus", area: "daily_plan", name: "Deep Focus", levels: [300, 600, 1200], reward: { id: "gearwright-hat", name: "Gearwright's Top Hat", atTop: true }, goal: (t) => `Focus for ${hours(t)} on the timer`, count: sum("daily_plan.focus"), format: hours },
  { id: "daily_plan.clocking_off", area: "daily_plan", name: "Clocking Off", levels: [7, 14, 20], reward: { id: "skeleton", name: "Skeleton material", atTop: true }, goal: (t) => `End ${s(t, "day")} with the shutdown routine`, count: daysTotal("daily_plan.shutdown") },
  { id: "daily_plan.planner", area: "daily_plan", name: "Planner", levels: [7, 14, 21], reward: { id: "long-hour", name: "The Long Hour", atTop: true }, goal: (t) => `Plan your day ${s(t, "day")} in a row`, count: daysStreak("daily_plan.planned") },

  // ---------- Journal ----------
  // Easiest first; the hardest takes about two months. Journal is end-to-end
  // encrypted, so all of these are counted in the desktop app.
  { id: "journal.long_form", area: "journal", name: "Long Form", levels: [1, 3, 5], reward: { id: "ribbon-bookmark", name: "Ribbon Bookmark", atTop: true }, goal: (t) => (t === 1 ? "Write an entry of 1,000+ words" : `Write ${t} entries of 1,000+ words`), count: daysTotal("journal.long_entries"), unknown: DESKTOP },
  { id: "journal.prompted", area: "journal", name: "Prompted", levels: [3, 10, 20], reward: { id: "muse", name: "The Muse personality", atTop: true }, goal: (t) => `Answer ${s(t, "writing prompt")}`, count: daysTotal("journal.prompted"), unknown: DESKTOP },
  { id: "journal.full_page", area: "journal", name: "Full Page", levels: [5, 15, 30], reward: { id: "scribe-cap", name: "Scribe's Cap", atTop: true }, goal: (t) => `Write, log your mood and energy, and add a tag on ${s(t, "day")}`, count: daysTotal("journal.full_pages"), unknown: DESKTOP },
  { id: "journal.feelings_logged", area: "journal", name: "Feelings Logged", levels: [7, 21, 45], reward: { id: "mood-ink", name: "Mood Ink", atTop: true }, goal: (t) => `Record your mood on ${s(t, "day")}`, count: daysTotal("journal.moods"), unknown: DESKTOP },
  { id: "journal.wordsmith", area: "journal", name: "Wordsmith", levels: [1000, 5000, 15000], reward: { id: "living-ink", name: "Living Ink material", atTop: true }, goal: (t) => `Write ${s(t, "word")}`, count: daysTotal("journal.words"), unknown: DESKTOP },
  { id: "journal.ink_streak", area: "journal", name: "Ink Streak", levels: [3, 14, 45], reward: { id: "last-word", name: "The Last Word", atTop: true }, goal: (t) => `Write ${s(t, "day")} in a row`, count: daysStreak("journal.written"), unknown: DESKTOP },

  // ---------- Reading ----------
  // Easiest first; the hardest takes about three months. Audiobooks count too:
  // listening is reading, and about 1.5 minutes of it is worth a page.
  { id: "reading.second_time_round", area: "reading", name: "Second Time Round", levels: [1], reward: { id: "griffin-goggles", name: "Griffin's Goggles", from: "The Invisible Man" }, goal: () => "Finish a book again", count: daysTotal("reading.rereads") },
  { id: "reading.doorstopper", area: "reading", name: "Doorstopper", levels: [200, 350, 500], reward: { id: "three-realms", name: "The Mask of Three Realms", atTop: true, from: "The Divine Comedy" }, goal: (t) => `Finish a book of ${n(t)} pages or more`, count: fromDays("reading.longest", largest) },
  { id: "reading.every_format", area: "reading", name: "Every Format", levels: [1, 2, 3], reward: { id: "jekyll", name: "Jekyll & Hyde personality", atTop: true, from: "Strange Case of Dr Jekyll and Mr Hyde" }, goal: (t) => (t === 1 ? "Finish a book in any format" : t === 2 ? "Finish books in 2 formats" : "Finish a print book, an ebook and an audiobook"), count: (k) => (FORMAT_METRICS.some((m) => k.days[m]) ? FORMAT_METRICS.filter((m) => k.days[m] && total(soFar(k.days[m])) > 0).length : undefined) },
  { id: "reading.critic", area: "reading", name: "Critic", levels: [1, 2, 4], reward: { id: "deerstalker", name: "The Deerstalker", atTop: true, from: "Sherlock Holmes" }, goal: (t) => `Rate and review ${t === 1 ? "a book" : s(t, "book")}`, count: daysTotal("reading.reviews") },
  { id: "reading.annotator", area: "reading", name: "Annotator", levels: [3, 10, 30], reward: { id: "counts-collar", name: "The Count's Collar", atTop: true, from: "Dracula" }, goal: (t) => `Save ${s(t, "note or quote", "notes and quotes")}`, count: daysTotal("reading.notes") },
  { id: "reading.finish_line", area: "reading", name: "Finish Line", levels: [1, 3, 6], reward: { id: "dragon-helm", name: "King Arthur's Dragon Helm", atTop: true, from: "The History of the Kings of Britain" }, goal: (t) => `Finish ${t === 1 ? "a book" : s(t, "book")}`, count: daysTotal("reading.books") },
  { id: "reading.page_turner", area: "reading", name: "Page Turner", levels: [300, 800, 2000], reward: { id: "pack-of-cards", name: "Pack of Cards", atTop: true, from: "Alice's Adventures in Wonderland" }, goal: (t) => `Read ${s(t, "page")}`, count: daysTotal("reading.read_pages") },
  { id: "reading.book_a_month", area: "reading", name: "Book a Month", levels: [1, 2, 3], reward: { id: "voyage", name: "The Voyage of Odysseus", atTop: true, from: "The Odyssey" }, goal: (t) => `Finish a book in ${t === 1 ? "a month" : `${t} different months`}`, count: fromDays("reading.books", monthsWith) },
  { id: "reading.bookworm", area: "reading", name: "Bookworm", levels: [2, 6, 12], reward: { id: "gyges-ring", name: "The Ring of Gyges", atTop: true, from: "Plato's Republic" }, goal: (t) => `Update your reading on 2+ days a week for ${s(t, "week")}`, count: fromDays("reading.active_days", (days) => weeksWith(days, 2)) },
  { id: "reading.non_drifter", area: "reading", name: "The Non-Drifter", secret: true, levels: [1], reward: { id: "true-compass", name: "The True Compass" }, goal: () => "You answered the shadow", count: (k) => (k.secrets.includes(INTERVIEW_SECRET) ? 1 : 0) },

  // ---------- Learning ----------
  // Easiest first; the hardest takes about two months of half an hour most
  // days. No days in a row: a day studied but not logged shouldn't undo the rest.
  // The Cosmos rewards follow a star's life: the harder the achievement, the
  // further along it is, up to Event Horizon for the hardest of all.
  { id: "learning.deep_dive", area: "learning", name: "Deep Dive", reward: { id: "stardust-lenses", name: "Stardust Lenses", atTop: true }, levels: [60, 120, 180], goal: (t) => `Study for ${hours(t)} in one day`, count: fromDays("learning.minutes", largest), format: hours },
  { id: "learning.polymath", area: "learning", name: "Polymath", reward: { id: "planetary-halo", name: "Planetary Halo", atTop: true }, levels: [2, 3, 4], goal: (t) => `Study ${t} different skills for an hour or more each`, count: daysTotal("learning.skills_hour") },
  { id: "learning.margin_notes", area: "learning", name: "Margin Notes", reward: { id: "zodiac-collar", name: "Zodiac Collar", atTop: true }, levels: [3, 10, 25], goal: (t) => `Write notes on ${s(t, "chapter")}`, count: daysTotal("learning.noted") },
  { id: "learning.chapter_chaser", area: "learning", name: "Chapter Chaser", reward: { id: "galactic-crown", name: "Galactic Crown", atTop: true }, levels: [5, 20, 50], goal: (t) => `Finish ${s(t, "chapter")}`, count: daysTotal("learning.units") },
  { id: "learning.study_hall", area: "learning", name: "Study Hall", reward: { id: "eclipse-shades", name: "Eclipse Shades", atTop: true }, levels: [300, 900, 1800], goal: (t) => `Study for ${hours(t)}`, count: daysTotal("learning.minutes"), format: hours },
  { id: "learning.graduate", area: "learning", name: "Graduate", reward: { id: "meteor-shower", name: "Meteor Shower glow", atTop: true }, levels: [1, 2, 3], goal: (t) => `Finish ${t === 1 ? "a book, course or playlist" : `${t} books, courses or playlists`}`, count: daysTotal("learning.finished") },
  { id: "learning.steady_scholar", area: "learning", name: "Steady Scholar", reward: { id: "galaxy", name: "Spiral Galaxy material", atTop: true }, levels: [2, 4, 8], goal: (t) => `Study on 3+ days a week for ${s(t, "week")}`, count: fromDays("learning.minutes", (days) => weeksWith(days, 3)) },
  { id: "learning.ahead_of_the_class", area: "learning", name: "Ahead of the Class", reward: { id: "astrologer", name: "The Astrologer personality", atTop: true }, levels: [1, 2, 3], goal: (t) => (t === 1 ? "Finish a book, course or playlist by its finish-by date" : `Finish ${t} books, courses or playlists by their finish-by dates`), count: daysTotal("learning.early") },
  { id: "learning.long_memory", area: "learning", name: "Long Memory", reward: { id: "event-horizon", name: "Event Horizon", atTop: true }, levels: [1, 5, 15], goal: (t) => `Take ${t === 1 ? "a chapter" : s(t, "chapter")} through all three reviews`, count: daysTotal("learning.learnt") },

  // ---------- Goals ----------
  // Easiest first; the hardest takes about three months, and none needs days
  // in a row. Trials of the Heroes: each reward is from a hero whose trial fits
  // the achievement, up to the Club of Hercules for the longest of all.
  { id: "goals.thought_it_through", area: "goals", name: "Thought It Through", reward: { id: "gorgon-mask", name: "The Gorgon Mask", atTop: true, from: "Perseus and Medusa" }, levels: [1, 3, 5], goal: (t) => (t === 1 ? "Give a goal its why, what's in the way and an if-then plan" : `Give ${t} goals their why, what's in the way and an if-then plan`), count: daysTotal("goals.thought"), unknown: DESKTOP },
  { id: "goals.well_rounded", area: "goals", name: "Well Rounded", reward: { id: "jamshid-crown", name: "Crown of Jamshid", atTop: true, from: "The Shahnameh" }, levels: [2, 3, 5], goal: (t) => `Set goals in ${t} areas of life`, count: daysTotal("goals.areas"), unknown: DESKTOP },
  { id: "goals.stepping_stones", area: "goals", name: "Stepping Stones", reward: { id: "ariadne-thread", name: "Ariadne's Thread", atTop: true, from: "Theseus and the Minotaur" }, levels: [3, 10, 25], goal: (t) => `Reach ${s(t, "milestone")}`, count: daysTotal("goals.milestones"), unknown: DESKTOP },
  { id: "goals.checking_in", area: "goals", name: "Checking In", reward: { id: "boar-helm", name: "Boar Helm", atTop: true, from: "Beowulf" }, levels: [10, 30, 60], goal: (t) => `Check in or reach a milestone ${s(t, "time")}`, count: (k) => (k.days["goals.checkins"] ? total(soFar(k.days["goals.checkins"])) + total(soFar(k.days["goals.milestones"] ?? {})) : undefined), unknown: DESKTOP },
  { id: "goals.right_on_time", area: "goals", name: "Right on Time", reward: { id: "green-girdle", name: "The Green Girdle", atTop: true, from: "Sir Gawain and the Green Knight" }, levels: [2, 6, 12], goal: (t) => `Reach ${s(t, "milestone")} by their due dates`, count: daysTotal("goals.on_time"), unknown: DESKTOP },
  { id: "goals.goal_getter", area: "goals", name: "Goal Getter", reward: { id: "farr", name: "Farr glow", atTop: true, from: "The Shahnameh" }, levels: [1, 3, 6], goal: (t) => `Complete ${t === 1 ? "a goal" : s(t, "goal")}`, count: daysTotal("goals.completed"), unknown: DESKTOP },
  { id: "goals.ahead_of_schedule", area: "goals", name: "Ahead of Schedule", reward: { id: "somersault-cloud", name: "Somersault Cloud material", atTop: true, from: "Journey to the West" }, levels: [1, 2, 3], goal: (t) => (t === 1 ? "Complete a goal before its deadline" : `Complete ${t} goals before their deadlines`), count: daysTotal("goals.early"), unknown: DESKTOP },
  { id: "goals.steady_climb", area: "goals", name: "Steady Climb", reward: { id: "herald", name: "The Herald personality", atTop: true }, levels: [2, 6, 12], goal: (t) => `Make progress on your goals in ${s(t, "week")}`, count: goalWeeks, unknown: DESKTOP },
  { id: "goals.long_game", area: "goals", name: "The Long Game", reward: { id: "hercules-club", name: "Club of Hercules", atTop: true, from: "The Twelve Labours" }, levels: [1, 2, 3], goal: (t) => `Complete ${t === 1 ? "a goal" : s(t, "goal")} two months or more after starting`, count: daysTotal("goals.long"), unknown: DESKTOP },

  // ---------- Project Board ----------
  // Easiest first; the hardest takes about two months of steady work. No days in a
  // row. Rome wasn't built in a day: each reward is from Rome, up to the Eagle
  // Standard, whose eagle takes flight and catches Jupiter's lightning.
  { id: "project_board.templated", area: "project_board", name: "Templated", reward: { id: "gladiator-mask", name: "Gladiator's Mask", atTop: true }, levels: [1, 2, 3], goal: (t) => (t === 1 ? "Make a card template" : `Make ${t} card templates`), count: daysTotal("project_board.templates") },
  { id: "project_board.well_labelled", area: "project_board", name: "Well Labelled", reward: { id: "laurel-wreath", name: "Laurel Wreath", atTop: true }, levels: [10, 30, 75], goal: (t) => `Complete ${s(t, "card")} with a label`, count: daysTotal("project_board.labelled") },
  { id: "project_board.ticked_off", area: "project_board", name: "Ticked Off", reward: { id: "phalerae", name: "Phalerae Harness", atTop: true }, levels: [25, 100, 250], goal: (t) => `Tick off ${s(t, "checklist item")}`, count: daysTotal("project_board.ticked") },
  { id: "project_board.broken_down", area: "project_board", name: "Broken Down", reward: { id: "general-cloak", name: "The General's Cloak", atTop: true }, levels: [3, 10, 25], goal: (t) => `Complete ${s(t, "card")} with every sub-task and checklist item done`, count: daysTotal("project_board.broken_down") },
  { id: "project_board.shipping_dock", area: "project_board", name: "Shipping Dock", reward: { id: "centurion-helm", name: "Centurion's Helm", atTop: true }, levels: [20, 75, 200], goal: (t) => `Complete ${s(t, "card")}`, count: daysTotal("project_board.done") },
  { id: "project_board.on_the_dot", area: "project_board", name: "On the Dot", reward: { id: "triumph", name: "Triumph glow", atTop: true }, levels: [5, 20, 50], goal: (t) => `Complete ${s(t, "card")} by their due dates`, count: daysTotal("project_board.on_time") },
  { id: "project_board.big_rocks", area: "project_board", name: "Big Rocks", reward: { id: "thunderbolt", name: "Jupiter's Thunderbolt material", atTop: true }, levels: [5, 15, 40], goal: (t) => `Complete ${s(t, "high-priority card")}`, count: daysTotal("project_board.high") },
  { id: "project_board.steady_shipper", area: "project_board", name: "Steady Shipper", reward: { id: "stoic", name: "The Stoic personality", atTop: true, from: "Marcus Aurelius" }, levels: [2, 4, 8], goal: (t) => `Complete 5 or more cards a week, in ${s(t, "week")}`, count: fromDays("project_board.done", (days) => weeksTotalling(days, 5)) },
  { id: "project_board.shipped_it", area: "project_board", name: "Shipped It", reward: { id: "eagle-standard", name: "The Eagle Standard", atTop: true }, levels: [1, 2, 3], goal: (t) => `Complete every card in ${t === 1 ? "a project" : `${t} projects`} of 5 or more cards`, count: daysTotal("project_board.shipped") },

  // ---------- University ----------
  // Easiest first; the hardest takes a whole term (about three months). No weeks in a
  // row. Eureka!: the rewards come from great moments of discovery, up to Newton's apple.
  { id: "uni.note_taker", area: "uni", name: "Note Taker", reward: { id: "lab-goggles", name: "Lab Goggles", atTop: true }, levels: [5, 20, 50], goal: (t) => `Write notes on ${s(t, "lecture")}`, count: daysTotal("uni.noted") },
  { id: "uni.front_row", area: "uni", name: "Front Row", reward: { id: "mortarboard", name: "The Professor's Mortarboard", atTop: true }, levels: [10, 40, 100], goal: (t) => `Attend ${s(t, "lecture")}`, count: daysTotal("uni.attended") },
  { id: "uni.hands_on", area: "uni", name: "Hands On", reward: { id: "tesla-collar", name: "Tesla's Collar", atTop: true, from: "Nikola Tesla" }, levels: [5, 15, 30], goal: (t) => `Attend ${s(t, "seminar, lab or tutorial", "seminars, labs or tutorials")}`, count: daysTotal("uni.hands_on") },
  { id: "uni.second_chance", area: "uni", name: "Second Chance", reward: { id: "chemists-cap", name: "The Chemist's Cap", atTop: true }, levels: [3, 10, 25], goal: (t) => `Catch up on ${s(t, "lecture")} you missed`, count: daysTotal("uni.second_chance") },
  { id: "uni.revision", area: "uni", name: "Revision", reward: { id: "curie-vials", name: "Curie's Vials", atTop: true, from: "Marie Curie" }, levels: [10, 30, 75], goal: (t) => `Review ${s(t, "lecture")}`, count: daysTotal("uni.reviewed") },
  { id: "uni.got_it", area: "uni", name: "Got It", reward: { id: "equations", name: "Equations glow", atTop: true }, levels: [10, 30, 75], goal: (t) => `Fully understand ${s(t, "lecture")}`, count: daysTotal("uni.solid") },
  { id: "uni.triple_tick", area: "uni", name: "Triple Tick", reward: { id: "dna-helix", name: "Double Helix material", atTop: true }, levels: [5, 25, 60], goal: (t) => `Attend, catch up on and review ${t === 1 ? "a lecture" : s(t, "lecture")}`, count: daysTotal("uni.triple") },
  { id: "uni.on_top_of_it", area: "uni", name: "On Top of It", reward: { id: "professor", name: "The Professor personality", atTop: true }, levels: [2, 5, 10], goal: (t) => `End ${s(t, "week")} with nothing behind`, count: daysTotal("uni.on_top") },
  { id: "uni.perfect_attendance", area: "uni", name: "Perfect Attendance", reward: { id: "newtons-apple", name: "Newton's Apple", atTop: true, from: "Isaac Newton" }, levels: [1, 2, 3], goal: (t) => `Attend every lecture in ${t === 1 ? "a module" : `${t} modules`} of 6 or more`, count: daysTotal("uni.perfect") },

  // ---------- Finance ----------
  // Easiest first; the hardest takes about three good months. No days in a row. Counted on
  // the desktop alone: Finance is end-to-end encrypted. The Heist: Lemma breaks into its own
  // vault, which is why it's allowed to.
  { id: "finance.paper_trail", area: "finance", name: "Paper Trail", reward: { id: "night-vision", name: "Night-Vision Helmet", atTop: true }, levels: [1, 3, 6], goal: (t) => (t === 1 ? "Import a bank statement" : `Import ${t} bank statements`), count: daysTotal("finance.statements"), unknown: DESKTOP },
  { id: "finance.autopilot", area: "finance", name: "Autopilot", reward: { id: "jumpsuit-hood", name: "Red Jumpsuit Hood", atTop: true }, levels: [3, 10, 25], goal: (t) => `Teach Finance ${s(t, "sorting rule")}`, count: daysTotal("finance.rules"), unknown: DESKTOP },
  { id: "finance.categorised", area: "finance", name: "Categorised", reward: { id: "gold-bars", name: "Stack of Gold Bars", atTop: true }, levels: [25, 100, 300], goal: (t) => `Give ${s(t, "transaction")} a category`, count: daysTotal("finance.categorised"), unknown: DESKTOP },
  { id: "finance.bills_sorted", area: "finance", name: "Bills Sorted", reward: { id: "cash-bandolier", name: "Cash Bandolier", atTop: true }, levels: [3, 10, 24], goal: (t) => `Confirm ${s(t, "recurring payment")}`, count: daysTotal("finance.bills"), unknown: DESKTOP },
  { id: "finance.bookkeeper", area: "finance", name: "Bookkeeper", reward: { id: "heist-mask", name: "The Heist Mask", atTop: true }, levels: [30, 150, 400], goal: (t) => `Log ${s(t, "transaction")}`, count: daysTotal("finance.logged"), unknown: DESKTOP },
  { id: "finance.nest_egg", area: "finance", name: "Nest Egg", reward: { id: "money", name: "Money glow", atTop: true }, levels: [2, 6, 12], goal: (t) => `Move money into savings ${s(t, "time")}`, count: daysTotal("finance.saved"), unknown: DESKTOP },
  { id: "finance.money_diary", area: "finance", name: "Money Diary", reward: { id: "cash-storm", name: "Cash Storm material", atTop: true }, levels: [2, 6, 12], goal: (t) => `Log money on 3 or more days a week, in ${s(t, "week")}`, count: fromDays("finance.logged", (days) => weeksWith(days, 3)), unknown: DESKTOP },
  { id: "finance.in_the_green", area: "finance", name: "In the Green", reward: { id: "mastermind", name: "The Mastermind personality", atTop: true }, levels: [1, 2, 3], goal: (t) => `Have ${t === 1 ? "a month" : `${t} months`} with more coming in than going out`, count: daysTotal("finance.green"), unknown: DESKTOP },
  { id: "finance.on_budget", area: "finance", name: "On Budget", reward: { id: "loot-bag", name: "The Loot Bag", atTop: true }, levels: [1, 2, 3], goal: (t) => `Keep every budgeted category under budget for ${t === 1 ? "a month" : `${t} months`}`, count: daysTotal("finance.on_budget"), unknown: DESKTOP },

  // ---------- Notes ----------
  { id: "notes.first_pages", area: "notes", name: "First Pages", reward: { id: "eye-of-horus", name: "Eye of Horus", atTop: true }, levels: [5, 20, 50], goal: (t) => `Write ${s(t, "note")}`, count: daysTotal("notes.written"), unknown: DESKTOP },
  { id: "notes.full_spectrum", area: "notes", name: "Full Spectrum", reward: { id: "nemes", name: "Pharaoh's Headdress", atTop: true }, levels: [3, 5, 7], goal: (t) => `Use ${t} sticky note colours`, count: daysTotal("notes.colours"), unknown: DESKTOP },
  { id: "notes.tagged", area: "notes", name: "Tagged", reward: { id: "crook-flail", name: "Crook and Flail", atTop: true }, levels: [5, 20, 50], goal: (t) => `Tag ${s(t, "note")}`, count: daysTotal("notes.tagged"), unknown: DESKTOP },
  { id: "notes.filed_away", area: "notes", name: "Filed Away", reward: { id: "scarab-crown", name: "Scarab Crown", atTop: true }, levels: [10, 30, 75], goal: (t) => `Keep ${s(t, "note")} in folders`, count: daysTotal("notes.filed"), unknown: DESKTOP },
  { id: "notes.connected", area: "notes", name: "Connected", reward: { id: "anubis-mask", name: "Mask of Anubis", atTop: true }, levels: [5, 25, 60], goal: (t) => `Link notes together ${s(t, "time")}`, count: daysTotal("notes.links"), unknown: DESKTOP },
  { id: "notes.second_draft", area: "notes", name: "Second Draft", reward: { id: "hieroglyphs", name: "Hieroglyphs glow", atTop: true }, levels: [5, 20, 50], goal: (t) => `Come back to ${s(t, "note")} on a later day`, count: daysTotal("notes.revisited"), unknown: DESKTOP },
  { id: "notes.prolific", area: "notes", name: "Prolific", reward: { id: "desert-sands", name: "Desert Sands material", atTop: true }, levels: [5000, 20000, 50000], goal: (t) => `Write ${s(t, "word")} in notes`, count: daysTotal("notes.words"), unknown: DESKTOP },
  { id: "notes.hub", area: "notes", name: "Hub", reward: { id: "sphinx", name: "The Sphinx personality", atTop: true }, levels: [3, 5, 8], goal: (t) => `Have one note linked from ${t} others`, count: fromDays("notes.hub", largest), unknown: DESKTOP },
  { id: "notes.note_habit", area: "notes", name: "Note Habit", reward: { id: "sarcophagus", name: "The Sarcophagus", atTop: true }, levels: [2, 5, 8], goal: (t) => `Write notes on 3 or more days a week, in ${s(t, "week")}`, count: fromDays("notes.writing", (days) => weeksWith(days, 3)), unknown: DESKTOP },

  // ---------- Birthdays ----------
  { id: "birthdays.never_forget", area: "birthdays", name: "Never Forget", reward: { id: "party-glasses", name: "Party Glasses", atTop: true }, levels: [5, 15, 30], goal: (t) => `Add ${s(t, "person", "people")}`, count: daysTotal("birthdays.people"), unknown: DESKTOP },
  { id: "birthdays.little_details", area: "birthdays", name: "Little Details", reward: { id: "party-hat", name: "Party Hat", atTop: true }, levels: [3, 10, 20], goal: (t) => `Write notes about ${s(t, "person", "people")}`, count: daysTotal("birthdays.noted"), unknown: DESKTOP },
  { id: "birthdays.heads_up", area: "birthdays", name: "Heads Up", reward: { id: "balloon-garland", name: "Balloon Garland", atTop: true }, levels: [5, 15, 30], goal: (t) => `Set an early reminder for ${s(t, "person", "people")}`, count: daysTotal("birthdays.reminders"), unknown: DESKTOP },
  { id: "birthdays.full_circle", area: "birthdays", name: "Full Circle", reward: { id: "confetti", name: "Confetti glow", atTop: true }, levels: [3, 4, 5], goal: (t) => `Remember ${t} kinds of people: family, friends, partner, work, other`, count: daysTotal("birthdays.relations"), unknown: DESKTOP },
  { id: "birthdays.every_month", area: "birthdays", name: "Every Month", reward: { id: "disco-ball", name: "Disco Ball material", atTop: true }, levels: [4, 8, 12], goal: (t) => (t === 12 ? "Have a birthday in all twelve months" : `Have birthdays in ${t} different months`), count: daysTotal("birthdays.months"), unknown: DESKTOP },
  { id: "birthdays.remembered", area: "birthdays", name: "Remembered", reward: { id: "birthday-cake", name: "The Birthday Cake", atTop: true }, levels: [3, 10, 25], goal: (t) => `Have ${s(t, "birthday")} come round while you had them saved`, count: daysTotal("birthdays.remembered"), unknown: DESKTOP },

  // ---------- Lemma ----------
  { id: "lemma.first_words", area: "lemma", name: "First Words", levels: [1, 25, 100], goal: (t) => (t === 1 ? "Chat with Lemma" : `Have ${t} chats with Lemma`) },
  { id: "lemma.trusted_hands", area: "lemma", name: "Trusted Hands", levels: [10, 100], goal: (t) => `Confirm ${s(t, "change card")}` },
  { id: "lemma.makeover", area: "lemma", name: "Makeover", levels: [1], goal: () => "Change Lemma's look", count: (k) => (k.lookChanged ? 1 : 0) },
  { id: "lemma.say_it_out_loud", area: "lemma", name: "Say It Out Loud", secret: true, levels: [1], goal: () => "Talk to Lemma out loud" },

  // ---------- Playground ----------
  { id: "playground.squad", area: "playground", name: "Squad", levels: [1, 5, 10], goal: (t) => `Make ${t === 1 ? "a friend" : s(t, "friend")} in the Playground`, count: (k) => k.friends, unknown: "Join the Playground to count your friends." },
  { id: "playground.cheerleader", area: "playground", name: "Cheerleader", levels: [10, 50, 200], goal: (t) => `Cheer friends on ${s(t, "time")}` },
  { id: "playground.podium", area: "playground", name: "Podium", levels: [1], goal: () => "Finish a week in your friends' top three" },
  { id: "playground.champion", area: "playground", name: "Champion", levels: [1], goal: () => "Win a week or a month" },
  { id: "playground.blue_flame", area: "playground", name: "Blue Flame", levels: [30], goal: () => "Keep any streak going for 30 days", count: (k) => longestOfAll(k) },
  { id: "playground.nova", area: "playground", name: "Nova", levels: [100], goal: () => "Keep any streak going for 100 days", count: (k) => longestOfAll(k) },
  { id: "playground.tourist", area: "playground", name: "Tourist", secret: true, levels: [1], goal: () => "Visit every district of the hidden city" },
];

/** The longest streak of any metric: what lights the Playground's flames. */
function longestOfAll(k: Known): number {
  return Math.max(0, ...Object.entries(k.days).filter(([metric]) => !ACHIEVEMENT_METRICS.includes(metric)).map(([, days]) => bestStreak(days)));
}

/** The count that earns an achievement's reward. */
export const rewardTarget = (a: Achievement) => (a.reward?.atTop ? a.levels[a.levels.length - 1] : a.levels[0]);

/** Every item an achievement gives, each with the count that earns it. */
export function rewardsOf(a: Achievement): { id: RewardId; name: string; from?: string; target: number }[] {
  if (a.stepRewards) return a.stepRewards.map((reward, i) => ({ ...reward, target: a.levels[i] }));
  return a.reward ? [{ ...a.reward, target: rewardTarget(a) }] : [];
}

/** Which achievement gives a reward, and at what count. */
export function rewardSource(id: string) {
  for (const achievement of ACHIEVEMENTS) {
    const reward = rewardsOf(achievement).find((item) => item.id === id);
    if (reward) return { achievement, reward };
  }
  return undefined;
}

export type SharedCounts = Record<string, number>;

/** Only known achievements and sensible numbers, from whatever a profile holds. */
export function readSharedCounts(raw: unknown): SharedCounts {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(SHARED_COUNTS.flatMap((id) => {
    const n = (raw as Record<string, unknown>)[id];
    return typeof n === "number" && Number.isFinite(n) && n > 0 ? [[id, Math.floor(n)]] : [];
  }));
}

/** The best each device has seen: these counts only ever go up. */
export function mergeSharedCounts(a: SharedCounts, b: SharedCounts): SharedCounts {
  return Object.fromEntries(SHARED_COUNTS.flatMap((id) => {
    const best = Math.max(a[id] ?? 0, b[id] ?? 0);
    return best > 0 ? [[id, best]] : [];
  }));
}

/** What this device can count of them. */
export function countsToShare(known: Known): SharedCounts {
  return readSharedCounts(Object.fromEntries(SHARED_COUNTS.map((id) => [id, ACHIEVEMENTS.find((a) => a.id === id)?.count?.(known)])));
}

/** Every reward these numbers, and those shared by the person's other devices, have earned. */
export function earnedRewards(known: Known, shared: SharedCounts = {}): RewardId[] {
  return ACHIEVEMENTS.flatMap((a) => {
    const count = Math.max(a.count?.(known) ?? 0, shared[a.id] ?? 0);
    return rewardsOf(a).filter((reward) => count >= reward.target).map((reward) => reward.id);
  });
}
