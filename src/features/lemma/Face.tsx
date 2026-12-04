import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import type { LucideIcon } from "lucide-react";
import { EVERYDAY_HEADWEAR, HOLDINGS, hasFirstLight, lookColors, lookForRewards, lookForRole, useLook, type Look } from "./look";
import { useAchievementRewards } from "./achievements/useAchievementRewards";
import { useAccount } from "../../shell/useAccount";
import { useLemma, type LemmaState } from "./state";
import type { createCompanionScene, SceneState } from "./scene";
import { nameOf, usePersona, type Personality } from "./persona";
import { expressionOf, type Mood } from "./expressions";
import { useCompanionPrefs } from "./preferences";
import { hasTalked, HINT_TAPS, markTalked, TAP_WINDOW_MS, tapHint } from "./talk";
import type { IdleContext } from "./idleMotion";
import type { CompletedAction } from "./dialogue";
import { useCompassSteady } from "./useCompassSteady";
import { EverydayIllustration } from "./everydayIllustration";

export type { Mood } from "./expressions";

export function moodOf(s: LemmaState, now = new Date()): Mood {
  if (s.feeling === "acknowledged" && s.activity !== "listening" && s.activity !== "speaking") return "acknowledged";
  if (s.slow && ["thinking", "looking", "preparing"].includes(s.activity)) return "patient";
  if (s.activity !== "idle") return s.activity;
  if (s.feeling) return s.feeling;
  if (s.waiting > 0) return "waiting";
  const hour = now.getHours();
  return hour >= 23 || hour < 5 ? "sleepy" : "idle";
}

interface FaceProps {
  mood: Mood;
  size?: number;
  level?: number;
  tool?: { icon: LucideIcon; color?: string } | null;
  /** Small identity marks use a static illustration, without a WebGL context. */
  alive?: boolean;
  look?: Look;
  /** Tap to greet; drag or use arrow keys to inspect the 3D body. */
  interactive?: boolean;
  /** Which way he turns (see `SceneState`): on the desktop, towards the middle of the screen. */
  facing?: { x: number; y: number };
  /** Where his eyes go (the cursor, anywhere on the screen); left out, they follow the mouse over him. */
  gaze?: { x: number; y: number } | null;
  /** Words in his face socket in place of his face (a timer counting). */
  display?: { text: string; color?: string } | null;
  quiet?: boolean;
  /** Double-clicked: talk to him. With it, tapping him instead gets a hint on how. */
  onTalk?: () => void;
  idlePreview?: number;
  idleContext?: IdleContext;
  onIdleComplete?: (kind: CompletedAction) => void;
  dialogueRef?: (node: HTMLElement | null) => void;
  /** Someone else's Lemma (the Playground): its personality, name and keepsakes, not yours. */
  peer?: { personality: Personality; name: string; admin: boolean; firstLight: boolean };
}

export function Face({ mood, size = 120, level = 0, tool, alive = true, look: given, interactive = false, facing, gaze, display, quiet = false, idlePreview = 0, idleContext, onIdleComplete, dialogueRef, onTalk, peer }: FaceProps) {
  const chosen = useLook();
  const { brightness, movement } = useCompanionPrefs();
  const own = usePersona();
  const persona = peer ? { name: peer.name, personality: peer.personality } : own;
  const me = nameOf(persona);
  const context = useLemma();
  const focused = quiet || context.focused;
  const compact = size < 90;
  const [account] = useAccount();
  const admin = peer ? peer.admin : account?.state === "signed_in" && account.admin;
  const firstLight = peer ? peer.firstLight : hasFirstLight(account);
  const rewards = useAchievementRewards(!peer);
  const look = useMemo(() => {
    const permitted = lookForRole(given ?? chosen, admin, firstLight);
    return peer ? permitted : lookForRewards(permitted, rewards);
  }, [given, chosen, admin, firstLight, peer, rewards]);
  // Someone else's compass always shows settled: their day is their own business.
  const ownCompassSteady = useCompassSteady(alive && !peer && look.holding === "true-compass");
  const compassSteady = !!peer || ownCompassSteady;
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof createCompanionScene> | null>(null);
  const latest = useRef<SceneState>({ look, mood, level, working: !!tool, facing, gaze, display, brightness, movement, personality: persona.personality, focused, compact, admin, firstLight, compassSteady, idleContext, onIdleComplete });
  latest.current = { look, mood, level, working: !!tool, facing, gaze, display, brightness, movement, personality: persona.personality, focused, compact, admin, firstLight, compassSteady, idleContext, onIdleComplete };
  const [ready, setReady] = useState(false);
  const [greeted, setGreeted] = useState(false);
  const timer = useRef(0);
  const drag = useRef<{ x: number; y: number; fromX: number; fromY: number; moved: boolean } | null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    setReady(false);
    if (!alive) return;
    let cancelled = false;
    // The renderer and Three.js only load when a live companion is on screen.
    void import("./scene").then(({ createCompanionScene }) => {
      if (cancelled || !host.current) return;
      scene.current = createCompanionScene(host.current, latest.current, setReady);
    }).catch(() => { if (!cancelled) setReady(false); });
    return () => { cancelled = true; scene.current?.dispose(); scene.current = null; };
  }, [alive]);
  useEffect(() => { scene.current?.update(latest.current); }, [look, mood, level, !!tool, facing?.x, facing?.y, gaze?.x, gaze?.y, display?.text, display?.color, brightness, movement, persona.personality, focused, compact, admin, firstLight, compassSteady, idleContext, onIdleComplete]);
  useEffect(() => {
    dialogueRef?.(host.current);
    return () => dialogueRef?.(null);
  }, [dialogueRef]);
  const previewed = useRef(0);
  useEffect(() => {
    if (ready && idlePreview > 0 && previewed.current !== idlePreview) { previewed.current = idlePreview; scene.current?.previewIdle(); }
  }, [idlePreview, ready]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const greet = () => {
    scene.current?.greet();
    setGreeted(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setGreeted(false); scene.current?.update(latest.current); }, 1600);
  };
  // Tapped (not double-clicked) when he can be talked to: after a couple of
  // taps, or the first if they've never talked to him, he says how, his way.
  // A double-click's own two clicks don't count: the hint waits to be sure.
  const [hint, setHint] = useState<string | null>(null);
  const taps = useRef({ count: 0, last: 0 });
  const hintTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(hintTimer.current), []);
  useEffect(() => {
    if (!hint) return;
    const gone = window.setTimeout(() => setHint(null), 4000);
    return () => window.clearTimeout(gone);
  }, [hint]);
  const tapped = () => {
    if (!onTalk) return;
    window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => {
      const now = Date.now();
      const t = taps.current;
      t.count = now - t.last < TAP_WINDOW_MS ? t.count + 1 : 1;
      t.last = now;
      if (t.count >= HINT_TAPS || !hasTalked()) setHint(tapHint(persona.personality));
    }, 350);
  };
  const talk = () => {
    window.clearTimeout(hintTimer.current);
    taps.current.count = 0;
    setHint(null);
    markTalked();
    onTalk?.();
  };
  const displayedMood = greeted && ["idle", "sleepy", "waiting", "happy"].includes(mood) ? "happy" : mood;
  const Tool = tool?.icon ?? (!ready && size >= 50 ? HOLDINGS.find((h) => h.id === look.holding)?.icon : null);
  return (
    <div
      ref={host}
      className={`lemma-face${interactive ? " is-interactive" : ""}`}
      style={{ width: size, height: size, ...lookColors(look) } as CSSProperties}
      data-mood={displayedMood}
      data-personality={persona.personality}
      data-quiet={focused || undefined}
      data-idle-context={idleContext}
      data-display={display?.text}
      data-shape={look.shape}
      data-holding={look.holding}
      data-headwear={look.accessory}
      data-neckwear={look.neckwear}
      data-facewear={look.facewear}
      data-finish={look.finish}
      data-compass-steady={look.holding === "true-compass" ? String(compassSteady) : undefined} data-glow-effect={look.glowEffect}
      data-renderer={ready ? "3d" : "illustration"}
      role={interactive ? "button" : "img"}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `${me}, ${displayedMood === "idle" ? "ready" : displayedMood}. Tap to say hello${onTalk ? ", double-click to talk" : ""}; drag or use arrow keys to turn.` : `${me}, ${mood === "idle" ? "ready" : mood}`}
      onClick={interactive ? () => { if (!dragged.current) { greet(); tapped(); } } : undefined}
      onDoubleClick={interactive && onTalk ? () => { if (!dragged.current) talk(); } : undefined}
      onKeyDown={interactive ? (e) => {
        if (["Enter", " ", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
          e.preventDefault();
          if (e.key === "Enter" || e.key === " ") greet();
          else scene.current?.turn(e.key === "ArrowLeft" ? -0.3 : e.key === "ArrowRight" ? 0.3 : 0, e.key === "ArrowUp" ? -0.1 : e.key === "ArrowDown" ? 0.1 : 0);
        }
      } : undefined}
      onPointerDown={interactive ? (e) => {
        if (e.button !== 0) return;
        dragged.current = false;
        drag.current = { x: e.clientX, y: e.clientY, fromX: e.clientX, fromY: e.clientY, moved: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      } : undefined}
      onPointerMove={interactive ? (e) => {
        if (!drag.current) return;
        const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y;
        // A hand that wobbles while clicking is still a click.
        drag.current = { ...drag.current, x: e.clientX, y: e.clientY, moved: drag.current.moved || Math.hypot(e.clientX - drag.current.fromX, e.clientY - drag.current.fromY) >= 8 };
        scene.current?.turn(dx * 0.012, dy * 0.006);
      } : undefined}
      onPointerUp={interactive ? (e) => {
        dragged.current = !!drag.current?.moved;
        drag.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      } : undefined}
      onLostPointerCapture={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
    >
      <span className="lemma-color-probe" data-glow style={{ color: "var(--lemma-glow)" }} />
      <span className="lemma-color-probe" data-shell style={{ color: "var(--lemma-shell)" }} />
      {!ready && <Illustration look={look} mood={displayedMood} personality={persona.personality} compact={compact} />}
      {!ready && display && <span className="lemma-display" style={{ color: display.color }} aria-hidden="true">{display.text}</span>}
      {Tool && <span className="lemma-work-badge" style={{ color: tool?.color }} aria-hidden="true"><Tool size={14} /></span>}
      {hint && <span className="lemma-face-hint" role="status">{hint}</span>}
    </div>
  );
}

/** A readable companion still appears on devices without WebGL. */
function Illustration({ look, mood, personality, compact }: { look: Look; mood: Mood; personality: Personality; compact: boolean }) {
  const id = useId();
  const expression = expressionOf(mood, personality, compact);
  const paint = (value: string, fallback: string) => value === "theme" ? "var(--lemma-glow)" : /^#[\da-f]{6}$/i.test(value) ? value : fallback;
  return <svg className="lemma-illustration" viewBox="-100 -100 200 200" aria-hidden="true">
    <defs><radialGradient id={id} cx="30%" cy="25%"><stop stopColor="var(--lemma-glow)" stopOpacity="0.65" /><stop offset="1" stopColor="var(--lemma-shell)" /></radialGradient></defs>
    <ellipse cx="0" cy="76" rx="42" ry="7" fill="none" stroke="var(--lemma-glow)" opacity="0.35" />
    {/* The cloak hangs behind Lemma, from the shoulders; only its chain and clasp cross the front (drawn later). */}
    {look.neckwear === "general-cloak" && <path d="M-54 -8Q-74 40 -64 80Q-30 72 0 78Q30 72 64 80Q74 40 54 -8Z" fill={paint(look.neckwearColor, "#a3161f")} stroke="#f0c45a" strokeWidth="2" />}
    <g fill={look.finish === "matte" ? "var(--lemma-shell)" : `url(#${id})`} opacity={look.finish === "glass" ? 0.6 : look.finish === "skeleton" || look.finish === "living-ink" || look.finish === "voyage" || look.finish === "galaxy" || look.finish === "somersault-cloud" || look.finish === "thunderbolt" || look.finish === "dna-helix" || look.finish === "cash-storm" || look.finish === "desert-sands" || look.finish === "disco-ball" ? 0.42 : 1} stroke="var(--lemma-glow)" strokeWidth="1.6">
      {look.shape === "orb" ? <circle r="58" /> :
        look.shape === "prism" ? <rect x="-46" y="-54" width="92" height="108" rx="9" /> :
        look.shape === "pyramid" ? <><path d="M0 -65L62 43L3 62L-59 43Z" /><path d="M0 -65L3 62M3 62L62 43" fill="none" /></> :
        <path d="M0 -61C70 -61 63 0 25 55Q0 87 -25 55C-63 0 -70 -61 0 -61Z" />}
    </g>
    {look.finish === "skeleton" && <g fill="none" stroke="#c79a4f" strokeWidth="4"><circle cx="-13" cy="-33" r="13" strokeDasharray="4 2.5" /><circle cx="17" cy="36" r="9" strokeDasharray="3 2" /></g>}
    {look.finish === "voyage" && <g><path d="M-46 22Q-30 10 -14 22T18 22T46 18C42 44 24 54 0 55C-24 54 -42 44 -46 22Z" fill="#3a1236" /><path d="M-18 30H18L12 40H-12Z" fill="#14100f" /><path d="M0 30V10M-11 12H11L8 25H-8Z" fill="#e7dcc2" stroke="#8d2233" strokeWidth="1.5" /></g>}
    {look.finish === "living-ink" && <g><path d="M-44 -6Q-22 -14 0 -6T44 -6C46 26 28 48 0 50C-28 48 -46 26 -44 -6Z" fill="#090b12" /><circle cx="-24" cy="30" r="1.8" fill="#e8bf68" /><circle cx="22" cy="36" r="1.4" fill="#e8bf68" /><circle cx="30" cy="16" r="1.2" fill="#e8bf68" /></g>}
    {look.finish === "galaxy" && <g><circle r="52" fill="#0a0820" opacity="0.85" /><ellipse cy="-10" rx="44" ry="22" fill="#6a5cff" opacity="0.25" transform="rotate(-10 0 -10)" /><path d="M0 -10C14 -24 36 -16 40 -4M0 -10C-14 4 -36 -4 -40 -16" fill="none" stroke="#9fb5ff" strokeWidth="5" strokeLinecap="round" opacity="0.8" transform="rotate(-10 0 -10)" /><circle cy="-10" r="8" fill="#ffe2b0" /><circle cx="28" cy="-24" r="1.6" fill="#ff8fc8" /><circle cx="-30" cy="6" r="1.4" fill="#fff" /><circle cx="-20" cy="-32" r="1.2" fill="#cfe0ff" /></g>}
    {look.finish === "thunderbolt" && <g><circle r="54" fill="#120c2a" opacity="0.7" /><g fill="none" stroke="#d9ccff" strokeWidth="1.5" opacity="0.85"><path d="M0 -20L-14 -30L-10 -38L-30 -50" /><path d="M0 -20L18 -28L14 -36L40 -42" /><path d="M0 -20L-20 -4L-26 6L-48 10" /><path d="M0 -20L24 -10L28 2L50 4" /></g><path d="M-14 -20H14M-14 -20l-6 -5M-14 -20l-6 5M14 -20l6 -5M14 -20l6 5" stroke="#f2c45a" strokeWidth="3" strokeLinecap="round" /></g>}
    {look.finish === "dna-helix" && <g><circle r="54" fill="#06182e" opacity="0.7" /><path d="M-10 -44C-10 -28 10 -28 10 -12S-10 4 -10 20S10 36 10 44" fill="none" stroke="#7fd8ff" strokeWidth="2.5" /><path d="M10 -44C10 -28 -10 -28 -10 -12S10 4 10 20S-10 36 -10 44" fill="none" stroke="#ff9ed2" strokeWidth="2.5" /><path d="M-7 -36H7M-9 -20H9M-7 -4H7M-9 12H9M-7 28H7" stroke="#ffd24a" strokeWidth="1.5" /></g>}
    {look.finish === "cash-storm" && <g><circle r="54" fill="#0a2414" opacity="0.65" />{[[-26, -22, -15], [18, -30, 20], [-8, 6, 35], [24, 14, -25], [-30, 24, 10], [6, -6, -40]].map(([x, y, r]) => <rect key={`${x}${y}`} x={x - 9} y={y - 4.500} width="18" height="9" rx="1.500" fill="#8fcf96" stroke="#2f6b3c" strokeWidth="1" transform={`rotate(${r} ${x} ${y})`} />)}<circle cx="-12" cy="-36" r="4" fill="#f0c45a" /><circle cx="30" cy="-6" r="3.500" fill="#f0c45a" /></g>}
    {look.finish === "desert-sands" && <g><circle r="54" fill="#08070a" opacity="0.85" /><path d="M-8 34L14 4L36 34Z" fill="#d9a85a" opacity="0.5" /><path d="M-52 30Q-26 20 0 30T52 28C48 44 28 54 0 55C-28 54 -48 44 -52 30Z" fill="#c8913c" />{[[-30, -20], [-12, -34], [10, -26], [28, -12], [-36, 4], [20, 8], [0, -10], [-20, -6], [36, -30], [-6, 14]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.200 : 1.800} fill="#f2c46a" opacity="0.85" />)}<path d="M-40 -14Q0 -34 40 -16M-30 0Q0 -14 30 -2" fill="none" stroke="#f2c46a" strokeWidth="1" opacity="0.45" /></g>}
    {look.finish === "disco-ball" && <g><circle r="54" fill="#120818" opacity="0.85" /><path d="M0 -54V-40" stroke="#b8bcc6" strokeWidth="1.500" /><circle cy="-26" r="15" fill="#b8bcc6" /><g stroke="#4a4a58" strokeWidth=".8" fill="none"><path d="M-15 -30h30M-15 -22h30M-11 -36h22M-11 -16h22M0 -41v30M-8 -40q-3 14 0 28M8 -40q3 14 0 28" /></g>{[[-30, 8, "#ff4f6d"], [24, 14, "#3ab8ff"], [-10, 30, "#ffc23a"], [34, -14, "#5ad46a"], [-36, -18, "#c46aff"], [12, 38, "#ff8a3a"]].map(([x, y, c]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill={c as string} opacity=".75" />)}</g>}
    {look.finish === "somersault-cloud" && <g><circle r="54" fill="#f3a978" opacity="0.5" /><circle cy="-20" r="54" fill="#7a68c4" opacity="0.25" /><g fill="#ffe7a8" stroke="#e0a64a" strokeWidth="1"><circle cx="-22" cy="-30" r="12" /><circle cx="-6" cy="-34" r="15" /><circle cx="12" cy="-32" r="13" /><circle cx="26" cy="-28" r="10" /><path d="M-34 -28a6 6 0 1 1 -2 -8" fill="none" /><path d="M36 -26q8 2 14 -2" fill="none" /></g><path d="M-30 -44L30 -50" stroke="#b3261e" strokeWidth="4" strokeLinecap="round" /><path d="M-30 -44l-5 0.5M30 -50l5 -0.5" stroke="#f2c45a" strokeWidth="5" strokeLinecap="round" /></g>}
    <rect x="-36" y="-20" width="72" height="43" rx="21" fill="#071b26" />
    <g transform={`translate(${expression.gaze[0] * 70} ${-expression.gaze[1] * 70})`}>
      {mood === "happy" ? <path d="M-23 5Q-15 -8 -7 5M7 5Q15 -8 23 5" fill="none" stroke="var(--lemma-glow)" strokeWidth="4" strokeLinecap="round" /> :
        expression.eyes.map((height, i) => <rect key={i} x={i ? 10 : compact ? -22 : -20} y={2 - height * 7} width={compact ? 12 : 9} height={height * 14} rx="4" fill="var(--lemma-glow)" />)}
    </g>
    {expression.brows.map((tilt, i) => <path key={i} d="M-6 0Q0 -1 6 0" transform={`translate(${i ? 15 : -15} ${-expression.browY[i] * 70}) rotate(${-tilt * 180 / Math.PI})`} stroke="var(--lemma-glow)" strokeWidth="2" strokeLinecap="round" fill="none" />)}
    {expression.mouth === "round" ? <ellipse className={mood === "speaking" ? "lemma-illustration-talk" : undefined} cx="0" cy="15" rx="5" ry={mood === "speaking" ? 4 : 3} fill="none" stroke="var(--lemma-glow)" strokeWidth="2" /> :
      <path d={expression.mouth === "smile" ? "M-7 13Q0 19 7 13" : expression.mouth === "frown" ? "M-6 17Q0 11 6 17" : "M-5 15H5"} fill="none" stroke="var(--lemma-glow)" strokeWidth={compact ? 3 : 2} strokeLinecap="round" />}
    {look.accessory === "crown" && <g stroke={paint(look.headwearColor, "#ffd078")} strokeWidth="2" strokeLinejoin="round"><path d="M-30 -52L-36 -77L-18 -65L0 -85L18 -65L36 -77L30 -52Z" fill={paint(look.headwearColor, "#e9b84e")} /><path d="M-30 -55H30" /><path d="M0 -66L4 -62L0 -58L-4 -62Z" fill={"#c52e58"} stroke="none" /></g>}
    <EverydayIllustration look={look} paint={paint} />
    {look.neckwear === "bow" && <path d="M0 50L-17 41V59ZM0 50L17 41V59Z" fill={paint(look.neckwearColor, "#b83f55")} />}
    {look.neckwear === "tie" && <g fill={paint(look.neckwearColor, "#7a2e3a")} stroke="#491c25" strokeWidth="1" strokeLinejoin="round"><path d="M-5 36H5L7 44L0 49L-7 44ZM-4 48H4L9 68L0 77L-9 68Z" /></g>}
    {look.accessory === "fedora" && <g fill={paint(look.headwearColor, "#35343a")} stroke="#242329" strokeWidth="1.5"><ellipse cy="-52" rx="48" ry="9" /><path d="M-31 -53L-26 -83Q-16 -90 0 -81Q16 -90 26 -83L31 -53Z" /><path d="M-29 -62Q0 -56 29 -62L31 -53Q0 -47 -31 -53Z" fill="#19191d" /></g>}
    {look.neckwear === "cog-bolo" && <g fill="none" stroke={paint(look.neckwearColor, "#a67c4b")} strokeWidth="2" strokeLinecap="round"><path d="M-24 37Q-10 44 0 52Q10 44 24 37M-3 55L-5 72M3 55L5 72" /><circle cy="52" r="6" fill="#c79a4f" stroke="#8d6a2f" strokeDasharray="2.5 1.5" /></g>}
    {look.neckwear === "counts-collar" && <g><path d="M0 47C-16 46 -32 38 -40 18C-30 28 -22 32 -15 28C-12 36 -6 41 0 42C6 41 12 36 15 28C22 32 30 28 40 18C32 38 16 46 0 47Z" fill={paint(look.neckwearColor, "#121117")} stroke="#8c0f24" strokeWidth="1.5" /><circle cy="46" r="3.5" fill="#c0122f" stroke="#d9b163" /></g>}
    {look.accessory === "deerstalker" && <g fill="#8c7a5e" stroke="#4f4331" strokeWidth="1.5"><path d="M-58 -50Q-40 -58 -30 -55L-30 -49Q-44 -46 -58 -50ZM58 -50Q40 -58 30 -55L30 -49Q44 -46 58 -50Z" /><path d="M-36 -50Q-40 -84 0 -86Q40 -84 36 -50Q0 -44 -36 -50Z" /><path d="M0 -86V-48M-18 -82Q-22 -64 -20 -48M18 -82Q22 -64 20 -48" fill="none" /></g>}
    {look.accessory === "dragon-helm" && <g fill={paint(look.headwearColor, "#dfb04a")} stroke="#8a611a" strokeWidth="1.5"><path d="M-40 -48Q-42 -84 0 -86Q42 -84 40 -48Q0 -42 -40 -48Z" /><path d="M-40 -55Q0 -49 40 -55" fill="none" /><path d="M-10 -56C-8 -74 -2 -94 14 -96C8 -88 12 -80 8 -70C6 -64 4 -60 2 -54Z" fill="#c8922f" /><circle cx="-5" cy="-60" r="1.8" fill="#ff5a12" stroke="none" /></g>}
    {look.facewear === "griffin-goggles" && <g><path d="M-27 0Q-34 -2 -42 2M27 0Q34 -2 42 2" stroke="#4a3324" strokeWidth="4" fill="none" /><path d="M-29 -3l-3 5M-33 -3l-3 5M-37 -2l-3 5M29 -3l3 5M33 -3l3 5M37 -2l3 5" stroke="#eee6d2" strokeWidth="2.2" /><path d="M-36 2Q-39 10 -35 17Q-38 21 -36 25" stroke="#eee6d2" strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M-4 -1Q0 -3 4 -1" stroke={paint(look.facewearColor, "#c79a4f")} strokeWidth="3.5" fill="none" /><path d="M-3 -4l2 5M1 -4l2 5" stroke="#eee6d2" strokeWidth="1.5" />{[-15, 15].map(x => <g key={x}><circle cx={x} cy="2" r="14.5" fill="#4a3324" /><circle cx={x} cy="2" r="12.5" fill="#0d2850" stroke={paint(look.facewearColor, "#c79a4f")} strokeWidth="3.6" /><circle cx={x} cy="2" r="12.5" fill="none" stroke="#000" strokeOpacity=".35" strokeWidth="1" strokeDasharray="1 1.4" /><circle cx={x} cy="2" r="6" fill="none" stroke="#5fa8ff" strokeOpacity=".35" strokeWidth="1.2" /><path d={`M${x - 7} -3Q${x - 4} -7 ${x + 1} -7`} stroke="#bfe2ff" strokeOpacity=".7" strokeWidth="1.6" fill="none" strokeLinecap="round" /><g fill="#8a8f98">{[0, 1, 2, 3, 4, 5].map(i => <circle key={i} cx={x + Math.cos(i * 1.047 + 0.26) * 14.2} cy={2 + Math.sin(i * 1.047 + 0.26) * 14.2} r="1.1" />)}</g></g>)}</g>}
    {look.facewear === "three-realms" && <g strokeLinejoin="round" strokeLinecap="round">{[-1, 1].map(side => <g key={side} transform={`scale(${side} 1)`}><path d="M22 -18Q30 -32 40 -18Q44 -12 43 -8Q47 4 42 14Q37 23 27 22Q21 10 21 -4Z" fill={paint(look.facewearColor, "#ecd9b9")} stroke="#6a4a30" strokeWidth=".8" /><path d="M41 -3q2 5 -1 8" fill="none" stroke="#6a4a30" strokeWidth="1" />{side < 0 ? <g><path d="M30 -9q4 -3 8 -1" fill="none" stroke="#6a4a30" strokeWidth="1.2" /><ellipse cx="35" cy="-2" rx="3.4" ry="2" fill="#3a1a0a" /><circle cx="35" cy="-2" r="1.4" fill="#ff8a2a" /><ellipse cx="34" cy="13" rx="3" ry="2" fill="#3a1a0a" /><ellipse cx="34" cy="13" rx="1.6" ry="1" fill="#ff8a2a" /></g> : <g fill="none" stroke="#6a4a30" strokeWidth="1.1"><path d="M31 -2q3 2 6 0" /><path d="M31 12q3 2 6 0" /></g>}</g>)}<path d="M0 -36Q-22 -36 -23 -6Q-23 12 -14 22Q-6 30 0 30Q6 30 14 22Q23 12 23 -6Q22 -36 0 -36Z" fill={paint(look.facewearColor, "#ecd9b9")} stroke="#6a4a30" strokeWidth=".9" /><ellipse cx="-11" cy="0" rx="6" ry="4" fill="#071b26" /><ellipse cx="11" cy="0" rx="6" ry="4" fill="#071b26" /><g fill="none" stroke="#6a4a30" strokeOpacity=".75" strokeWidth="1.1"><path d="M-17 -8l11 2M17 -8l-11 2M-2 0v10M2 0v10M-7 8q-4 6 -3 12M7 8q4 6 3 12M-6 19q6 -2 12 0" /></g></g>}
    {look.neckwear === "zodiac-collar" && <g><path d="M-38 36Q0 66 38 36Q0 52 -38 36Z" fill={paint(look.neckwearColor, "#1a2452")} stroke="#ecc66e" strokeWidth="1.5" /><circle cy="58" r="5" fill="#1a2452" stroke="#ecc66e" strokeWidth="1.5" /><g fill="#fff1c8"><circle cx="-22" cy="44" r="1.2" /><circle cx="-14" cy="47" r="1.2" /><circle cx="14" cy="47" r="1.2" /><circle cx="23" cy="43" r="1.2" /></g><path d="M-22 44L-14 47M14 47L23 43" stroke="#ecc66e" strokeWidth="0.8" /></g>}
    {look.neckwear === "ribbon-bookmark" && <g fill={paint(look.neckwearColor, "#a3234a")}><path d="M-4 42H4L6 72L0 67L-6 72ZM-3 44L-16 62L-10 64L1 48Z" /><circle cy="43" r="3" fill="#e8bf68" /></g>}
    {look.accessory === "scribe-cap" && <g><path d="M-38 -50C-48 -72 -18 -84 8 -80C36 -76 50 -62 38 -50Q0 -42 -38 -50Z" fill={paint(look.headwearColor, "#3b2a58")} /><path d="M-38 -51Q0 -43 38 -51" fill="none" stroke="#e8bf68" strokeWidth="3" /><path d="M-22 -54C-34 -68 -32 -84 -22 -92C-14 -80 -14 -66 -20 -54Z" fill="#f1e8d6" /></g>}
    {look.accessory === "planetary-halo" && <g><ellipse cy="-76" rx="40" ry="8" fill="none" stroke={paint(look.headwearColor, "#a9c4ff")} strokeWidth="1.5" /><ellipse cy="-76" rx="24" ry="5" fill="none" stroke={paint(look.headwearColor, "#a9c4ff")} strokeWidth="1.2" /><circle cy="-76" r="4" fill="#ffd27a" /><circle cx="38" cy="-79" r="5" fill="#d6b48a" /><circle cx="-22" cy="-73" r="3.5" fill="#2f86c4" /><circle cx="14" cy="-71" r="2.5" fill="#c66a46" /></g>}
    {look.accessory === "galactic-crown" && <g><path d="M-40 -48L-42 -68L-30 -58L-20 -76L-10 -60L0 -88L10 -60L20 -76L30 -58L42 -68L40 -48Q0 -42 -40 -48Z" fill={paint(look.headwearColor, "#3a3f9a")} stroke="#ecc66e" strokeWidth="1.5" strokeLinejoin="round" /><circle cy="-70" r="7" fill="#b89bff" opacity="0.8" /><circle cy="-70" r="2.5" fill="#fff6e0" /><ellipse cy="-70" rx="10" ry="4" fill="none" stroke="#ecc66e" strokeWidth="1" /><circle cx="-42" cy="-68" r="1.6" fill="#fff" /><circle cx="42" cy="-68" r="1.6" fill="#fff" /><circle cx="-20" cy="-76" r="1.6" fill="#fff" /><circle cx="20" cy="-76" r="1.6" fill="#fff" /></g>}
    {look.accessory === "gearwright-hat" && <g><path d="M-36 -96h6l1 4h-8Z M-34 -92v34" fill="#c47a42" stroke="#c47a42" strokeWidth="3" /><circle cx="-35" cy="-102" r="4" fill="#f2f2f2" opacity=".7" /><circle cx="-31" cy="-108" r="3" fill="#f2f2f2" opacity=".5" /><g fill={paint(look.headwearColor, "#26252b")} stroke="#17161a" strokeWidth="1.5"><ellipse cy="-52" rx="43" ry="7" /><path d="M-25 -53L-28 -92H28L25 -53Z" /></g><path d="M0 -92v-10M-8 -104l8 2 8 -2" stroke="#c79a4f" strokeWidth="1.500" fill="none" /><circle cx="-8" cy="-104" r="2.500" fill="#e4c47f" /><circle cx="8" cy="-104" r="2.500" fill="#e4c47f" /><path d="M-26 -66H26L25.5 -58H-25.5Z" fill="#c79a4f" /><circle cx="-8" cy="-62" r="5" fill="#ffb347" stroke="#e4c47f" strokeWidth="2" /><circle cx="8" cy="-62" r="5" fill="#ffb347" stroke="#e4c47f" strokeWidth="2" /><circle cx="18" cy="-78" r="6" fill="#e4c47f" stroke="#8d6a2f" strokeDasharray="2.500 1.500" /><circle cx="-17" cy="-78" r="4.500" fill="#f4ecd8" stroke="#c79a4f" strokeWidth="1.500" /><path d="M-17 -78l2 -3" stroke="#2a2018" strokeWidth="1" /></g>}
    {look.facewear === "loupe" && <g><path d="M-40 4Q-36 -20 0 -24Q36 -20 40 4" fill="none" stroke={paint(look.facewearColor, "#c79a4f")} strokeWidth="3" /><circle cx="0" cy="-24" r="6.5" fill={paint(look.facewearColor, "#c79a4f")} stroke="#7a5a20" strokeWidth=".8" /><circle cx="0" cy="-24" r="4.6" fill="none" stroke="#e8c779" strokeWidth="1.8" strokeDasharray="1.6 1.2" /><circle cx="0" cy="-24" r="1.3" fill="#c52e58" /><path d="M6 -22L22 -8" stroke="#7d848e" strokeWidth="2" /><circle cx="15" cy="2" r="17" fill="none" stroke="#c9a44a" strokeWidth="3.4" strokeDasharray="2.4 1.6" /><circle cx="15" cy="2" r="14" fill="#d9f2ff" fillOpacity=".18" stroke={paint(look.facewearColor, "#c79a4f")} strokeWidth="3" /><circle cx="15" cy="2" r="11" fill="none" stroke="#f0dca0" strokeWidth="1.2" /><circle cx="15" cy="2" r="8.5" fill="none" stroke="#f0dca0" strokeWidth="1" /><circle cx="15" cy="2" r="6" fill="none" stroke={paint(look.facewearColor, "#c79a4f")} strokeWidth="1.8" /><path d="M8 -4Q11 -7 15 -7" stroke="#fff" strokeOpacity=".7" strokeWidth="1.3" fill="none" strokeLinecap="round" /></g>}
    {look.facewear === "stardust-lenses" && <g><defs><radialGradient id={`${id}-gal`}><stop stopColor="#f6d8ff" /><stop offset=".25" stopColor="#7a3fb0" /><stop offset=".7" stopColor="#2a1050" /><stop offset="1" stopColor="#0b0618" /></radialGradient></defs><path d="M-3 -1Q0 -4 3 -1" fill="none" stroke={paint(look.facewearColor, "#c9cfe0")} strokeWidth="2.2" /><path d="M1 -6Q8 -6 14 -11" stroke="#8fd0ff" strokeOpacity=".6" strokeWidth="2.5" fill="none" strokeLinecap="round" /><circle cx="0" cy="-6" r="2.2" fill="#f4fbff" />{[-15, 15].map(x => <g key={x}><circle cx={x} cy="2" r="12.5" fill={`url(#${id}-gal)`} stroke={paint(look.facewearColor, "#c9cfe0")} strokeWidth="2.8" /><circle cx={x} cy="2" r="10.6" fill="none" stroke="#f1d58e" strokeWidth=".8" /><circle cx={x} cy="2" r="14.6" fill="none" stroke="#f1d58e" strokeWidth=".6" /><path d="M0 -5a5 5 0 1 0 0 10a3.6 5 0 1 1 0 -10Z" fill="#f1d58e" transform={`translate(${x + Math.sign(x) * 14} -11) rotate(${Math.sign(x) * 35}) scale(${-Math.sign(x)} 1)`} /><g fill="#fff1c2">{[0, 1, 2, 3, 4, 5, 6].map(i => { const a = i * 0.8976 + 0.45, cx = x + Math.cos(a) * 12.5, cy = 2 + Math.sin(a) * 12.5; return <path key={i} d={`M${cx} ${cy - 2.2}L${cx + 0.6} ${cy - 0.6}L${cx + 2.2} ${cy}L${cx + 0.6} ${cy + 0.6}L${cx} ${cy + 2.2}L${cx - 0.6} ${cy + 0.6}L${cx - 2.2} ${cy}L${cx - 0.6} ${cy - 0.6}Z`} />; })}</g><g fill="#e8dcff"><circle cx={x - 4} cy="-2" r="1" /><circle cx={x + 4} cy="6" r=".8" /><circle cx={x + 3} cy="-4" r=".7" /></g></g>)}<circle cx="-31" cy="10" r="2.4" fill="#c66a46" /><circle cx="31" cy="-6" r="2.6" fill="#e8d6a6" /><ellipse cx="31" cy="-6" rx="4.6" ry="1.3" fill="none" stroke="#e8d6a6" strokeWidth=".9" transform="rotate(-20 31 -6)" /><path d="M-27 1L-36 -2M27 1L36 -2" stroke={paint(look.facewearColor, "#c9cfe0")} strokeWidth="2.2" /></g>}
    {look.facewear === "eclipse-shades" && <g><path d="M-36 -12Q0 -16 36 -12Q38 4 34 12Q20 15 9 13Q4 5 0 5Q-4 5 -9 13Q-20 15 -34 12Q-38 4 -36 -12Z" fill={paint(look.facewearColor, "#f4b13a")} stroke="#8a5a12" strokeWidth="1" strokeLinejoin="round" /><path d="M-36 -2L-42 -4M36 -2L42 -4" stroke="#8a5a12" strokeWidth="2" strokeLinecap="round" />{[-19, 19].map(x => <g key={x}><ellipse cx={x} cy="0.5" rx="11.5" ry="8.5" fill="#0b0b0e" /><circle cx={x} cy="0.5" r="5.6" fill="#ffb347" opacity=".45" /><circle cx={x} cy="0.5" r="4.6" fill="none" stroke="#ffd27a" strokeWidth="1.2" /><circle cx={x + 0.6} cy="0.3" r="4.3" fill="#050506" /><circle cx={x + 3.6} cy="-2.6" r="1.1" fill="#fff6dc" /><path d={`M${x - 8} 0.5h-1.5M${x + 8} 0.5h1.5M${x} -6.5v-1.2M${x} 7.5v1.2`} stroke="#ffb347" strokeWidth=".8" /></g>)}<g fill="#fff3c4">{[-28, -10, 10, 28].map(x => <path key={x} d={`M${x} -12.5l.8 1.6l1.7 .3l-1.2 1.2l.3 1.7l-1.6 -.8l-1.6 .8l.3 -1.7l-1.2 -1.2l1.7 -.3Z`} />)}</g></g>}
    {look.facewear === "gorgon-mask" && <g strokeLinejoin="round"><path d="M-40 -16Q-42 -28 -20 -32Q0 -36 20 -32Q42 -28 40 -16Q46 6 26 16Q12 22 0 14Q-12 22 -26 16Q-46 6 -40 -16Z" fill={paint(look.facewearColor, "#5a554a")} stroke="#2a2720" strokeWidth="1" /><path d="M-34 -10q6 -8 14 -4M34 -10q-6 -8 -14 -4M-32 8q8 2 12 -4M32 8q-8 2 -12 -4" stroke="#8a8370" strokeWidth="1" fill="none" /><ellipse cx="-15" cy="0" rx="9" ry="7.5" fill="#071b26" stroke="#2a2720" strokeWidth="1.2" /><ellipse cx="15" cy="0" rx="9" ry="7.5" fill="#071b26" stroke="#2a2720" strokeWidth="1.2" /><circle cx="0" cy="-20" r="7.5" fill="#7a735f" stroke="#2a2720" strokeWidth=".8" /><path d="M-3 -21h2M1 -21h2M-2 -16q2 1 4 0" stroke="#2a2720" strokeWidth="1" /><circle cx="-2" cy="-21" r=".9" fill="#9bff6a" /><circle cx="2" cy="-21" r=".9" fill="#9bff6a" /><g fill="none" stroke="#4f6e3a" strokeWidth="4" strokeLinecap="round"><path d="M-6 -27q-8 -6 -18 -4q-14 4 -18 14q-4 12 -2 22" /><path d="M6 -27q8 -6 18 -4q14 4 18 14q4 12 2 22" /><path d="M-4 -28q-2 -8 4 -12q6 -4 4 -10" /><path d="M-26 14q-8 2 -10 -4q-2 -6 4 -6" /><path d="M26 14q8 2 10 -4q2 -6 -4 -6" /></g><g fill="none" stroke="#a3c47a" strokeWidth="1" strokeDasharray="1.5 2.5"><path d="M-6 -27q-8 -6 -18 -4q-14 4 -18 14q-4 12 -2 22" /><path d="M6 -27q8 -6 18 -4q14 4 18 14q4 12 2 22" /></g><g fill="#4f6e3a"><ellipse cx="-44" cy="12" rx="3.2" ry="4.4" /><ellipse cx="44" cy="12" rx="3.2" ry="4.4" /><ellipse cx="4" cy="-50" rx="3.4" ry="4.4" /></g><path d="M-44 16l-1 3M-44 16l1 3M44 16l-1 3M44 16l1 3M4 -54l-1 -3M4 -54l1 -3" stroke="#d33" strokeWidth=".8" /><g fill="#ffd34a"><circle cx="-45" cy="11" r=".8" /><circle cx="-43" cy="11" r=".8" /><circle cx="43" cy="11" r=".8" /><circle cx="45" cy="11" r=".8" /><circle cx="3" cy="-49" r=".8" /><circle cx="5" cy="-49" r=".8" /></g></g>}
    {look.neckwear === "ariadne-thread" && <g fill="none" stroke={paint(look.neckwearColor, "#f2c45a")} strokeWidth="1.6"><path d="M-52 26Q0 50 52 26M-55 33Q0 58 55 33M-54 40Q0 64 54 40" opacity="0.95" /><path d="M-55 33Q0 58 55 33" strokeWidth="6" opacity="0.22" /></g>}
    {look.neckwear === "green-girdle" && <g><path d="M48 22L-40 56L-44 46L44 12Z" fill={paint(look.neckwearColor, "#2f7a45")} stroke="#ecc66e" strokeWidth="1.2" /><circle cx="4" cy="34" r="7" fill="#a01822" stroke="#ecc66e" strokeWidth="1.2" /><path d="M4 28L7.5 38L-1 32H9L0.5 38Z" fill="none" stroke="#ecc66e" strokeWidth="1" /><path d="M-42 52L-48 68M-40 54L-36 70" stroke={paint(look.neckwearColor, "#2f7a45")} strokeWidth="4" strokeLinecap="round" /></g>}
    {look.accessory === "jamshid-crown" && <g><path d="M-34 -50V-64H-28V-70H-20V-64H-8V-70H0V-76H0V-70H8V-64H20V-70H28V-64H34V-50Q0 -44 -34 -50Z" fill={paint(look.headwearColor, "#e0b04a")} stroke="#7a5418" strokeWidth="1.2" /><path d="M-34 -60L-58 -86L-36 -72M34 -60L58 -86L36 -72" fill={paint(look.headwearColor, "#e0b04a")} stroke="#7a5418" strokeWidth="1.2" /><circle cy="-88" r="8" fill="#1f3c94" stroke="#e6b955" strokeWidth="1.5" /><path d="M-10 -86Q0 -72 10 -86" fill="none" stroke="#e0b04a" strokeWidth="3" /></g>}
    {look.accessory === "boar-helm" && <g><path d="M-42 -46Q-44 -88 0 -90Q44 -88 42 -46Q0 -40 -42 -46Z" fill={paint(look.headwearColor, "#6d7178")} stroke="#3a3d42" strokeWidth="1.5" /><path d="M0 -90V-44M-42 -50Q0 -44 42 -50" fill="none" stroke="#d2a253" strokeWidth="3" /><path d="M-14 -94Q0 -104 16 -98L22 -94L16 -92H-14Z" fill="#d2a253" stroke="#7a5418" strokeWidth="1" /><circle cx="14" cy="-97" r="1.4" fill="#ff2236" /></g>}
    {look.facewear === "gladiator-mask" && <g fill={paint(look.facewearColor, "#d4d9de")} stroke="#6c737a" strokeWidth="1.2" strokeLinejoin="round"><path d="M0 -26L28 -20L40 -12L42 2L34 10L30 36H20L18 14L8 10H-8L-18 14L-20 36H-30L-34 10L-42 2L-40 -12L-28 -20Z" /><path d="M-34 -8H-6L-6 6Q-20 8 -30 4ZM34 -8H6L6 6Q20 8 30 4Z" fill="#071b26" /><path d="M-4 -12H4L6 10L0 13L-6 10Z" /></g>}
    {look.accessory === "laurel-wreath" && <g fill={paint(look.headwearColor, "#e6bd52")} stroke="#8a6418" strokeWidth="0.8">{[-1, 1].map(side => [0, 1, 2, 3, 4, 5].map(i => <ellipse key={`${side}${i}`} cx={side * (40 - i * 6)} cy={-50 - i * 4 + (i % 2 ? -3 : 3)} rx="6" ry="2.6" transform={`rotate(${side * (-30 + i * 12)} ${side * (40 - i * 6)} ${-50 - i * 4})`} />))}</g>}
    {look.accessory === "centurion-helm" && <g><path d="M-44 -64A44 40 0 0 1 44 -64" fill="none" stroke="#b3261e" strokeWidth="16" /><path d="M-38 -64A38 34 0 0 1 38 -64" fill="none" stroke={paint(look.headwearColor, "#c9ced4")} strokeWidth="3" /><path d="M-40 -46Q-40 -76 0 -76Q40 -76 40 -46Q0 -40 -40 -46Z" fill={paint(look.headwearColor, "#c9ced4")} stroke="#6c737a" strokeWidth="1.2" /><path d="M-40 -48Q0 -42 40 -48" fill="none" stroke="#e0b45a" strokeWidth="3" /><path d="M-40 -46L-44 -26L-34 -30L-36 -46M40 -46L44 -26L34 -30L36 -46" fill={paint(look.headwearColor, "#c9ced4")} stroke="#e0b45a" strokeWidth="1.2" /></g>}
    {look.neckwear === "phalerae" && <g><path d="M-42 28Q0 50 42 28M-38 44Q0 62 38 44" fill="none" stroke={paint(look.neckwearColor, "#6b4226")} strokeWidth="3" />{[[-22, 40, "#e8bf5a"], [0, 44, "#dfe4ea"], [22, 40, "#e8bf5a"], [-11, 57, "#dfe4ea"], [11, 57, "#e8bf5a"]].map(([x, y, c]) => <circle key={`${x}${y}`} cx={x as number} cy={y as number} r="5" fill={c as string} stroke="#7a5414" strokeWidth="1" />)}</g>}
    {look.neckwear === "general-cloak" && <g><path d="M-50 -4Q0 52 50 -4" fill="none" stroke="#f0c45a" strokeWidth="1.5" strokeDasharray="2 1.5" /><circle cx="50" cy="-4" r="6" fill="#f0c45a" stroke="#8a5e18" /><circle cx="50" cy="-4" r="2.500" fill="#a3122a" /></g>}
    {look.facewear === "lab-goggles" && <g><path d="M-28 2Q-36 0 -42 4M28 2Q36 0 42 4" stroke="#1d2125" strokeWidth="4" fill="none" /><rect x="-38" y="0" width="5" height="5" rx="1" fill="none" stroke="#d9a94e" strokeWidth="1.2" /><rect x="33" y="0" width="5" height="5" rx="1" fill="none" stroke="#d9a94e" strokeWidth="1.2" /><path d="M-4 -1Q0 -3 4 -1" stroke={paint(look.facewearColor, "#c9874a")} strokeWidth="3" fill="none" />{[-15, 15].map(x => <g key={x}><circle cx={x} cy="2" r="15" fill="#1d2125" /><g fill="#0e1012">{[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x={x + Math.cos(i * 1.047 + 0.3) * 14 - 1.4} y={2 + Math.sin(i * 1.047 + 0.3) * 14 - 0.7} width="2.8" height="1.4" />)}</g><clipPath id={`${id}-lab${x}`}><circle cx={x} cy="2" r="11" /></clipPath><circle cx={x} cy="2" r="11" fill="#cfe9ff" fillOpacity=".18" /><path d={`M${x - 12} 4Q${x - 6} 1 ${x} 4T${x + 12} 4V14H${x - 12}Z`} fill="#3ddc84" fillOpacity=".75" clipPath={`url(#${id}-lab${x})`} /><circle cx={x - 3} cy="9" r="1" fill="#c8ffdf" /><circle cx={x + 2} cy="7" r=".7" fill="#c8ffdf" /><circle cx={x} cy="2" r="12" fill="none" stroke={paint(look.facewearColor, "#c9874a")} strokeWidth="3" /><circle cx={x} cy="2" r="10.4" fill="none" stroke="#d9a94e" strokeWidth=".9" /><g fill="#b9bec4">{[0, 1, 2, 3, 4, 5, 6, 7].map(i => <circle key={i} cx={x + Math.cos(i * 0.785) * 12} cy={2 + Math.sin(i * 0.785) * 12} r=".8" />)}</g></g>)}<path d="M15 -12v-4" stroke="#d9a94e" strokeWidth="2" /><ellipse cx="15" cy="-19" rx="8" ry="3" fill="#e8f8ff" fillOpacity=".3" stroke="#d9a94e" strokeWidth="1.6" /></g>}
    {look.accessory === "mortarboard" && <g><path d="M-42 -66L0 -80L42 -66L0 -52Z" fill={paint(look.headwearColor, "#1d1d24")} stroke="#000" strokeWidth="1" /><path d="M-30 -60V-50Q0 -44 30 -50V-60" fill={paint(look.headwearColor, "#1d1d24")} /><path d="M0 -66L36 -64V-48" stroke="#e8bf5a" strokeWidth="1.5" fill="none" /><path d="M34 -48h4l-1 8h-2Z" fill="#e8bf5a" /></g>}
    {look.accessory === "chemists-cap" && <g><path d="M-30 -48Q-32 -84 0 -86Q32 -84 30 -48Z" fill={paint(look.headwearColor, "#7a4a2a")} /><path d="M0 -86V-48M-18 -80Q-22 -64 -24 -48M18 -80Q22 -64 24 -48" stroke="#2a1a10" strokeWidth="1" fill="none" /><path d="M-31 -50H31" stroke="#d9a94e" strokeWidth="3.500" strokeLinecap="round" /><path d="M-31 -50l-9 20l-6 -4l6 -16ZM31 -50l9 20l6 -4l-6 -16Z" fill={paint(look.headwearColor, "#7a4a2a")} /><rect x="-7" y="-90" width="14" height="4" rx="1.500" fill="#d9a94e" /><path d="M-3 -112V-102A12 12 0 1 0 3 -102V-112Z" fill="#e8f6ff" fillOpacity=".25" stroke="#cfe2ff" strokeWidth="1.300" /><path d="M-10 -96A12 12 0 0 0 10 -96Z" fill="#5aff7a" opacity=".85" /><rect x="-3.500" y="-117" width="7" height="5" rx="1.500" fill="#b7864e" /><path d="M-3 -108Q-16 -106 -22 -70M3 -108Q16 -106 22 -70" stroke="#5aff7a" strokeWidth="1.500" fill="none" opacity=".8" /></g>}
    {look.neckwear === "tesla-collar" && <g><path d="M-44 30Q0 56 44 30" fill="none" stroke={paint(look.neckwearColor, "#c47a42")} strokeWidth="4" />{[-30, -12, 12, 30].map(x => <g key={x}><path d={`M${x} ${40 - Math.abs(x) * 0.25}v-8`} stroke="#c47a42" strokeWidth="3" /><circle cx={x} cy={31 - Math.abs(x) * 0.25} r="2.500" fill="#e4e8ee" /></g>)}<path d="M-12 30l4 -3 3 2 5 -2" stroke="#cfe2ff" strokeWidth="1.2" fill="none" /></g>}
    {look.neckwear === "curie-vials" && <g><path d="M-44 30Q0 54 44 30" fill="none" stroke={paint(look.neckwearColor, "#d9dde3")} strokeWidth="1.5" />{[-28, -14, 0, 14, 28].map((x, i) => <rect key={x} x={x - 2.500} y={42 - Math.abs(x) * 0.3} width="5" height="10" rx="2.500" fill={["#6ff7d0", "#7fd8ff", "#c6a8ff"][i % 3]} stroke="#eaf6ff" strokeWidth="0.8" />)}</g>}
    {look.facewear === "heist-mask" && <g><path d="M-34 -16Q-34 -31 0 -31Q34 -31 34 -16Q36 16 0 34Q-36 16 -34 -16Z" fill={paint(look.facewearColor, "#f4efe6")} stroke="#b9ad98" strokeWidth="1" /><circle cx="-21" cy="12" r="5" fill="#ff9a9a" opacity=".45" /><circle cx="21" cy="12" r="5" fill="#ff9a9a" opacity=".45" /><ellipse cx="-15" cy="1" rx="8" ry="6" fill="#0d1014" /><ellipse cx="15" cy="1" rx="8" ry="6" fill="#0d1014" /><ellipse cx="-15" cy="1" rx="3" ry="4" fill="#cfefff" /><ellipse cx="15" cy="1" rx="3" ry="4" fill="#cfefff" /><path d="M-24 -10Q-15 -17 -6 -10M6 -10Q15 -17 24 -10" stroke="#1a1410" strokeWidth="1.5" fill="none" /><path d="M-14 19Q0 28 14 19" stroke="#8a1c22" strokeWidth="2" fill="none" /><path d="M0 13C-6 10 -14 10 -18 15C-21 19 -26 16 -24 12M0 13C6 10 14 10 18 15C21 19 26 16 24 12" stroke="#1a1410" strokeWidth="2.5" fill="none" strokeLinecap="round" /></g>}
    {look.facewear === "party-glasses" && <g fill="#ffd6ec" fillOpacity=".35" stroke={paint(look.facewearColor, "#ff4fa3")} strokeWidth="2.500" strokeLinejoin="round">{[-15, 15].map(x => <path key={x} d={`M${x} -12L${x + 3.800} -4.500L${x + 12} -3.500L${x + 6} 2.500L${x + 7.500} 11L${x} 7L${x - 7.500} 11L${x - 6} 2.500L${x - 12} -3.500L${x - 3.800} -4.500Z`} />)}<path d="M-4 -1Q0 -3 4 -1" fill="none" /></g>}
    {look.facewear === "eye-of-horus" && <g fill="none" stroke="#0b0b0e" strokeWidth="2.6" strokeLinecap="round"><path d="M-27 2Q-15 -8 -4 0L-1 1H3M27 2Q15 -8 4 0" /><path d="M-27 2Q-15 9 -4 0M27 2Q15 9 4 0" /><path d="M-4 0Q4 -1 -6 0" /><path d="M-27 -10Q-15 -16 -2 -11M27 -10Q15 -16 2 -11" stroke={paint(look.facewearColor, "#e3b64a")} /><path d="M-4 1L-1 1M4 1L1 1" /><path d="M-15 8V20M-22 8Q-27 18 -21 21Q-17 22 -19 18" /><path d="M-30 1H-38M30 1H38" /></g>}
    {look.facewear === "anubis-mask" && <g><path d="M-26 -28Q-30 -60 -20 -84Q-10 -60 -8 -32ZM26 -28Q30 -60 20 -84Q10 -60 8 -32Z" fill={paint(look.facewearColor, "#121016")} /><path d="M-20 -32Q-23 -56 -18 -74Q-12 -56 -12 -34ZM20 -32Q23 -56 18 -74Q12 -56 12 -34Z" fill="#e3b64a" /><path d="M0 -32Q-30 -32 -36 -12Q-40 10 -26 22Q-14 30 0 30Q14 30 26 22Q40 10 36 -12Q30 -32 0 -32Z" fill={paint(look.facewearColor, "#121016")} /><path d="M-24 0Q-18 -10 -6 -6Q-12 6 -24 0ZM24 0Q18 -10 6 -6Q12 6 24 0Z" fill="#cfefff" stroke="#e3b64a" strokeWidth="2" /><path d="M-10 4Q-11 22 -6 24H6Q11 22 10 4Z" fill={paint(look.facewearColor, "#121016")} stroke="#000" strokeOpacity=".4" strokeWidth=".8" /><ellipse cx="0" cy="9" rx="5" ry="3" fill="#050506" /><g stroke="#e3b64a" strokeWidth="1.500" fill="none"><ellipse cx="-27" cy="-20" rx="2.500" ry="3" /><path d="M-27 -17v8M-30 -14h6M-8 -24h3M2 -25a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M10 -23h4" /><rect x="-30" y="12" width="9" height="5" /><rect x="20" y="12" width="12" height="5" /></g></g>}
    {look.accessory === "night-vision" && <g><path d="M-44 -46Q-46 -88 0 -90Q46 -88 44 -46Z" fill={paint(look.headwearColor, "#3a4034")} /><path d="M-46 -46H46" stroke="#1c1f1a" strokeWidth="5" strokeLinecap="round" /><rect x="-42" y="-66" width="6" height="16" rx="1.500" fill="#1c1f1a" /><rect x="36" y="-66" width="6" height="16" rx="1.500" fill="#1c1f1a" /><path d="M-10 -88Q20 -100 30 -60" stroke="#1c1f1a" strokeWidth="2" fill="none" /><rect x="-4" y="-96" width="8" height="5" rx="1" fill="#1c1f1a" /><circle cy="-98" r="2.500" fill="#ff5050" /><rect x="-26" y="-58" width="52" height="10" rx="3" fill={paint(look.headwearColor, "#3a4034")} stroke="#1c1f1a" strokeWidth="1" />{[-19, -7, 7, 19].map(x => <circle key={x} cx={x} cy="-53" r="4.500" fill="#3dff6a" stroke="#1c1f1a" strokeWidth="1.500" />)}</g>}
    {look.accessory === "gold-bars" && <g fill={paint(look.headwearColor, "#f0c45a")} stroke="#8a5e18" strokeWidth="1"><path d="M-30 -48L-26 -59H-4L0 -48Z" /><path d="M0 -48L4 -59H26L30 -48Z" /><path d="M-15 -59L-11 -70H11L15 -59Z" /><path d="M20 -78l2 -4 2 4 -4 2 4 2 -2 4 -2 -4 -4 -2Z" fill="#fff6c8" stroke="none" /></g>}
    {look.accessory === "party-hat" && <g><path d="M-18 -52L4 -100L20 -54Z" fill={paint(look.headwearColor, "#ff4f6d")} /><path d="M-10 -66L12 -74M-14 -58L16 -66M-4 -82L8 -86" stroke="#fff" strokeWidth="3" /><circle cx="4" cy="-102" r="6" fill="#ffe066" /><path d="M-20 -52Q0 -46 22 -54" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" /></g>}
    {look.accessory === "nemes" && <g><path d="M-30 -52Q-32 -84 0 -86Q32 -84 30 -52L37 -2L25 0L22 -36Q0 -44 -22 -36L-25 0L-37 -2Z" fill={paint(look.headwearColor, "#e3b64a")} stroke="#7a5214" strokeWidth="1" />{[-74, -64, -54, -44, -34, -24, -14, -6].map(y => <g key={y}><path d={`M${-30 - Math.max(0, y + 52) * 0.2} ${y}h7`} stroke="#1f3f8f" strokeWidth="4" /><path d={`M${23 + Math.max(0, y + 52) * 0.2} ${y}h7`} stroke="#1f3f8f" strokeWidth="4" /></g>)}<path d="M-26 -50Q0 -58 26 -50" stroke="#1f3f8f" strokeWidth="4" fill="none" /><path d="M0 -50v-10q4 -4 0 -8" stroke="#e3b64a" strokeWidth="3" fill="none" /><circle cx="0" cy="-69" r="2.500" fill="#e3b64a" /></g>}
    {look.accessory === "scarab-crown" && <g><path d="M-44 -46Q0 -54 44 -46V-58Q0 -66 -44 -58Z" fill={paint(look.headwearColor, "#e8bb4c")} stroke="#7a5214" strokeWidth="1" />{[-36, -26, -16, 16, 26, 36].map((x, i) => <circle key={x} cx={x} cy={-52 - Math.abs(x) * 0.02} r={i % 2 ? 2.500 : 3.500} fill={["#c0452a", "#1f3f8f", "#2fb3a6"][i % 3]} stroke="#e8bb4c" strokeWidth="1" />)}<path d="M-11 -56V-74Q0 -84 11 -74V-56Z" fill={paint(look.headwearColor, "#e8bb4c")} stroke="#7a5214" strokeWidth="1" /><ellipse cx="0" cy="-67" rx="5" ry="6" fill="#c99a2e" stroke="#7a5214" strokeWidth="1" /><circle cx="0" cy="-78" r="4" fill="#ff6a2a" /><path d="M-14 -56v-6M14 -56v-6" stroke="#e8bb4c" strokeWidth="2.500" strokeLinecap="round" /></g>}
    {look.neckwear === "jumpsuit-hood" && <g><path d="M-44 26Q0 52 44 26L46 35Q0 62 -46 35Z" fill={paint(look.neckwearColor, "#c8202a")} stroke="#000" strokeWidth="0.6" /><path d="M0 48V66" stroke="#d7dce2" strokeWidth="1.5" strokeDasharray="1.500 1" /><rect x="-2.500" y="50" width="5" height="7" rx="1.500" fill="#d7dce2" /></g>}
    {look.neckwear === "cash-bandolier" && <g><path d="M-46 14L38 66" stroke={paint(look.neckwearColor, "#8a5530")} strokeWidth="7" fill="none" />{[-28, -12, 4, 20].map(x => <g key={x} transform={`translate(${x} ${25 + (x + 46) * 0.62}) rotate(32)`}><rect x="-3.500" y="-8" width="7" height="12" rx="1" fill="#8fcf93" stroke="#2f6b3c" strokeWidth="0.8" /><rect x="-3.500" y="-3" width="7" height="2.500" fill="#f2e6c8" /></g>)}<rect x="-6" y="40" width="10" height="8" rx="1.500" fill="none" stroke="#e8bf5a" strokeWidth="1.5" transform="rotate(32 -1 44)" /></g>}
    {look.neckwear === "balloon-garland" && <g><path d="M-44 28Q0 54 44 28" fill="none" stroke={paint(look.neckwearColor, "#f2c45a")} strokeWidth="2" />{[-36, -22, -8, 8, 22, 36].map((x, i) => <ellipse key={x} cx={x} cy={33 + (44 - Math.abs(x)) * 0.32} rx="6" ry="7.500" fill={["#ff4f6d", "#ffc23a", "#3ab8ff", "#5ad46a", "#c46aff", "#ff8a3a"][i]} />)}</g>}
    {look.neckwear === "crook-flail" && <g transform="translate(0 6)"><path d="M-14 66L12 38M14 66L-12 38" stroke="#1f3f8f" strokeWidth="3" strokeDasharray="4 3" /><path d="M12 38q5 -6 0 -9q-4 -1 -4 3" stroke={paint(look.neckwearColor, "#e3b64a")} strokeWidth="2.500" fill="none" /><path d="M-12 38l-6 -4M-12 38l-7 0M-12 38l-5 4" stroke={paint(look.neckwearColor, "#e3b64a")} strokeWidth="2" /><circle cx="0" cy="52" r="2.500" fill={paint(look.neckwearColor, "#e3b64a")} /></g>}
    {look.facewear === "glasses" && <g fill="none" stroke={paint(look.facewearColor, "#d7e1e5")} strokeWidth="2"><circle cx="-15" cy="2" r="11" /><circle cx="15" cy="2" r="11" /><path d="M-4 1Q0 -2 4 1" /></g>}
    {look.facewear === "sunglasses" && <g stroke={paint(look.facewearColor, "#161b20")} strokeWidth="3" strokeLinejoin="round">
      <path d="M-29 -7H-4L-7 10H-25ZM4 -7H29L25 10H7Z" fill="#10241f" /><path d="M-4 -4H4M-29 -5L-34 -7M29 -5L34 -7" fill="none" />
      <path d="M-27 -4H-25M25 -4H27" stroke="#edf8f5" strokeWidth="1.5" />
    </g>}
    {look.accessory !== "none" && look.accessory !== "crown" && look.accessory !== "fedora" && look.accessory !== "gearwright-hat" && look.accessory !== "scribe-cap" && look.accessory !== "deerstalker" && look.accessory !== "dragon-helm" && look.accessory !== "planetary-halo" && look.accessory !== "galactic-crown" && look.accessory !== "jamshid-crown" && look.accessory !== "boar-helm" && look.accessory !== "laurel-wreath" && look.accessory !== "centurion-helm" && look.accessory !== "mortarboard" && look.accessory !== "chemists-cap" && look.accessory !== "night-vision" && look.accessory !== "gold-bars" && look.accessory !== "nemes" && look.accessory !== "scarab-crown" && look.accessory !== "party-hat" && !(EVERYDAY_HEADWEAR as readonly string[]).includes(look.accessory) && <g fill={paint(look.headwearColor, look.accessory === "halo" ? "#ffd078" : "#466b85")} stroke={paint(look.headwearColor, look.accessory === "halo" ? "#ffd078" : "#466b85")} strokeWidth="4">
      {look.accessory === "halo" ? <ellipse cy="-74" rx="30" ry="7" fill="none" /> : look.accessory === "headphones" ? <path d="M-63 4V-12A63 63 0 0 1 63 -12V4" fill="none" strokeWidth="9" /> : <path d="M-42 -45Q-44 -81 0 -81Q44 -81 42 -45Z" />}
    </g>}
  </svg>;
}
