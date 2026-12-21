# BriefReady

**Project scoping, made honest.** Turn a messy client message into a structured, evidence-linked project brief — *before* work begins, without silently inventing the missing details.

> Paste. **Attach.** Check. Ask. Approve.

**Live demo:** [briefready-blush.vercel.app](https://briefready-blush.vercel.app) · Judge prompts: [DEMO-PROMPTS.md](./DEMO-PROMPTS.md) · [PDF](./BriefReady-Demo-Prompts.pdf)

## The problem

Freelancers and small teams receive project requests by chat or email full of *"modern"*, *"simple"*, *"ASAP"* and *"a few pages"*. Standard AI tools quietly fill those gaps with invented page counts, timelines and deliverables — and the gap becomes scope creep, unpaid revisions and missed deadlines.

BriefReady does the opposite: it separates what the client **actually said** from what is **unclear** and what is **missing**, then generates the exact questions to ask next.

## How it works

1. **Paste + attach** — paste the raw request (email / Slack / WhatsApp) and attach inspiration: a reference **site link** or images.
2. **Said · unclear · missing** — every word is X-rayed: specific/confirmed wording is highlighted green, vague words amber, likely typos rose with a suggested fix. Each requirement links back to the client's exact phrase as evidence. A readiness score (e.g. `38/100 — don't start`) tells you when *not* to begin.
3. **Preview** — a live mockup generated from the request. Six archetypes (SaaS dashboard, Editorial, Portfolio, Shop, Menu, Corporate) × three structural variants (A/B/C), plus Booking, Courses and Landing-page layouts. Rewording the prompt can flip the variant — the dashboard can render as a sidebar+bar chart, a pie/donut-chart dashboard, or a table-first grid. **Download the preview as a PNG or copy it as an image** to attach to your client message.
4. **Checklist questions** — a prerequisite checklist split into **Confirmed / Unclear / Missing** tabs: colours, fonts, animation type, mobile-first vs desktop-first, references, images/logo, copy — and, for shops & restaurants, the data a builder needs up front (menu/product list, price for each item, photos per item, ordering/delivery/payment setup). From the gaps it writes a polite, human, copy-paste message to send the client.
5. **Corrected prompt** — a clean structured brief where unknowns stay `[TO BE CONFIRMED]` and vague words become `[CLARIFY …]` — blanks, not guesses — ready for client sign-off.
6. **Answers loop** — paste the client's replies and press *Rebuild from answers*: the checklist, score, questions and preview all update (missing → confirmed), so the developer sees exactly what to build.

## Demo prompts

One ready-to-paste prompt per preview design (21 total) lives in **[DEMO-PROMPTS.md](./DEMO-PROMPTS.md)** and **[BriefReady-Demo-Prompts.pdf](./BriefReady-Demo-Prompts.pdf)**. The app also ships 10 one-click *Judge demos* chips in the UI.

## Features

- X-ray highlighting of confirmed / vague / typo words in the pasted text
- Prerequisite checklist with Confirmed · Unclear · Missing tabs + readiness score
- Conditional data prerequisites for shops, menus & ordering sites
- Generative multi-layout preview engine (6 archetypes × 3 variants + booking/learn/landing) — no AI API required, fully offline rule-based analysis
- Reference inspiration by link or image upload
- Human-like question/message generator + corrected-prompt generator
- Answers loop: paste client replies → re-analyse → redesigned preview & checklist
- Preview export: PNG download or clipboard image paste
- 5 switchable themes (Ink, Nocturne, Meadow, Ember, Ultramarine), dark/light aware, keyboard-focus styles, reduced-motion support
- Dashboard layout: input + preview side by side, analysis + checklist, points-to-note — everything on one screen

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

## Tech stack

React 19 · Vite · Tailwind CSS v4 (`@tailwindcss/vite`) · TypeScript · `html-to-image` (preview export)

## Project structure

```
src/
  App.tsx        # entire app: analysis engine, X-ray, checklist, generative preview
  index.css      # theme tokens (5 palettes), background texture, motion
  main.tsx
versions/
  og-cards-2026-12-21/   # previous card-dashboard design, kept for revert
DEMO-PROMPTS.md          # one prompt per preview design
BriefReady-Demo-Prompts.pdf
```

## Responsible design

No client data leaves the browser — analysis runs locally, history is kept in `localStorage`, and nothing is sent anywhere. Confirmed facts are always quoted from the client's own words; unknowns are marked, never guessed.

---

*Built for a hackathon — BriefReady: clarity before you commit.*
