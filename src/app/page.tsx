import Link from "next/link";

const steps = [
  {
    n: "1",
    title: "Open it in class",
    body: "Rewind turns speech into live captions right in your browser. No install, no account, no sign-up.",
  },
  {
    n: "2",
    title: "Drift without panic",
    body: "Mind wandered? Hit the big button or press Space. Nobody around you will notice.",
  },
  {
    n: "3",
    title: "Get back in, in seconds",
    body: "See what you missed in three short points, where the class is right now, and the hard words explained.",
  },
];

const people = [
  ["ADHD", "Attention drifts, especially in long lectures. Rewind makes rejoining quick and shame-free."],
  ["Auditory processing differences", "Hearing is fine, but following speech is hard. Captions plus a plain recap help."],
  ["Deaf and hard of hearing", "Live captions in large, readable type, with your own colours and spacing."],
  ["Second-language learners", "Catch the idea you missed, with technical words explained in plain language."],
];

export default function Home() {
  return (
    <div className="min-h-screen bg-bg text-ink">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="mx-auto max-w-6xl px-5 py-5 flex items-center justify-between">
        <span className="font-display text-2xl font-semibold tracking-tight">
          <span className="text-accent">↺</span> Rewind
        </span>
        <Link href="/live" className="rounded-xl border border-line bg-panel-2 px-4 py-2 font-bold hover:border-accent">
          Open the app
        </Link>
      </header>

      <main id="main">
        <section className="mx-auto max-w-6xl px-5 pt-10 pb-16 grid gap-12 lg:grid-cols-[1.1fr_1fr] items-center">
          <div>
            <p className="text-accent font-bold uppercase tracking-widest text-sm mb-4">For minds that wander in lectures</p>
            <h1 className="font-display text-5xl sm:text-6xl font-semibold leading-[1.05] tracking-tight mb-6">
              Lost the thread?
              <br />
              <span className="text-accent">Rewind it.</span>
            </h1>
            <p className="text-xl text-muted leading-relaxed max-w-xl mb-8">
              Live captions for any class or talk, and one button that tells you what you just missed. Built for ADHD, auditory processing
              differences, hearing loss and second-language learners.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/live?demo=1" className="rounded-2xl bg-accent text-accent-ink font-bold text-lg px-6 py-4 hover:brightness-110">
                ▶ Try it with a sample lecture
              </Link>
              <Link href="/live" className="rounded-2xl border border-line bg-panel-2 font-bold text-lg px-6 py-4 hover:border-accent">
                🎙 Use my microphone
              </Link>
            </div>
            <p className="text-sm text-muted mt-4">Free. No account. Microphone captions work in Chrome and Edge; the sample works everywhere.</p>
          </div>

          {/* product preview */}
          <div className="rounded-3xl border border-line bg-panel p-5 shadow-2xl" aria-hidden>
            <div className="space-y-2 mb-4">
              <p className="caption text-muted text-base">
                <span className="text-sm tabular-nums mr-3">04:12</span>The energy is stored in ATP and NADPH.
              </p>
              <p className="caption text-base rounded-lg px-2 border-l-4 border-accent" style={{ background: "var(--mark)" }}>
                <span className="text-sm tabular-nums mr-3 text-muted">04:31</span>The second stage is called the Calvin cycle…
              </p>
              <p className="caption text-base rounded-lg px-2 border-l-4 border-accent" style={{ background: "var(--mark)" }}>
                <span className="text-sm tabular-nums mr-3 text-muted">04:44</span>It turns carbon dioxide into glucose.
              </p>
            </div>
            <div className="rounded-2xl border border-accent bg-panel-2 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-accent mb-1">You missed</p>
              <ul className="list-disc pl-5 mb-3 space-y-1">
                <li>Stage two is the Calvin cycle, inside the stroma.</li>
                <li>It uses ATP and NADPH to make glucose from CO₂.</li>
              </ul>
              <p className="text-xs font-bold uppercase tracking-wider text-ok mb-1">Right now</p>
              <p className="font-bold">Why photosynthesis matters for farming and clean fuel.</p>
            </div>
            <div className="mt-4 rounded-2xl bg-accent text-accent-ink text-center font-bold text-xl py-4">↺ I drifted</div>
          </div>
        </section>

        <section className="border-y border-line bg-panel">
          <div className="mx-auto max-w-6xl px-5 py-14">
            <h2 className="font-display text-3xl font-semibold mb-8">How it works</h2>
            <ol className="grid gap-6 md:grid-cols-3">
              {steps.map((s) => (
                <li key={s.n} className="rounded-2xl border border-line bg-bg p-6">
                  <span className="font-display text-4xl text-accent">{s.n}</span>
                  <h3 className="text-xl font-bold mt-2 mb-2">{s.title}</h3>
                  <p className="text-muted leading-relaxed">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-14">
          <h2 className="font-display text-3xl font-semibold mb-2">Who it is for</h2>
          <p className="text-muted mb-8 max-w-2xl">
            Losing focus is not a character flaw. For many people it is how their brain works, and a lecture that never pauses leaves them behind.
          </p>
          <ul className="grid gap-4 sm:grid-cols-2">
            {people.map(([t, b]) => (
              <li key={t} className="rounded-2xl border border-line bg-panel p-6">
                <h3 className="text-lg font-bold mb-1">{t}</h3>
                <p className="text-muted leading-relaxed">{b}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-line bg-panel">
          <div className="mx-auto max-w-6xl px-5 py-14 grid gap-8 md:grid-cols-2">
            <div>
              <h2 className="font-display text-3xl font-semibold mb-4">Your session, your device</h2>
              <ul className="space-y-3 text-muted leading-relaxed">
                <li>• No account and no audio recording. Rewind never stores sound; captions come from your browser&apos;s built-in speech service.</li>
                <li>• Your transcript lives only in this browser tab. Export it or clear it in one click.</li>
                <li>• Only the short text you ask to catch up on is sent to the AI model to write the summary.</li>
                <li>• No internet for the AI? Rewind still gives you an offline summary.</li>
              </ul>
            </div>
            <div>
              <h2 className="font-display text-3xl font-semibold mb-4">Made to be comfortable</h2>
              <ul className="space-y-3 text-muted leading-relaxed">
                <li>• Calm dark, paper and high-contrast themes.</li>
                <li>• Atkinson Hyperlegible or Lexend fonts, four caption sizes, extra line spacing.</li>
                <li>• Focus view that shows only the last three lines.</li>
                <li>• Full keyboard control, screen-reader announcements, read-aloud catch-ups, no-animation mode.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16 text-center">
          <h2 className="font-display text-4xl font-semibold mb-6">Next time you drift, you won&apos;t fall behind.</h2>
          <Link href="/live?demo=1" className="inline-block rounded-2xl bg-accent text-accent-ink font-bold text-lg px-8 py-4 hover:brightness-110">
            ▶ Try Rewind now
          </Link>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto max-w-6xl px-5 py-6 text-sm text-muted">Rewind · built for Hack4Service: AccessHack</div>
      </footer>
    </div>
  );
}
