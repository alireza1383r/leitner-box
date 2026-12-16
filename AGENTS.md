# Development Guidelines & Agent Rules

## Project Commands
- Start dev server: `pnpm dev`
- Type-check: `pnpm exec tsc --noEmit`
- Lint: `pnpm lint`
- Production build: `pnpm build`

## Architecture & Coding Rules
- **Strict Separation of Logic and UI:** Keep Leitner scheduling (`src/logic/leitner.ts`), Cloze parsing/diffing (`src/logic/cloze.ts`), and `LocalStorage`/JSON validation (`src/logic/storage.ts`) completely independent of React as pure TypeScript functions.
- **Strict TypeScript:** Never use `as` or `any` or `@ts-ignore`. Treat data from `LocalStorage` and imported JSON files as `unknown` and validate with explicit type guards.
- **State Management:** Keep form and session state local to the component or its nearest common parent. Never overwrite the source card list with search/filter results—derive filtered views instead.
- **Minimal Dependencies:** Do not add new packages without a clear need. Any added library must be justified in the final report.
- **No Moving the Goalposts:** Never modify the Leitner transition table, interval rules, or validation checks just to make a test pass.

## Recurring Mistakes & Pitfalls to Avoid
- **Timer Cleanup:** Always clear `setInterval` / `setTimeout` inside the `useEffect` cleanup function to prevent leaked timers and erratic countdowns.
- **Duplicate Submissions (Timed Mode):** Guard against double-recording an answer when a quick user click races with the 15-second timeout.
- **Tab-Switch Timer Drift:** Do not rely solely on decrementing a counter every second (browsers throttle background tabs). Compute remaining time from `Date.now()` against a deadline timestamp.
- **Corrupted Storage / Imports:** Never assume `LocalStorage` or uploaded JSON is well-formed. Handle invalid JSON, missing fields (e.g., missing box number), and out-of-range values gracefully without crashing or corrupting existing data.
- **Cloze Editing State Loss:** When editing a Cloze card's text, preserve box numbers and next-review timestamps for unchanged blanks; only create cards for newly added blanks and remove deleted ones.