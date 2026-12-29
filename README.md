# logi

Track how you spend your time against an 89-hour weekly goal, with voice logging and simple charts.

Many time trackers are slow and full of forms. `logi` lets you start a timer in one tap or speak one short sentence. Then it shows how your day and week match your plan.

![Today screen in logi](docs/screenshots/today.png)
*Today screen: live timer, progress for today, planned vs. done bar, and daily routine list.*

| | |
|---|---|
| ![Three entries read from one spoken sentence](docs/screenshots/voice.png) **Say it once, log it all** | ![Day timeline comparing plan and done](docs/screenshots/history-day.png) **Day plan vs. done** |
| ![Weekly totals and category goals](docs/screenshots/week.png) **Week totals & goals** | ![Full-year daily activity grid](docs/screenshots/year.png) **Year heatmap & totals** |

## How It Works

```mermaid
flowchart LR
  A["1. Tap or speak"] --> B["2. Confirm if needed"]
  B --> C["3. Compare with plan"]
  C --> D["4. Review & adjust"]
```

Code counts every hour, goal, and chart. Gemini turns voice notes into time entries and writes short weekly notes.

## What's Inside

- **One-tap timers & routines:** track `Learn`, `Work`, `Fitness`, and `Leisure`, mark bedtime, and check off daily routines.
- **Voice logging:** tap **Speak** to add or edit entries. Unclear voice notes and overlaps always ask you before saving.
- **Clear history:** compare **Day** plans vs. real time, view **Week** bars, 6-26 week **Trend** lines, and a full **Year** grid.
- **Fixed 89h weekly goals:** pick a weekly plan (`Normal`, `Crunch`, `Deep Learn`, `Recovery`) where adding hours to one goal takes from another. Works offline too.

## Quick Start

Needs Node.js 24+, your own Firebase project (Auth + Firestore), and your own `GEMINI_API_KEY`:

```bash
npm install
cp .env.example .env.local   # add your Firebase and Gemini keys
npm run dev
```

Open `http://localhost:3000` and sign in with your allowed Google account. Tests: `npm run check`. Build: `npm run build`.

## Security & Scope

- **One-user login:** only the owner's email or UID can use the app (checked in `firestore.rules` and server routes `/api/parse`, `/api/insight`).
- **Safe AI key & backups:** `GEMINI_API_KEY` stays on the server with daily limits. JSON restore only adds missing records and never overwrites or deletes old data.
- **Stack & docs:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, Firebase, Recharts, Gemini. More details in [`docs/technical-guide.md`](docs/technical-guide.md). [MIT License](LICENSE).
