export type Recap = {
  missed: string[];
  now: string;
  terms: { term: string; meaning: string }[];
  source: "ai" | "offline";
};

export type Segment = {
  id: number;
  t: number; // ms since session start
  text: string;
};

export type RecapEntry = Recap & {
  id: number;
  at: number; // ms since session start
  fromId: number;
  toId: number;
  window: string;
};

const STOP = new Set(
  "the a an and or but so of to in on at for with from by is are was were be been this that these those it its as we you they he she i our your their there here what which who when where how not can will just very into than then also about".split(
    " ",
  ),
);

/** Simple recap that works with no network or no API key. */
export function localRecap(missed: string): Recap {
  const sentences = missed
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.split(" ").length > 3);
  const pick = sentences.length <= 3 ? sentences : [sentences[0], sentences[Math.floor(sentences.length / 2)], sentences[sentences.length - 1]];
  const shorten = (s: string) => {
    const w = s.split(" ");
    return w.length > 18 ? w.slice(0, 18).join(" ") + "…" : s;
  };
  const counts = new Map<string, number>();
  for (const w of missed.toLowerCase().match(/[a-zà-ỹ'-]{7,}/g) ?? []) {
    if (!STOP.has(w)) counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const terms = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([term]) => ({ term, meaning: "Key word repeated in this part." }));
  const last = sentences[sentences.length - 1] ?? missed.slice(-120);
  return {
    missed: pick.length ? pick.map(shorten) : [shorten(missed)],
    now: shorten(last),
    terms,
    source: "offline",
  };
}

/** A short sample lecture so anyone can try Rewind without a microphone. */
export const SAMPLE_LECTURE = [
  "Good morning everyone, today we are going to talk about how plants make their own food.",
  "This process is called photosynthesis, and it happens mostly in the leaves.",
  "Inside the leaf cells there are tiny green structures called chloroplasts.",
  "Chloroplasts contain a pigment named chlorophyll, which is what makes leaves look green.",
  "Chlorophyll absorbs light, mainly red and blue light, and reflects green light back to our eyes.",
  "So the first ingredient for photosynthesis is light energy from the sun.",
  "The second ingredient is water, which the plant pulls up from the soil through its roots.",
  "The third ingredient is carbon dioxide, a gas that enters the leaf through small pores called stomata.",
  "Stomata can open and close, so on very hot days the plant closes them to save water.",
  "Now, photosynthesis happens in two stages.",
  "The first stage is the light-dependent reactions, which take place in the thylakoid membranes.",
  "Here, light energy splits water molecules, and this releases oxygen as a by-product.",
  "That oxygen is the same oxygen that we breathe, so every breath you take depends on this step.",
  "The energy captured in this stage is stored in two carrier molecules, ATP and NADPH.",
  "The second stage is called the Calvin cycle, and it takes place in the stroma.",
  "In the Calvin cycle, the plant uses ATP and NADPH to turn carbon dioxide into glucose.",
  "Glucose is a sugar, and the plant uses it for energy and to build new cells.",
  "A useful way to remember all of this is the equation: carbon dioxide plus water, with light, gives glucose plus oxygen.",
  "Now let's think about why this matters outside the classroom.",
  "Farmers use greenhouses with extra light and carbon dioxide to make crops grow faster.",
  "And scientists are studying artificial photosynthesis to create clean fuel from sunlight.",
  "For next week, please read chapter four and write one paragraph about the Calvin cycle.",
  "The quiz will focus on the two stages, so make sure you can explain the difference between them.",
];
