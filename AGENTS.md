# Agent instructions (logi)

Workspace rules in `../AGENTS.md` also apply (small files, English in code, no em dash, no co-author, minimal UI copy).

## Code layout: keep files small
- A page keeps only layout; its parts go to `src/components/<page>/` and its state and
  actions to a hook (see `useTargetsDraft`, `useNowActions`). Generic hooks get their own
  file (`useTick`, `useToasts`).

## UI copy: as little as possible
- In-app guide pages are the exception to minimal UI copy (`src/app/(main)/guide/page.tsx`). Update it with every feature change.

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know
This version has breaking changes - APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.
This block is written and re-added by `next dev` - verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.
<!-- END:nextjs-agent-rules -->
