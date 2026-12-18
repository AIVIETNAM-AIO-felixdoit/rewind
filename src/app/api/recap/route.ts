import { localRecap, type Recap } from "@/lib/recap";

const SYSTEM = `You help students who lost focus during a live lecture: people with ADHD, auditory processing differences, hearing loss, or who are listening in a second language.
You receive the part of the lecture they missed (MISSED) and a little of what came before (BEFORE).
Reply with JSON only, no markdown, in this exact shape:
{"missed":["...","..."],"now":"...","terms":[{"term":"...","meaning":"..."}]}
Rules:
- "missed": 2 or 3 short bullets, max 18 words each, plain words, the most important ideas only.
- "now": one sentence, max 16 words, saying what the speaker is talking about right now, so the student can rejoin.
- "terms": up to 3 hard or technical words from MISSED with a plain meaning of max 12 words. Empty array if none.
- Write in the same language as MISSED.
- Never invent facts that are not in the transcript. If MISSED is too short or unclear, say so kindly in "now".`;

function parseJson(text: string): Recap | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const data = JSON.parse(text.slice(start, end + 1));
    if (!Array.isArray(data.missed) || typeof data.now !== "string") return null;
    return {
      missed: data.missed.map(String).slice(0, 3),
      now: data.now,
      terms: Array.isArray(data.terms)
        ? data.terms
            .filter((t: { term?: unknown; meaning?: unknown }) => t && t.term && t.meaning)
            .map((t: { term: unknown; meaning: unknown }) => ({ term: String(t.term), meaning: String(t.meaning) }))
            .slice(0, 3)
        : [],
      source: "ai",
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  let body: { missed?: string; before?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const missed = (body.missed ?? "").slice(-6000).trim();
  const before = (body.before ?? "").slice(-1200).trim();
  if (!missed) {
    return Response.json({ error: "Nothing to recap yet" }, { status: 400 });
  }

  const key = process.env.MUSE_API_KEY;
  if (!key) return Response.json(localRecap(missed));

  const baseUrl = process.env.MUSE_BASE_URL ?? "https://api.meta.ai/v1";
  const model = process.env.MUSE_MODEL ?? "muse-spark-1.1";

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        reasoning_effort: "low",
        max_tokens: 1500,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `BEFORE:\n${before || "(start of lecture)"}\n\nMISSED:\n${missed}` },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      console.error("Muse API error", res.status, (await res.text()).slice(0, 300));
      return Response.json(localRecap(missed));
    }
    const data = await res.json();
    const content: string = data?.choices?.[0]?.message?.content ?? "";
    const recap = parseJson(typeof content === "string" ? content : JSON.stringify(content));
    return Response.json(recap ?? localRecap(missed));
  } catch (err) {
    console.error("Muse API failed", err);
    return Response.json(localRecap(missed));
  }
}
