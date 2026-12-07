# Agent instructions

TrayLine is a cafeteria tray-waste cook planner. Read [README.md](README.md) and [ROADMAP.md](ROADMAP.md) before changing code. Public credit is the handle Xirc only.

## Setup

Node 22.

```bash
npm install
npm test
npm run lint
npm run build
```

`npm run dev` serves the app at http://127.0.0.1:5173. Demo mode needs no API key. The sample cafeteria loads on first visit.

## Architecture

| Path | Role |
| --- | --- |
| `src/pages/CapturePage.tsx` | Camera, upload, and sample-tray logging |
| `src/pages/TrayPage.tsx` | Per-tray breakdown, formula, and correction sliders |
| `src/pages/DashboardPage.tsx` | Daily kitchen board and charts |
| `src/pages/PlanPage.tsx` | Next-day cook plan and reasoning |
| `src/pages/LedgerPage.tsx` | Waste and diversion by week |
| `src/pages/MenuPage.tsx` | Portion sizes, weekday batches, restore and clear |
| `src/components/Shell.tsx` | Nav and the Sample data banner |
| `src/components/States.tsx` | Empty, loading, and error states |
| `src/components/Charts.tsx` | Day, trend, and diversion charts |
| `src/store.tsx` | React state and `localStorage` updates |
| `src/router.tsx` | Client routes |
| `src/lib/estimation.ts` | Fill fraction × portion weight, edible split, extrapolation |
| `src/lib/cookPlan.ts` | Weekday leftover rate and batch cut |
| `src/lib/ledger.ts` | Day and week rollups, cook-down estimate |
| `src/lib/seed.ts` | Fictional four-week history |
| `src/lib/demoPhotos.ts` | Pre-measured readings for the eight sample photos |
| `src/lib/vision/provider.ts` | `VisionProvider` and the demo provider |
| `src/lib/vision/openai.ts` | Server-side OpenAI vision provider |
| `src/lib/vision/parse.ts` | Vision JSON parsing and clamping |
| `server/http.ts` | `/api/status` and `/api/analyze` handlers |
| `api/status.ts`, `api/analyze.ts` | Vercel function entry points |
| `vite.config.ts` | Dev and preview middleware for those API routes |
| `public/samples/` | Generated tray photographs and `CREDITS.txt` |
| `test/` | Vitest coverage for estimation, the cook plan, the ledger, and vision parsing |

Weight stays in `estimation.ts`. The model returns fractions. The menu supplies ounces.

## Workflow

1. Open [ROADMAP.md](ROADMAP.md). During the code freeze (Dec 14–18, 2026), stop unless the demo, the build, or the deploy is broken.
2. Take the first unchecked task in the current milestone. One branch and one pull request per task.
3. Keep the change small enough to review in one sitting.
4. Add or update tests when the task changes estimation, the cook plan, the ledger, or vision parsing.
5. `npm test`, `npm run lint`, and `npm run build` all pass before you open the pull request.
6. In that same pull request, mark the task `[x]` in `ROADMAP.md` only after its acceptance criteria are true.
7. Leave M4 unchecked. Those tasks are owner-only.

## Hard rules

- Never commit or print secrets. `.env` stays untracked.
- `OPENAI_API_KEY` is read on the server only. Do not use a `VITE_` prefix. The client calls `/api/analyze` and `/api/status`.
- Demo mode must keep working with no key. Sample trays use `createDemoProvider` and the fixtures in `src/lib/demoPhotos.ts`.
- Do not add real personal info: names, a school, an age, a location, or an email address. Credit only the handle Xirc. Do not put an email address in the tree.
- Do not add a paid service or a database.
- Do not change the build command or output directory in `vercel.json` unless the pull request explains why.
- Do not force-push `cursor/trayline-waste-app-4183`.
- Do not rewrite published git history.

## Definition of done for a pull request

- [ ] The roadmap task’s acceptance criteria are true.
- [ ] The task is marked `[x]` in `ROADMAP.md` in this pull request.
- [ ] `npm test`, `npm run lint`, and `npm run build` pass.
- [ ] New branching in estimation, the cook plan, the ledger, or vision parsing has a test.
- [ ] Demo mode still runs with no API key.
- [ ] No secret, personal name, school, age, location, or email address was added.
- [ ] The diff does not include unrelated refactors.
