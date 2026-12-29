# logi Technical Guide

Operational, architecture, security, and motion notes for contributors. For the product overview and Quick Start, see [`../README.md`](../README.md).

## Related docs

- [`../roadmap/`](../roadmap/) - original plans and stage history.
- [`plans/done/`](plans/done/) - completed implementation plans (history only; code wins when they disagree).
- `src/app/(main)/guide/page.tsx` - source for the in-app user guide (`/guide`).

## Architecture and routing

`logi` uses Next.js App Router, Firebase Auth, Firestore (`(default)` database configured via `DB_ID` in `src/lib/db-id.ts`), Vercel API routes in region `sin1` (`vercel.json`, `maxDuration: 30`), and Firebase Cloud Functions (`functions/src/`, region `asia-southeast1`) for push notifications and `mora` live stop sync.

| Route | Purpose |
|---|---|
| `/` | Entry redirect into the app |
| `/login` | Google Sign-In screen |
| `/now` | Today: running timers, category grid, day strip, routine checklist, bedtime mark, start links (`/now?start=learn&label=...`) |
| `/history` | History > Day: date strip, side-by-side Plan vs. Did columns, biggest gap, daily bedtime and targets |
| `/analytics` | History > Week: total hours vs. 89h target, daily columns, category bars, clock-time heatmap, sleep card, AI notes, export |
| `/analytics/trend` | History > Trend: 6, 12, or 26-week category bars and bedtime trends |
| `/analytics/year` | History > Year: full-year daily heatmap, totals, usual bedtime, best and lowest months |
| `/plan` | Plan hub linking to Targets, Schedule, Routine, and Dates |
| `/targets` | Zero-sum 89h weekly budget, presets, pin locks, debt carryover, weekly review |
| `/day` | Recurring schedule blocks for Mon-Fri, Sat, and Sun |
| `/routine` | Daily checklist templates by weekday, optional timer length and category |
| `/reminders` | Countdown dates with 14/7/3/1/0 day push milestones |
| `/settings` | Push notifications, bedtime reminder, start links, saved AI insights deletion, theme, backup pointer, sign out |
| `/settings/restore` | Hidden restore tool (not linked in main nav) |
| `/guide` | Plain-English in-app feature guide |

Server API routes under `src/app/api/`:

- `/api/auth/session` - verifies the Firebase ID token against `ALLOWED_USER_EMAIL` and sets an `httpOnly` session cookie (14 days default, configurable via `AUTH_COOKIE_NAME` and `AUTH_COOKIE_MAX_AGE_SECONDS`).
- `/api/parse` - receives voice audio or text correction, checks the session cookie and rate limit (30 requests / 5 min per user), calls `gemini-3.8-flash` via REST, and returns sanitized entries.
- `/api/insight` - receives a client-computed digest and hash, checks the session cookie and rate limit (10 requests / hour per user), calls `gemini-3.8-flash`, and returns sanitized observations.
- `/api/ingest/mora/live` and `/api/ingest/mora/routine` - server-to-server endpoints guarded by `MORA_INGEST_TOKEN` for syncing focus sessions and routine ticks with `mora`.

## Backup and restore

Google Cloud holds a weekly Firestore backup with 98-day retention on the configured project (check with `gcloud firestore backups schedules list --database='(default)' --project=<your-firebase-project-id>`). The JSON export below is a manual copy on top of that.

**Export.** Go to **History > Week** -> **Export** -> pick `All time` + `JSON`. The file holds every activity record, all week targets, and the debt ledger. On the first Sunday of each month, the app shows a reminder line with the days since the last export.

**Restore.** Open `/settings/restore` (also linked from **Settings > Your data**). Choose the JSON file, review the preview, then type `RESTORE`.

Restore **only adds missing records**, matched by `id`. It never overwrites and never deletes, so running it twice is safe. Week targets in the file are previewed but not restored: the export stores hours only (not the preset or debt), so restoring them would create partial weeks. Set targets again on `/targets`.

## Firestore reads (free tier: 50k/day)

Every screen sets up its listeners inside `useEffect` and unsubscribes on unmount, so leaving a screen stops reads.

| Screen | Live listeners | One-shot reads |
|---|---|---|
| Now | active, scheduled, today, this week, week target, review flag (6) | rollover: ~4 docs, once per week |
| History | selected day, strip week(s), week target (3-4) | - |
| Targets | week target, debt (2) | last 6 week targets |
| Analytics | one query for the whole range (1) | export nudge: 2 docs |

The History day strip runs **one query per week**, not one per day. Analytics runs **one query per range**, not one per day. `promoteScheduled` only polls while a scheduled session exists, and only queries once its start time passes.

**Estimated normal day** (~15 records, ~105 in the week, app opened ~15 times):

```text
Now      15 opens x ~124 docs   ~ 1,900
History   3 opens x ~200 docs   ~   600
Targets   2 opens x ~8 docs     ~    16
Analytics 1 open  x ~450 docs   ~   450
writes echoed back to listeners ~    90
                                -------
                                ~ 3,000 reads/day
```

That is about 6% of the 50k/day free tier. **Over 20k/day means a listener is leaking**: check that new hooks return their unsubscribe function.

All-time export and restore are intentionally expensive because each reads every record (roughly 2-3k after a year). Both are manual and rare.

## Edge cases

**Hours are never split across days.** Every total about **how many hours** belongs whole to the `logicalDate` of the session's `startAt`. A Leisure session from 22:00 to 01:00 puts all 3h on the first day and 0h on the second. Balance, the Analytics table, and the daily chart all follow this rule so they agree. Only the **heatmap** uses real clock time because it answers a different question (see below).

**Time zone.** A logical day runs 04:00 to 04:00 using the **device** clock. Traveling to another time zone can place the same session on a different logical day than at home, because records do not store a time zone per entry. Nothing breaks; totals simply shift by a day.

**Sessions across the 04:00 cutoff.** A session belongs to the logical day of its `startAt`. A film from 22:00 Mon to 01:00 Tue renders as one row on **Monday**, marked `-> next day`. Late overtime works the same way: a shift ending at 00:15 counts as Monday night, not Tuesday.

**Untracked gaps.** History only draws untracked gaps between the first and last record of that day. Because the app does not track sleep, it makes no guess about hours before the first log or after the last log.

**Heatmap vs. category totals.** Category totals follow the **logical** day (04:00 to 04:00). The heatmap follows **clock time**: columns are calendar days and cells reflect when the session happened, so a Learn block from 22:00 Mon to 00:30 Tue also fills the 00:00 cell of Tuesday even though the hours count toward Monday.

**Watch item: 04:00 cutoff.** The 04:00 line sits only 30 minutes before a 04:30 wake-up. It keeps a 04:30 study block on the new day and late work past midnight on the day before. If waking before 04:00 becomes regular, lower `DAY_CUTOFF_HOUR` in `src/types/logi.ts` (and keep `functions/src/time.ts` in sync) to `03:00`.

**Device clock set back.** Timers clamp elapsed time to `0:00` so they never show a negative duration.

**Scheduled sessions that never happened.** A `scheduled` session more than 7 days past its start time becomes `abandoned` the next time the app opens. It remains visible in history without counting as hours, avoiding a 240-hour runaway timer.

## Security review (2026-08-28)

| # | Check | Result |
|---|---|---|
| 1 | No secret in git history | Pass - only placeholders in roadmap docs |
| 2 | No secret in a `NEXT_PUBLIC_*` var | Pass - Firebase web config only, public by design |
| 3 | Firestore rules deny other users' data | Pass - every path is behind `isOwner(uid)`, catch-all denies |
| 4 | `/api/parse` rejects requests without a session cookie | Pass - returns 401 before doing work |
| 5 | Rate limit on `/api/parse` | Pass - 30 requests / 5 min per user |
| 6 | Allowlist blocks other emails | Pass - `ALLOWED_USER_EMAIL`, checked on login and on every request |
| 7 | Session cookie `httpOnly` + `secure` + `sameSite: lax` | Pass (`secure` in production only so localhost works) |
| 8 | No audio written to disk or Storage | Pass - audio goes to Gemini in the request body and is never stored |
| 9 | No personal data in production logs | Pass - logs record error names only, never labels or transcripts |
| 10 | Firebase Console -> Authorized domains | **Manual** - verify in the console |
| 11 | Rules of another app cannot wipe this database | Pass - `logi` runs in its own dedicated Firebase project using `(default)` |

Keeping `logi` in its own Firebase project isolates Auth users, Cloud Function names, quotas, and Firestore rules from sibling apps.

Item 10 is the only check a script cannot verify. In **Firebase Console -> Authentication -> Settings -> Authorized domains**, remove anything that is not your real domain or `localhost`.

## Voice prompt tuning

`buildSystemPrompt()` in `src/lib/gemini-parse.ts` is the only place to edit when a spoken sentence parses wrong. Do not change the schema, model (`gemini-3.8-flash`), or confidence thresholds for routine prompt fixes.

Keep a short log of sentence -> output -> desired behavior and re-check saved examples after edits:

| Date | Said | Got | Wanted | Fix |
|---|---|---|---|---|
| 2026-08-29 | "I started watching YouTube 30 minutes ago and haven't finished yet" | `log_past`, card asked for a nonexistent end time | Running session, `startAt` = now - 30 min | `INTENT` block: decide by whether the activity has **ended**, not whether `startAt` is in the past |
| 2026-08-29 | "...started 30 minutes ago, until now still watching" | `endAt` = now, session closed | Still running | Same block: "until now" / "so far" mean still running when paired with an ongoing cue |

`sanitizeParse()` in `src/lib/parse-sanitize.ts` repairs two impossible shapes: `log_past` without `endAt` becomes `start`, and `start` with an `endAt` drops it. One exception: if the spoken end time was real but backwards (`8 AM to 7 AM`), the entry stays `log_past` and asks for the end time again.

## PWA and push notifications

Push notifications use Firebase Cloud Messaging on the Blaze plan so the 06:15, 20:45, Sunday 19:00, and optional bedtime reminders reach the lock screen while the app is closed. In-app reminders still run alongside as a fallback.

| Piece | Where |
|---|---|
| Web manifest (`standalone`, icons, theme) | `src/app/manifest.ts` |
| Icons generated from code | `scripts/make-icons.mjs` -> `public/icons/` |
| Service worker (push only, **no caching**) | `public/sw.js` |
| Permission + FCM token (`users/{uid}/meta/fcm`) | `src/lib/push.ts` |
| Enable / disable UI | `/settings` |
| Scheduled sender (every 15 minutes) | `functions/src/index.ts` |

The function sends **data-only** messages and the service worker renders the notification. Adding a `notification` payload would duplicate reminders. Each reminder type sends at most once per logical day (`meta/pushLog`).

### One-time setup

1. Upgrade the Firebase project to **Blaze** (required for Cloud Functions; two scheduled jobs stay inside the free Cloud Scheduler tier of 3 jobs).
2. In **Firebase Console -> Project settings -> Cloud Messaging -> Web Push certificates**, generate a key pair and set `NEXT_PUBLIC_FIREBASE_VAPID_KEY` in `.env.local` and Vercel.
3. Deploy the collection-group index on `meta.token`: `firebase deploy --only firestore:indexes`.
4. Install and deploy functions: `cd functions && npm install && cd .. && firebase deploy --only functions`.
5. On iPhone: open the app in **Safari** (not Edge), tap Share -> **Add to Home Screen**, launch from the Home Screen icon, open **Settings**, and tap **Turn on reminders**. iOS only delivers web push to Home Screen apps.

### Keeping clocks in sync

`functions/src/time.ts` duplicates the logical-day rules from `src/lib/balance.ts` because Cloud Functions deploy separately. `test/functions-time.test.ts` checks both copies hour by hour, including year boundaries. If you change `DAY_CUTOFF_HOUR` or the week ID format, that test fails until both match.

### Returning to Spark

Remove the scheduled functions (`firebase functions:delete pushReminders trimPushLog`) and downgrade to Spark. The app continues working without lock-screen push reminders.

## AI insights

**History > Week** includes an **Analyse this period** button below the charts. The guiding rule is:

> Code does the arithmetic. The model only picks what is worth saying.

Pipeline: `src/lib/signals.ts` computes roughly 15 metrics per category from raw activities -> `src/lib/digest.ts` builds a compact JSON summary -> `/api/insight` sends only that digest to Gemini -> `src/lib/insight-sanitize.ts` discards unsupported claims. Raw records are never sent to the model.

### Cost and caching

Each run uses roughly **1,600 tokens** on `gemini-3.8-flash` (~1,200 in, ~400 out):

- Results cache in `users/{uid}/insights/{from_to}`, keyed by `digestHash`. Same data and range means no API call.
- `canAnalyze()` blocks calls under 3 elapsed days or when the log is too sparse.
- **Refresh** forces a new call. Editing a record changes the hash. Only the 20 newest insights are kept per user.

### Guardrails

- The sanitizer drops any sentence containing a number absent from the digest, causal claims (`because`, `led to`), medical terms (`burnout`, `insomnia`), or judgmental phrasing (`too much`, `you should`). If nothing remains, the panel shows `Nothing notable in this period.`
- Correlation signals require at least 3 samples (`n >= 3`) before reaching the model.
- Severity changes font weight only (no red alerts or alarms).
- Suggested presets link to `/targets?suggest=...` and only highlight the option; nothing applies without confirmation.
- Extreme numbers receive a flat sentence written by `extremeNote()` in `digest.ts`, measured against your own targets rather than medical guidance.
- Production logs never print the digest; API errors log `e.message` only.
- Delete all generated notes from **Settings -> Saved insights** without touching activity records.
- When updating rules for `insights/{insightId}`, remember Firestore does not cascade parent matches: run `firebase deploy --only firestore` so saving cached insights does not fail.

## Motion system

Motion uses short opacity and transform transitions only, matching `ws/app/DESIGN.md`. Shared classes live in `src/app/globals.css` (`fade-in`, `fade-out`, `sheet-up`, `sheet-down`, `rise`, `row-out`, `pop`, `breathe`, `digit-*`, `.strike`) with `--ease-soft`. `prefers-reduced-motion` disables animations and transitions.

- Pure helpers live in `src/lib/motion.ts` (`reducedMotion`, `leavingItems`) and are tested with `node --test`. `usePresence` and `useFlip` keep exiting elements mounted and smooth layout changes.
- Running dots and loading skeletons use `breathe` rather than `animate-pulse`. The mic button pulses while recording.
- Toasts rise in and fade out over 200ms; fading toasts ignore taps. Toasts closed by their action button dismiss immediately.
- Bottom sheets use `SheetShell` (`src/components/SheetShell.tsx`): backdrop taps, downward drags on the mobile header handle, or `Esc` play the exit animation. Action buttons close immediately. Sheets without `onClose` (such as the under-one-minute prompt) require an explicit answer. `StaleSessionModal` only fades in and pops.
- On **Today**, a session card rises in on start while the page is open and slides out with `row-out` on stop (`useLeavingCards` holds stopped cards for 180ms with CSS `order`). The grid and routine below slide via `useFlip`. Initial load renders statically.
- Timers use `RollingDigits`: hour and minute digits roll; seconds do not.
- Category tiles sink to `scale(0.96)` during the 500ms long-press (`data-pressing`, unlayered CSS so it overrides `active:scale-*`), then vibrate. The progress strip scales on X over 600ms once per app open.
- Routine ticks draw a `.strike` line and `pop` the check mark; group `n/n` counters pop once when complete. Only items toggled while the page is open animate.
- Navigation indicators slide via `useIndicator`: the mobile top-edge bar, `Tabs` pill, and `SubTabs` pill. Active items carry `data-active`; initial placement and resizes jump.
- On **History**, picking another day in `DateStrip` staggers timeline blocks in 20ms apart (capped at the 8th block) within a 600ms window. Later realtime updates do not replay the animation.
