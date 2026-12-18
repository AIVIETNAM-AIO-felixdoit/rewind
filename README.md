<p align="center"><img src="docs/banner.jpg" alt="Rewind: catch up on what you missed in a live lecture" width="100%"></p>

# Rewind

**Live captions in the browser, plus one button that tells you what you just missed when your focus drifted in a lecture. For students with ADHD, auditory processing differences, hearing loss, and anyone learning in a second language.**

[![Live demo](https://img.shields.io/badge/demo-rewind--tawny.vercel.app-ffb547?style=flat-square)](https://rewind-tawny.vercel.app)
[![Video](https://img.shields.io/badge/video-1%3A49-ff0000?style=flat-square&logo=youtube&logoColor=white)](https://youtu.be/Oi-k8eXSJcs)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs)](https://nextjs.org)
[![Lighthouse accessibility](https://img.shields.io/badge/Lighthouse%20accessibility-100-0cce6b?style=flat-square&logo=lighthouse&logoColor=white)](#accessibility-and-inclusive-design)
[![AI](https://img.shields.io/badge/AI-Meta%20Muse%20Spark-0467df?style=flat-square&logo=meta&logoColor=white)](https://ai.developer.meta.com/docs/)
[![Hack4Service: AccessHack](https://img.shields.io/badge/Hack4Service-AccessHack-7a5cff?style=flat-square)](https://devpost.com/software/rewind-7j4cdp)

- **[Live demo](https://rewind-tawny.vercel.app)**: runs in the browser, no install, no account. The sample lecture works without a microphone.
- **[Open the app directly](https://rewind-tawny.vercel.app/live?demo=1)**: starts the sample lecture straight away
- **[Demo video](https://youtu.be/Oi-k8eXSJcs)**: 1 minute 49 seconds
- **[Devpost submission](https://devpost.com/software/rewind-7j4cdp)**: write-up and gallery
- Built during **Hack4Service: AccessHack** (Devpost, December 2026)

## The problem (Impact and relevance)

A lecture does not pause. If your attention slips for ten or twenty seconds, the teacher has already moved on, and the next five minutes stop making sense because they build on the part you lost.

For students with ADHD this happens many times per class. Students with auditory processing differences hear every word but can lose track of spoken sentences. Deaf and hard of hearing students and second-language learners miss pieces for other reasons, but end up in the same place. The usual fixes do not help in the moment: asking the teacher to repeat is embarrassing, asking a classmate distracts them too, and a recording only helps hours later, after the rest of the lecture has been lost.

Captioning tools exist, but a wall of transcript is hard to scan when you are already behind. Commercial note-takers want an account and a subscription and give their summary after class. I wanted something that helps you get back in during the lecture, in a few seconds, without anyone noticing.

## What it does

You open Rewind on a laptop in class and press "Listen with mic". Live captions appear as the teacher speaks. When you realise you drifted, you press the big **I drifted** button (or Space). Two to four seconds later (2.5 s in my test on the live site) a card appears with what you missed in two or three short points, one sentence on what the teacher is talking about right now, and plain meanings for the hard words from that part. The missed part of the transcript is highlighted, and clicking the card scrolls back to it.

<p align="center"><img src="docs/screens/02-catch-up.png" alt="Rewind live view with captions on the left and a catch-up card on the right" width="90%"></p>

Other things you can do:

- choose how far back to catch up: 30 seconds, 1 minute, 2 minutes, or everything since your last rewind
- have a catch-up read aloud
- star an important line with M, then export the whole session (catch-ups first, transcript after) as a Markdown file
- try everything with a built-in sample biology lecture, at 1x, 2x or 4x speed, if you have no microphone or use Firefox or Safari
- pick the speech language for captions (English, Vietnamese, Spanish, French, German, Hindi, Japanese); the summary comes back in the same language

## Accessibility and inclusive design

Accessibility is the point of the project, so it is built into the app itself, not added at the end.

- **Comfort settings.** Calm dark, paper, and high-contrast themes. Atkinson Hyperlegible (designed for low-vision readers) or Lexend (designed to reduce reading load) or the system font. Four caption sizes and an extra-line-spacing option. A focus view that shows only the last three lines, for people who find a scrolling wall of text overwhelming. A no-animation switch, and the app also follows the operating system's reduced-motion setting. Settings are saved in the browser.
- **Keyboard and screen readers.** Every action works from the keyboard (Space to rewind, M to mark a line). There is a skip link to the Rewind button, visible focus outlines, and new catch-ups are announced through an `aria-live` region.
- **No shame in the wording.** The app says "I drifted" and "No judgement, it happens to everyone" on purpose. It never scores attention or counts how often you pressed the button.
- **Privacy and autonomy.** No account, no tracking, no stored audio. The transcript lives only in the browser tab and can be cleared in one click. Only the short missed window you ask about is sent for summarising.
- **Works on a phone.** On small screens the I drifted button becomes a full-width bar at the bottom, in reach of a thumb.

Lighthouse results on the deployed site (mobile preset, 19 Dec 2026):

| Page | Accessibility | Best practices | SEO | Performance |
|---|---|---|---|---|
| Landing page `/` | 100 | 100 | 100 | 88 |
| App `/live` | 100 | 100 | 100 | 78 |

## How it works

```mermaid
flowchart LR
    Mic["Microphone"] --> WS["Web Speech API<br/>(browser)"]
    Demo["Sample lecture"] --> UI
    WS -->|"interim + final text"| UI["LiveApp.tsx<br/>transcript with timestamps"]
    UI -->|"I drifted: missed window + 4 lines before"| API["/api/recap<br/>Next.js route on Vercel"]
    API -->|"chat completion"| Muse["Meta Muse Spark"]
    Muse -->|"JSON: missed, now, terms"| API
    API -.->|"no key, error or timeout"| Local["localRecap()<br/>offline summary"]
    API --> UI
```

- [`src/components/LiveApp.tsx`](src/components/LiveApp.tsx): speech recognition (restarts itself when Chrome stops after silence), the transcript, the rewind window logic, comfort settings, export.
- [`src/app/api/recap/route.ts`](src/app/api/recap/route.ts): the only server code. It keeps the API key on the server, asks Muse Spark for strict JSON (max 3 bullets of 18 words, one "right now" sentence, up to 3 terms), validates it, and falls back to the offline summary if anything goes wrong.
- [`src/lib/recap.ts`](src/lib/recap.ts): shared types, the offline extractive summary, and the sample lecture.

## What is real and what is simulated

| Part | Status |
|---|---|
| Live captions from a microphone | Real, in Chrome and Edge (Web Speech API) |
| Catch-up summaries | Real, from Meta Muse Spark when `MUSE_API_KEY` is set; otherwise an offline extractive summary, labelled "offline summary" in the card |
| Sample lecture | Pre-written text typed out at speaking pace, so the app can be tried without a microphone |
| Read aloud | Real, browser speech synthesis |

## Run it locally

Requires Node.js 20 or newer.

```bash
git clone https://github.com/AIVIETNAM-AIO-felixdoit/rewind.git
cd rewind
npm install
cp .env.example .env.local   # then add your key
npm run dev                  # http://localhost:3000
```

| Variable | Default | Meaning |
|---|---|---|
| `MUSE_API_KEY` | empty | Meta Model API key. Without it, Rewind uses the offline summary. |
| `MUSE_MODEL` | `muse-spark-1.1` | Model id sent to the API |
| `MUSE_BASE_URL` | `https://api.meta.ai/v1` | OpenAI-compatible base URL |

`npm run build` type-checks and builds the production version.

## Problems I ran into

Chrome's speech recognition ends a session by itself after a stretch of silence, so a pause in the lecture would silently stop the captions. The recogniser restarts in its `onend` handler for as long as the user still wants captions.

My first test call to Muse Spark came back with an empty message. Muse Spark reasons before it answers, and the token limit was used up by reasoning tokens before it wrote anything. The route now asks for `reasoning_effort: "low"` with a 1500-token budget, which brought a catch-up down to about 2.5 to 4 seconds. I also tried Muse Spark 1.3; it wrote slightly tighter bullets but took about 6 seconds, which is too slow for someone trying to rejoin a lecture.

A summary that fails should never leave a stressed student with an error message. The route cuts out the outermost `{...}` from the reply, checks every field, trims bullets and terms to the limits, and falls back to the offline summary on any error or after 20 seconds.

The build failed on Next.js 16 because the `runtime` segment option is not allowed with cache components. I removed it, and I read the `?demo=1` flag on the client instead of through `searchParams`, so both pages are static and only `/api/recap` runs on the server.

## Limitations

- Live microphone captions only work in Chrome and Edge. Firefox and Safari users can use the sample lecture, but not live captions yet.
- Chrome's speech engine sends audio to its own speech service to transcribe it. Rewind does not store audio, but it cannot make Chrome transcribe offline.
- Caption accuracy depends on the room: distance from the speaker, echo, accents.
- I have not tested Rewind with ADHD or deaf users yet. The design choices come from published accessibility guidance (WCAG, Atkinson Hyperlegible, Lexend research), not from user studies.

## What's next

- Live captions in Firefox and Safari through a server-side speech model (Muse Voice Transcribe)
- Teacher-shared sessions, so a whole class gets the same captions from one good microphone
- Testing with students who have ADHD, auditory processing differences or hearing loss, and changing the design based on what they say

## Built with

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Web Speech API (SpeechRecognition and SpeechSynthesis), Meta Model API (Muse Spark), Vercel. Fonts: Atkinson Hyperlegible, Lexend, Fraunces (Google Fonts, SIL Open Font License).
