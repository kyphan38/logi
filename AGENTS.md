# Agent instructions (logi)

Workspace rules in `../AGENTS.md` also apply (small files, English in code, no em dash, no co-author, minimal UI copy).

## Code layout: keep files small
- A page keeps only layout; its parts go to `src/components/<page>/` and its state and
  actions to a hook (see `useTargetsDraft`, `useNowActions`). Generic hooks get their own
  file (`useTick`, `useToasts`).

## UI copy: as little as possible
- In-app guide pages are the exception to minimal UI copy (`src/app/(main)/guide/page.tsx`). Update it with every feature change.

## Map
- Types & time rules: `src/types/logi.ts` (`Activity` extends `HubLogiActivityDoc` from `src/shared/contracts/hub-today.ts` - `hub` `/api/today` reads `users/{uid}/activities` `logicalDate`, `status`, `category`).
- Data & pure logic: `src/lib/activities.ts`, `src/lib/activity-rules.ts`, `src/lib/targets.ts`, `src/lib/signals.ts`, `src/lib/balance.ts`.
- Screens & hooks: `src/app/(main)/now/page.tsx`, `src/app/page.tsx`, `src/hooks/useNowActions.ts`.
- AI & Functions: `src/app/api/{parse,insight}/route.ts`, mora sync & reminders in `functions/src/`.

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know
This version has breaking changes - APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.
This block is written and re-added by `next dev` - verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.
<!-- END:nextjs-agent-rules -->
