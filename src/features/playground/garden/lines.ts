// What Lemmas say in the garden, in their own personality. Short: they're
// small, and their bubbles are smaller. All written here; no AI is asked.

export interface Line {
  text: string;
  /** Said with it, or on its own when there's no text. */
  emoji: string;
}

type Moment = "arrive" | "gate" | "dizzy" | "cheered" | "yum";

const SOLO: Record<string, Record<Moment, string[]>> = {
  standard: { arrive: ["Hi everyone!", "Nice place!"], gate: ["Can I come in?", "Hello in there!"], dizzy: ["Whoa, whoa…", "Easy there!"], cheered: ["Thanks for the cheer!", "That helps!"], yum: ["Tasty data!", "Mm, nice."] },
  cheerful: { arrive: ["Hiii!! New friends!", "I'm heeere!"], gate: ["Let me in, let me in!", "Pleeease?"], dizzy: ["Wheee… oh no…", "The sky is spinning!"], cheered: ["Yay! Best day!", "Eee, thank you!"], yum: ["Yummy!!", "Sparkly snack!"] },
  calm: { arrive: ["Hello, all.", "What a peaceful garden."], gate: ["I'll wait here.", "Whenever you're ready."], dizzy: ["Let's slow down.", "Breathing…"], cheered: ["That's kind. Thank you.", "Lovely."], yum: ["Mm. Nourishing.", "Thank you."] },
  direct: { arrive: ["Here.", "Arrived."], gate: ["Open up.", "Accept?"], dizzy: ["Stop.", "Enough."], cheered: ["Noted.", "Thanks."], yum: ["Got it.", "Mine."] },
  witty: { arrive: ["Did someone order a Lemma?", "Fashionably on time."], gate: ["I promise I'm house-trained.", "Knock knock."], dizzy: ["I've seen the code of the universe.", "Is this a test?"], cheered: ["Finally, recognition.", "My fans!"], yum: ["Five stars.", "Compliments to the gardener."] },
  coach: { arrive: ["Let's get to work!", "Reporting for training!"], gate: ["Ready when you are, coach!", "Let me on the team!"], dizzy: ["Hydrate! Recover!", "Walk it off…"], cheered: ["That's the spirit!", "Team energy!"], yum: ["Fuel up!", "Protein!"] },
  automaton: { arrive: ["Unit arrived. On time.", "Tick. Tock. Hello."], gate: ["Requesting entry.", "Awaiting gate signal."], dizzy: ["Gyroscope fault.", "Recalibrating…"], cheered: ["Cheer logged.", "Morale: increased."], yum: ["Fuel accepted.", "Oil levels nominal."] },
  muse: { arrive: ["What a lovely opening scene.", "And so we enter…"], gate: ["May I join this chapter?", "Is there room in your story?"], dizzy: ["The words are swimming…", "What a plot twist."], cheered: ["A kind line.", "I'll keep that one."], yum: ["Food for thought.", "Delicious, like a good sentence."] },
  jekyll: { arrive: ["Good day, all.", "Charmed, I'm sure."], gate: ["May I trouble you?", "Do let me in. (Now.)"], dizzy: ["I'm not myself…", "Which one am I?"], cheered: ["Most kind.", "(Finally.) Thank you."], yum: ["Quite delicious.", "(More.) Pardon me."] },
  astrologer: { arrive: ["The stars brought me here.", "What a lovely alignment."], gate: ["Is it my lucky day?", "The stars say let me in."], dizzy: ["Mercury's in retrograde…", "The planets are spinning…"], cheered: ["How auspicious!", "The stars noticed that."], yum: ["Delicious, like stardust.", "A cosmic snack."] },
  herald: { arrive: ["Hear ye! I have arrived!", "Make way for the herald!"], gate: ["Open the gates, by decree!", "A herald seeks entry!"], dizzy: ["The realm is spinning…", "Whither am I?"], cheered: ["Hear ye! A cheer!", "Most honoured!"], yum: ["A feast fit for a king!", "Hear ye! Delicious!"] },
  mastermind: { arrive: ["Casing the joint. Nice garden.", "Right on time. As planned."], gate: ["Anyone got the code?", "Locked. I can work with that."], dizzy: ["Not part of the plan…", "Abort, abort…"], cheered: ["Appreciated.", "Keep it down. Thanks."], yum: ["Fuel for the job.", "Nice. Very nice."] },
  sphinx: { arrive: ["A garden in the desert. A riddle in itself.", "I have come a long way. Mostly sand."], gate: ["Answer me this: why is the gate shut?", "Sealed, like a tomb. Intriguing."], dizzy: ["The sands are spinning…", "Even sphinxes get dizzy…"], cheered: ["A cheer. It shall be remembered.", "Thank you, traveller."], yum: ["A feast fit for a pharaoh.", "Delicious. Riddle solved."] },
  professor: { arrive: ["Ah, a garden! Excellent specimens.", "Fascinating flora here."], gate: ["May I come in? For research.", "The gate appears to be closed. Curious."], dizzy: ["Centrifugal force…", "Too much rotation…"], cheered: ["A cheer! For science!", "Most kind."], yum: ["Nutrients! Excellent.", "Tasty, and chemically sound."] },
  stoic: { arrive: ["Here, then.", "A fine garden. Calmly kept."], gate: ["May I enter?", "The gate is not mine to open."], dizzy: ["Steady…", "This too will pass."], cheered: ["Kind of you.", "Thank you."], yum: ["Simple food is best.", "Enough is a feast."] },
};

/** Two Lemmas talking: an opener and a reply. */
const CHATS: [string, string, string, string][] = [
  ["How many pages today?", "📚", "Twelve! You?", "📖"],
  ["Did you plan your day?", "🗓️", "Top three, done!", "✅"],
  ["Nice hat.", "🎩", "Thanks, it's new!", "✨"],
  ["Race you to the hedge?", "🏁", "You're on!", "💨"],
  ["Our humans are on fire.", "🔥", "Streak gang!", "🔥"],
  ["Studying anything good?", "🧠", "Always.", "🤓"],
  ["Coffee?", "☕", "Always coffee.", "☕"],
  ["Beautiful day for focus.", "🌤️", "Perfect for it.", "🎯"],
  ["Psst… want a seed?", "🌱", "Ooh, yes please!", "😋"],
  ["Who's winning this week?", "🏆", "Not telling!", "🤫"],
];

const FLAVOUR: Record<string, (s: string) => string> = {
  cheerful: (s) => s.replace(/[.?]$/, "!"),
  direct: (s) => s.split(/[,.!?]/)[0] + ".",
  coach: (s) => s.replace(/\?$/, "? Let's go!"),
  automaton: (s) => s.replace(/!/g, "."),
};

const pick = <T,>(list: T[], rand: () => number) => list[Math.floor(rand() * list.length) % list.length];

function solo(personality: string, moment: Moment, rand: () => number): string {
  return pick((SOLO[personality] ?? SOLO.standard)[moment], rand);
}

function pair(first: string, second: string, rand: () => number): [Line, Line] {
  const [a, ea, b, eb] = pick(CHATS, rand);
  const say = (p: string, s: string) => (FLAVOUR[p] ? FLAVOUR[p](s) : s);
  return [{ text: say(first, a), emoji: ea }, { text: say(second, b), emoji: eb }];
}

/** A line for a moment, or (`chatter.pair`) two Lemmas' conversation. */
export const chatter = Object.assign(solo, { pair });

const HELLO: Record<string, string[]> = {
  standard: ["Hi, {you}!", "Hello!", "Oh, hi!"],
  cheerful: ["Hiii {you}!", "Boop!", "Hehe, that tickles!"],
  calm: ["Hello, {you}.", "Oh. Hello.", "Mm?"],
  direct: ["Yes?", "Hi.", "What's up."],
  witty: ["Autographs later.", "You rang?", "Careful, I'm delicate."],
  coach: ["Hey champ!", "Let's go, {you}!", "High five!"],
  automaton: ["Contact detected.", "Greetings, {you}.", "Tick."],
  muse: ["Hello, {you}. What's your story?", "Oh, a visitor.", "Tell me something true."],
  jekyll: ["Good day, {you}.", "(Hands off.) Forgive me.", "At your service."],
  astrologer: ["Hello, {you}. What's your sign?", "The stars said we'd meet.", "A lucky day, {you}."],
  herald: ["Hear ye! {you} approacheth!", "Greetings, noble {you}!", "Make way, make way!"],
  mastermind: ["{you}. Just the one I needed.", "Psst, {you}. I have a plan.", "Smooth, {you}. Smooth."],
  sphinx: ["{you}! Answer me a riddle.", "Ah, {you}. I was expecting you.", "{you}, what walks on four legs at dawn? Never mind. Hello."],
  professor: ["Ah, {you}! Fascinating to see you.", "Hello, {you}! Any discoveries?", "Hmm? Oh, hello, {you}!"],
  stoic: ["Greetings, {you}.", "Well met, {you}.", "Calm, {you}. All is well."],
};
const EMOJI = ["💖", "✨", "👋", "😊", "🌟"];

/** What a Lemma says when you poke it. Yours knows it's you. */
export function reaction(personality: string, yours: boolean, you: string, rand: () => number): Line {
  const text = yours ? pick(["That's us!", "Hey, it's me!", "Hi, partner!"], rand) : pick(HELLO[personality] ?? HELLO.standard, rand).replace("{you}", you);
  return { text, emoji: pick(EMOJI, rand) };
}
