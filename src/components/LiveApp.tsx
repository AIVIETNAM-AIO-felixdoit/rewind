"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SAMPLE_LECTURE, type Recap, type RecapEntry, type Segment } from "@/lib/recap";

/* ---------- Web Speech API types (not in the TS DOM lib) ---------- */
type SpeechResult = { isFinal: boolean; 0: { transcript: string } };
type SpeechEvent = { resultIndex: number; results: ArrayLike<SpeechResult> };
type SpeechRec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechRecCtor = new () => SpeechRec;

function getSpeechCtor(): SpeechRecCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecCtor; webkitSpeechRecognition?: SpeechRecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/* ---------- settings ---------- */
type Settings = {
  theme: "calm" | "paper" | "contrast";
  font: "atkinson" | "lexend" | "system";
  size: number; // rem
  leading: number;
  focus: boolean; // show only the latest lines, large
  motion: "auto" | "reduce";
  windowSec: number; // 0 = since last rewind
  lang: string;
};

const DEFAULTS: Settings = {
  theme: "calm",
  font: "atkinson",
  size: 1.375,
  leading: 1.7,
  focus: false,
  motion: "auto",
  windowSec: 60,
  lang: "en-US",
};

const LANGS: [string, string][] = [
  ["en-US", "English (US)"],
  ["en-GB", "English (UK)"],
  ["vi-VN", "Tiếng Việt"],
  ["es-ES", "Español"],
  ["fr-FR", "Français"],
  ["de-DE", "Deutsch"],
  ["hi-IN", "हिन्दी"],
  ["ja-JP", "日本語"],
];

const WINDOWS: [number, string][] = [
  [30, "Last 30 s"],
  [60, "Last 1 min"],
  [120, "Last 2 min"],
  [0, "Since last rewind"],
];

function fmt(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

type Mode = "idle" | "mic" | "demo";

export default function LiveApp() {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [interim, setInterim] = useState("");
  const [mode, setMode] = useState<Mode>("idle");
  const [recaps, setRecaps] = useState<RecapEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [demoSpeed, setDemoSpeed] = useState(1);
  const [supported, setSupported] = useState(true);
  const [stars, setStars] = useState<Set<number>>(new Set());
  const [announce, setAnnounce] = useState("");

  // lecture clock: in the sample lecture at 2x/4x it runs faster, so timestamps match the lecture
  const clock = useRef({ base: 0, since: 0, speed: 1, running: false });
  const elapsed = () => {
    const c = clock.current;
    return c.base + (c.running ? (Date.now() - c.since) * c.speed : 0);
  };
  const startClock = (speed: number) => {
    const c = clock.current;
    c.base = elapsed();
    c.since = Date.now();
    c.speed = speed;
    c.running = true;
  };
  const pauseClock = () => {
    const c = clock.current;
    c.base = elapsed();
    c.running = false;
  };
  const recRef = useRef<SpeechRec | null>(null);
  const modeRef = useRef<Mode>("idle");
  const idRef = useRef(1);
  const demoTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const autoScroll = useRef(true);
  const segmentsRef = useRef<Segment[]>([]);
  const interimRef = useRef("");
  const recapsRef = useRef<RecapEntry[]>([]);
  const loadingRef = useRef(false);

  segmentsRef.current = segments;
  interimRef.current = interim;
  recapsRef.current = recaps;
  loadingRef.current = loading;

  /* load saved settings + session (stays on this device only) */
  useEffect(() => {
    setSupported(!!getSpeechCtor());
    try {
      const s = localStorage.getItem("rewind:settings");
      if (s) setSettings({ ...DEFAULTS, ...JSON.parse(s) });
    } catch {}
  }, []);
  useEffect(() => {
    localStorage.setItem("rewind:settings", JSON.stringify(settings));
  }, [settings]);

  /* clock */
  useEffect(() => {
    if (mode === "idle") return;
    const t = setInterval(() => setNow(elapsed()), 500);
    return () => clearInterval(t);
  }, [mode]);

  /* keep the newest caption in view unless the user scrolled up */
  useEffect(() => {
    const el = transcriptRef.current;
    if (el && autoScroll.current) el.scrollTop = el.scrollHeight;
  }, [segments, interim]);

  const addSegment = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const seg: Segment = { id: idRef.current++, t: elapsed(), text: clean };
    setSegments((prev) => [...prev, seg]);
  }, []);

  const ensureStarted = () => {
    if (segmentsRef.current.length === 0) clock.current.base = 0;
  };

  /* ---------- microphone ---------- */
  const startMic = () => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setSupported(false);
      return;
    }
    stopAll();
    ensureStarted();
    const rec = new Ctor();
    rec.lang = settings.lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) addSegment(r[0].transcript);
        else live += r[0].transcript;
      }
      setInterim(live);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setError("Microphone permission was blocked. Allow it in the address bar, or try the sample lecture.");
        modeRef.current = "idle";
        setMode("idle");
      }
    };
    rec.onend = () => {
      // Chrome stops after silence: restart while the user still wants captions.
      if (modeRef.current === "mic") {
        try {
          rec.start();
        } catch {}
      }
    };
    recRef.current = rec;
    startClock(1);
    modeRef.current = "mic";
    setMode("mic");
    setError("");
    try {
      rec.start();
    } catch {}
    setAnnounce("Listening. Live captions are on.");
  };

  /* ---------- sample lecture (works anywhere, no mic needed) ---------- */
  const startDemoLecture = useCallback(
    (speed = demoSpeed) => {
      stopAll();
      ensureStarted();
      modeRef.current = "demo";
      startClock(speed);
      setMode("demo");
      setError("");
      const done = new Set(segmentsRef.current.map((s) => s.text));
      let line = SAMPLE_LECTURE.findIndex((l) => !done.has(l));
      if (line < 0) line = 0;
      let word = 0;
      const tick = Math.round(380 / speed);
      demoTimer.current = setInterval(() => {
        const words = SAMPLE_LECTURE[line].split(" ");
        word++;
        if (word >= words.length) {
          addSegment(SAMPLE_LECTURE[line]);
          interimRef.current = "";
          setInterim("");
          line++;
          word = 0;
          if (line >= SAMPLE_LECTURE.length) {
            stopAll();
            setAnnounce("Sample lecture finished.");
          }
        } else {
          setInterim(words.slice(0, word).join(" "));
        }
      }, tick);
      setAnnounce("Sample lecture is playing. Live captions are on.");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [demoSpeed, addSegment],
  );

  function stopAll() {
    modeRef.current = "idle";
    pauseClock();
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {}
      recRef.current = null;
    }
    if (demoTimer.current) {
      clearInterval(demoTimer.current);
      demoTimer.current = null;
    }
    if (interimRef.current) {
      addSegment(interimRef.current);
      setInterim("");
    }
    setMode("idle");
  }

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("demo") === "1") {
      const sp = Number(q.get("speed")) || 1;
      setDemoSpeed(sp);
      startDemoLecture(sp);
    }
    return () => {
      modeRef.current = "idle";
      if (demoTimer.current) clearInterval(demoTimer.current);
      try {
        recRef.current?.stop();
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- the Rewind button ---------- */
  const rewind = useCallback(async () => {
    if (loadingRef.current) return;
    const segs = segmentsRef.current;
    const live = interimRef.current.trim();
    const nowMs = elapsed();
    const last = recapsRef.current[recapsRef.current.length - 1];
    let windowSegs: Segment[];
    if (settings.windowSec === 0 && last) windowSegs = segs.filter((s) => s.id > last.toId);
    else {
      const sec = settings.windowSec || 60;
      windowSegs = segs.filter((s) => s.t >= nowMs - sec * 1000);
    }
    if (windowSegs.length === 0 && segs.length) windowSegs = segs.slice(-3);
    const missedText = [...windowSegs.map((s) => s.text), live].filter(Boolean).join(" ");
    if (!missedText) {
      setError("Nothing to catch up on yet. Start listening or play the sample lecture first.");
      return;
    }
    const firstId = windowSegs[0]?.id ?? idRef.current;
    const before = segs
      .filter((s) => s.id < firstId)
      .slice(-4)
      .map((s) => s.text)
      .join(" ");

    setLoading(true);
    setError("");
    setAnnounce("Catching you up…");
    try {
      const res = await fetch("/api/recap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ missed: missedText, before }),
      });
      const data: Recap & { error?: string } = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "Recap failed");
      const entry: RecapEntry = {
        ...data,
        id: Date.now(),
        at: nowMs,
        fromId: firstId,
        toId: windowSegs[windowSegs.length - 1]?.id ?? firstId,
        window: windowSegs.length ? `${fmt(windowSegs[0].t)}–${fmt(nowMs)}` : fmt(nowMs),
      };
      setRecaps((prev) => [...prev, entry]);
      setAnnounce(`You missed: ${data.missed.join(". ")}. Right now: ${data.now}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Recap failed");
    } finally {
      setLoading(false);
    }
  }, [settings.windowSec]);

  /* ---------- keyboard shortcuts ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === "Space" && tag !== "BUTTON") {
        e.preventDefault();
        rewind();
      } else if (e.key === "r" || e.key === "R") {
        rewind();
      } else if (e.key === "m" || e.key === "M") {
        const lastSeg = segmentsRef.current[segmentsRef.current.length - 1];
        if (lastSeg) toggleStar(lastSeg.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rewind]);

  const toggleStar = (id: number) =>
    setStars((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      setAnnounce(next.has(id) ? "Marked as important." : "Mark removed.");
      return next;
    });

  const speak = (r: RecapEntry) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(`You missed: ${r.missed.join(". ")}. Right now: ${r.now}`);
    u.lang = settings.lang;
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  };

  const jumpTo = (id: number) => {
    autoScroll.current = false;
    document.getElementById(`seg-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const exportNotes = () => {
    const lines: string[] = [`# Rewind notes`, ``, `_${new Date().toLocaleString()}_`, ``];
    if (recaps.length) {
      lines.push(`## Catch-ups`, ``);
      for (const r of recaps) {
        lines.push(`### ${r.window}`);
        r.missed.forEach((m) => lines.push(`- ${m}`));
        lines.push(`- **Then:** ${r.now}`);
        r.terms.forEach((t) => lines.push(`- _${t.term}_: ${t.meaning}`));
        lines.push(``);
      }
    }
    lines.push(`## Transcript`, ``);
    for (const s of segments) lines.push(`${stars.has(s.id) ? "⭐ " : ""}[${fmt(s.t)}] ${s.text}`);
    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `rewind-notes-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const clearSession = () => {
    stopAll();
    setSegments([]);
    setRecaps([]);
    setStars(new Set());
    setInterim("");
    clock.current = { base: 0, since: 0, speed: 1, running: false };
    setNow(0);
    setAnnounce("Session cleared from this device.");
  };

  /* which segment ids are inside a rewind window */
  const rewound = useMemo(() => {
    const m = new Map<number, number>();
    recaps.forEach((r, i) => {
      for (let id = r.fromId; id <= r.toId; id++) m.set(id, i + 1);
    });
    return m;
  }, [recaps]);

  const visible = settings.focus ? segments.slice(-3) : segments;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setSettings((s) => ({ ...s, [k]: v }));
  const latest = recaps[recaps.length - 1];

  return (
    <div
      data-theme={settings.theme === "calm" ? undefined : settings.theme}
      data-font={settings.font === "atkinson" ? undefined : settings.font}
      data-motion={settings.motion === "reduce" ? "reduce" : undefined}
      className="min-h-screen bg-bg text-ink flex flex-col"
      style={{ ["--caption-size" as string]: `${settings.size}rem`, ["--caption-leading" as string]: settings.leading }}
    >
      <a href="#rewind-button" className="skip-link">
        Skip to the Rewind button
      </a>
      <div aria-live="polite" className="sr-only">
        {announce}
      </div>

      {/* top bar */}
      <header className="border-b border-line bg-panel">
        <div className="mx-auto max-w-7xl px-4 py-3 flex flex-wrap items-center gap-3">
          <Link href="/" className="font-display text-2xl font-semibold tracking-tight mr-2" aria-label="Rewind home">
            <span className="text-accent">↺</span> Rewind
          </Link>
          <StatusPill mode={mode} elapsed={now} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {mode === "mic" ? (
              <Btn onClick={stopAll} variant="ghost">
                ■ Stop listening
              </Btn>
            ) : (
              <Btn onClick={startMic} variant="ghost" disabled={!supported} title={supported ? undefined : "Live captions need Chrome or Edge"}>
                🎙 Listen with mic
              </Btn>
            )}
            {mode === "demo" ? (
              <Btn onClick={stopAll} variant="ghost">
                ■ Pause sample
              </Btn>
            ) : (
              <Btn onClick={() => startDemoLecture()} variant="ghost">
                ▶ Sample lecture
              </Btn>
            )}
            <Btn onClick={() => setShowSettings((v) => !v)} variant="ghost" aria-expanded={showSettings} aria-controls="comfort">
              ⚙ Comfort
            </Btn>
          </div>
        </div>
        {showSettings && <ComfortPanel settings={settings} set={set} demoSpeed={demoSpeed} setDemoSpeed={setDemoSpeed} />}
      </header>

      {!supported && (
        <p className="mx-auto max-w-7xl w-full px-4 pt-3 text-muted">
          Live microphone captions need Chrome or Edge. You can still try everything with the <strong>sample lecture</strong>.
        </p>
      )}
      {error && (
        <p role="alert" className="mx-auto max-w-7xl w-full px-4 pt-3 text-accent font-bold">
          {error}
        </p>
      )}

      <main id="main" className="mx-auto max-w-7xl w-full flex-1 px-4 py-4 grid gap-4 lg:grid-cols-[1fr_400px] pb-32 lg:pb-4">
        {/* transcript */}
        <section aria-labelledby="captions-h" className="rounded-2xl border border-line bg-panel flex flex-col h-[62vh] lg:h-[calc(100vh-110px)]">
          <div className="flex items-center justify-between px-5 py-3 border-b border-line">
            <h2 id="captions-h" className="font-bold text-muted uppercase tracking-wider text-sm">
              Live captions {settings.focus && "· focus view"}
            </h2>
            <div className="flex gap-2">
              <Btn small variant="ghost" onClick={exportNotes} disabled={!segments.length}>
                ⤓ Export notes
              </Btn>
              <Btn small variant="ghost" onClick={clearSession} disabled={!segments.length}>
                Clear
              </Btn>
            </div>
          </div>
          <div
            ref={transcriptRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              autoScroll.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
            }}
            className="flex-1 overflow-y-auto px-5 py-4"
            tabIndex={0}
            aria-label="Transcript"
          >
            {segments.length === 0 && !interim ? (
              <EmptyState onDemo={() => startDemoLecture()} onMic={startMic} supported={supported} />
            ) : (
              <ol className="space-y-1">
                {visible.map((s) => {
                  const r = rewound.get(s.id);
                  const starred = stars.has(s.id);
                  return (
                    <li
                      key={s.id}
                      id={`seg-${s.id}`}
                      className={`group grid grid-cols-[3.5rem_1fr_auto] gap-3 rounded-lg px-2 py-1 ${r ? "border-l-4 border-accent" : "border-l-4 border-transparent"}`}
                      style={r ? { background: "var(--mark)" } : undefined}
                    >
                      <span className="text-muted text-sm tabular-nums pt-2">{fmt(s.t)}</span>
                      <p className={`caption ${settings.focus ? "text-[1.4em]" : ""}`}>{s.text}</p>
                      <button
                        onClick={() => toggleStar(s.id)}
                        aria-pressed={starred}
                        aria-label={starred ? "Remove important mark" : "Mark as important"}
                        className={`self-start mt-1 rounded px-1 text-lg ${starred ? "text-accent" : "text-muted opacity-40 group-hover:opacity-100 focus:opacity-100"}`}
                      >
                        {starred ? "★" : "☆"}
                      </button>
                    </li>
                  );
                })}
                {interim && (
                  <li className="grid grid-cols-[3.5rem_1fr_auto] gap-3 px-2 py-1 border-l-4 border-transparent">
                    <span className="text-muted text-sm pt-2">now</span>
                    <p className={`caption text-muted ${settings.focus ? "text-[1.4em]" : ""}`}>
                      {interim}
                      <span className="inline-block w-2 h-[1em] align-middle ml-1 bg-accent pulse-dot" aria-hidden />
                    </p>
                    <span />
                  </li>
                )}
              </ol>
            )}
          </div>
        </section>

        {/* rewind panel */}
        <aside aria-labelledby="rewind-h" className="flex flex-col gap-4 lg:h-[calc(100vh-110px)] lg:overflow-y-auto">
          <div className="rounded-2xl border border-line bg-panel p-5">
            <h2 id="rewind-h" className="font-display text-xl font-semibold mb-1">
              Lost the thread?
            </h2>
            <p className="text-muted mb-4">Press the button or hit Space. No judgement, it happens to everyone.</p>
            <fieldset className="mb-4">
              <legend className="text-sm text-muted mb-2">Catch me up on</legend>
              <div className="grid grid-cols-2 gap-2">
                {WINDOWS.map(([v, label]) => (
                  <label
                    key={v}
                    className={`cursor-pointer rounded-lg border px-3 py-2 text-sm text-center ${settings.windowSec === v ? "border-accent bg-panel-2 font-bold" : "border-line"}`}
                  >
                    <input type="radio" name="window" className="sr-only" checked={settings.windowSec === v} onChange={() => set("windowSec", v)} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <button
              id="rewind-button"
              onClick={rewind}
              disabled={loading}
              className="hidden lg:flex w-full items-center justify-center gap-3 rounded-2xl bg-accent text-accent-ink font-bold text-2xl py-6 shadow-lg hover:brightness-110 active:scale-[0.99] transition disabled:opacity-70"
            >
              {loading ? <Wave /> : <span aria-hidden>↺</span>}
              {loading ? "Catching you up…" : "I drifted"}
            </button>
            <p className="hidden lg:block text-center text-sm text-muted mt-2">
              <kbd className="rounded border border-line px-1.5">Space</kbd> rewind · <kbd className="rounded border border-line px-1.5">M</kbd> mark
              last line
            </p>
          </div>

          {loading && (
            <div className="rounded-2xl border border-line bg-panel p-5 space-y-3" aria-hidden>
              <div className="h-4 w-1/3 rounded bg-panel-2 pulse-dot" />
              <div className="h-4 w-full rounded bg-panel-2 pulse-dot" />
              <div className="h-4 w-5/6 rounded bg-panel-2 pulse-dot" />
            </div>
          )}

          {recaps.length === 0 && !loading && (
            <div className="rounded-2xl border border-dashed border-line p-5 text-muted">
              Your catch-ups appear here: what you missed, where the class is now, and any hard words explained. They stay on this device.
            </div>
          )}

          <ol className="flex flex-col-reverse gap-4" aria-label="Catch-ups">
            {recaps.map((r, i) => (
              <li key={r.id} className={`rounded-2xl border bg-panel p-5 rise ${r === latest ? "border-accent" : "border-line"}`}>
                <div className="flex items-center justify-between mb-3 gap-2">
                  <button onClick={() => jumpTo(r.fromId)} className="text-sm text-muted underline-offset-4 hover:underline">
                    Catch-up {i + 1} · {r.window}
                  </button>
                  <div className="flex items-center gap-2">
                    {r.source === "offline" && <span className="text-xs rounded border border-line px-1.5 py-0.5 text-muted">offline summary</span>}
                    <button onClick={() => speak(r)} className="rounded-lg border border-line px-2 py-1 text-sm" aria-label={`Read catch-up ${i + 1} aloud`}>
                      🔊 Read
                    </button>
                  </div>
                </div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-accent mb-1">You missed</h3>
                <ul className="space-y-1.5 mb-4 list-disc pl-5 text-[1.05rem] leading-relaxed">
                  {r.missed.map((m, j) => (
                    <li key={j}>{m}</li>
                  ))}
                </ul>
                <h3 className="text-sm font-bold uppercase tracking-wider text-ok mb-1">Right now</h3>
                <p className="text-[1.15rem] font-bold leading-snug mb-3">{r.now}</p>
                {r.terms.length > 0 && (
                  <>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted mb-1">Words to know</h3>
                    <dl className="space-y-1">
                      {r.terms.map((t) => (
                        <div key={t.term} className="rounded-lg bg-panel-2 px-3 py-2">
                          <dt className="font-bold inline">{t.term}: </dt>
                          <dd className="inline text-muted">{t.meaning}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                )}
              </li>
            ))}
          </ol>
        </aside>
      </main>

      {/* big thumb-reachable button on phones */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 p-3 bg-bg/95 border-t border-line">
        <button
          onClick={rewind}
          disabled={loading}
          className="w-full flex items-center justify-center gap-3 rounded-2xl bg-accent text-accent-ink font-bold text-xl py-5 disabled:opacity-70"
        >
          {loading ? <Wave /> : <span aria-hidden>↺</span>}
          {loading ? "Catching you up…" : "I drifted"}
        </button>
      </div>
    </div>
  );
}

/* ---------- small pieces ---------- */
function Btn({
  children,
  variant = "solid",
  small,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "solid" | "ghost"; small?: boolean }) {
  return (
    <button
      {...rest}
      className={`rounded-xl font-bold disabled:opacity-40 disabled:cursor-not-allowed ${small ? "px-2.5 py-1 text-sm" : "px-3.5 py-2"} ${
        variant === "solid" ? "bg-accent text-accent-ink" : "border border-line bg-panel-2 hover:border-accent"
      }`}
    >
      {children}
    </button>
  );
}

function Wave() {
  return (
    <span className="wave inline-flex items-center gap-1 h-6" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} style={{ height: "100%", animationDelay: `${i * 0.12}s` }} />
      ))}
    </span>
  );
}

function StatusPill({ mode, elapsed }: { mode: Mode; elapsed: number }) {
  const label = mode === "mic" ? "Listening" : mode === "demo" ? "Sample lecture" : "Paused";
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm">
      <span className={`h-2.5 w-2.5 rounded-full ${mode === "idle" ? "bg-muted" : "bg-ok pulse-dot"}`} aria-hidden />
      {label}
      <span className="tabular-nums text-muted">{fmt(elapsed)}</span>
    </span>
  );
}

function EmptyState({ onDemo, onMic, supported }: { onDemo: () => void; onMic: () => void; supported: boolean }) {
  return (
    <div className="h-full flex flex-col items-center justify-center text-center gap-4 py-16">
      <p className="font-display text-3xl font-semibold">Ready when your class is.</p>
      <p className="text-muted max-w-md">
        Put your laptop near the speaker and start listening. Captions appear here as people talk. When your mind wanders, hit <strong>I drifted</strong>.
      </p>
      <div className="flex flex-wrap gap-3 justify-center">
        <Btn onClick={onMic} disabled={!supported}>
          🎙 Start listening
        </Btn>
        <Btn onClick={onDemo} variant="ghost">
          ▶ Try a sample lecture
        </Btn>
      </div>
    </div>
  );
}

function ComfortPanel({
  settings,
  set,
  demoSpeed,
  setDemoSpeed,
}: {
  settings: Settings;
  set: <K extends keyof Settings>(k: K, v: Settings[K]) => void;
  demoSpeed: number;
  setDemoSpeed: (n: number) => void;
}) {
  const Group = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="text-sm text-muted mb-1">{label}</legend>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </fieldset>
  );
  const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-lg border px-2.5 py-1 text-sm ${on ? "border-accent bg-panel-2 font-bold" : "border-line"}`}
    >
      {children}
    </button>
  );
  return (
    <div id="comfort" className="border-t border-line">
      <div className="mx-auto max-w-7xl px-4 py-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Group label="Colours">
          <Chip on={settings.theme === "calm"} onClick={() => set("theme", "calm")}>
            Calm dark
          </Chip>
          <Chip on={settings.theme === "paper"} onClick={() => set("theme", "paper")}>
            Paper
          </Chip>
          <Chip on={settings.theme === "contrast"} onClick={() => set("theme", "contrast")}>
            High contrast
          </Chip>
        </Group>
        <Group label="Font">
          <Chip on={settings.font === "atkinson"} onClick={() => set("font", "atkinson")}>
            Hyperlegible
          </Chip>
          <Chip on={settings.font === "lexend"} onClick={() => set("font", "lexend")}>
            Lexend (dyslexia)
          </Chip>
          <Chip on={settings.font === "system"} onClick={() => set("font", "system")}>
            System
          </Chip>
        </Group>
        <Group label="Caption size and spacing">
          {[
            [1.125, "S"],
            [1.375, "M"],
            [1.75, "L"],
            [2.25, "XL"],
          ].map(([v, l]) => (
            <Chip key={l} on={settings.size === v} onClick={() => set("size", v as number)}>
              {l}
            </Chip>
          ))}
          <Chip on={settings.leading > 1.8} onClick={() => set("leading", settings.leading > 1.8 ? 1.7 : 2.1)}>
            Extra line space
          </Chip>
        </Group>
        <Group label="Less on screen">
          <Chip on={settings.focus} onClick={() => set("focus", !settings.focus)}>
            Focus view (last 3 lines)
          </Chip>
          <Chip on={settings.motion === "reduce"} onClick={() => set("motion", settings.motion === "reduce" ? "auto" : "reduce")}>
            No animation
          </Chip>
        </Group>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-muted">Speech language (microphone)</span>
          <select
            value={settings.lang}
            onChange={(e) => set("lang", e.target.value)}
            className="rounded-lg border border-line bg-panel-2 px-2 py-1.5 text-ink"
          >
            {LANGS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <Group label="Sample lecture speed">
          {[1, 2, 4].map((v) => (
            <Chip key={v} on={demoSpeed === v} onClick={() => setDemoSpeed(v)}>
              {v}×
            </Chip>
          ))}
        </Group>
      </div>
    </div>
  );
}
