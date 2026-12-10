# TrayLine

By Xirc.

TrayLine is a cafeteria tray-waste cook planner for [Arbiter Hacks V1](https://arbiter-hacks-v1.devpost.com/), Theme track: Rethinking Waste. An aide at the scrap station photographs what students leave. The app estimates edible waste by food category and turns the weekday pattern into a next-day cook plan, for example: “Friday pizza leftovers were 22%. Cook two fewer pans.”

Project status and the milestone list are in [ROADMAP.md](ROADMAP.md).

## The problem

School cafeterias cook tomorrow from habit. The evidence of what was not eaten leaves on the tray, and by then the food is already waste. TrayLine measures that tray and changes the next cook.

## How it works

The reading does not guess ounces.

1. A vision model, or a pre-measured demo fixture, returns a **fill fraction** for each menu item: how much of one standard portion is still on the tray. An unopened milk carton is 1. Crumbs are near 0.
2. It also returns an **edible share** of that remainder. A whole slice is mostly edible. A banana peel or an apple core is not.
3. Gross ounces = fill fraction × the portion weight from the menu. Edible ounces = gross × edible share. Inedible ounces are the rest.
4. A service total treats the photographed trays as a fair sample of the meals served. Per-meal ounces = ounces on the sample ÷ trays photographed. Service pounds = per-meal ounces × meals served ÷ 16.
5. The cook plan uses the leftover rate: the average fill fraction on trays where that item was present, pooled by weekday. Batches to cut = habitual batches × (leftover rate − buffer). The default buffer is 8%. The result rounds to a whole batch. A tie at half a batch rounds toward cooking less. At least one batch stays on the plan.
6. Avoided weight assumes the batches not cooked would have come back at the same leftover rate. Cook-down already taken uses the same formula and is labeled as an estimate.

Each line shows the formula, a confidence value, and a note. Sliders on a tray correct the fill fraction or the edible share. A corrected line is marked, and its confidence is set to 0.95. On Today, use **What ran out?** to mark an item after service. Plan holds that item’s usual batch count for the next matching weekday and flags it for review. If you expect more demand, you can change the usual count in Menu setup.

## Kitchen tools

- In a tray reading, choose **Compare with a scale** and enter the net weight of the leftovers in ounces. Use the difference to review the portion weights in Menu setup.
- From Plan, choose **Record batches cooked** to enter actual counts by item and service date. Plan shows the last recorded count for the matching weekday. Ledger uses actual counts alongside tray readings to estimate waste avoided by cooking less.
- In Capture, open **Log share-table food** to enter the day’s total pounds set aside. On dates with sample recovery, Capture shows those sample pounds and asks only for additional weight. Ledger keeps these pounds separate from tray waste.
- Print the Plan page from your browser for a paper copy of the cook plan.

## Demo mode

Demo mode needs no API key.

- Eight generated tray photographs live in `public/samples/`.
- Each photograph has a fixed reading. The demo vision provider returns that reading and ignores the pixels.
- Four weeks of fictional service history load on first visit: weekdays from Nov 9 through Dec 4, 2026, with no service on Nov 26. Every screen says **Sample data**.
- The seeded Fridays average a 22% pizza fill. With 14 habitual pans and an 8% buffer, the next Friday plan is: “Friday pizza leftovers were 22%. Cook two fewer pans.”
- On Dec 4 the sample kitchen cooked 13 pizza pans. The ledger separates that estimated cook-down from food pulled at the share table or set aside for donation.

Live photos go to the server, which calls a vision model only when `OPENAI_API_KEY` is set. If the key is missing, the app says so and the sample trays still work. A photo without a reading is never given a made-up result.

## Quick start

Node 22 is enough.

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173. On Capture, choose **Start walkthrough** to see the sample photo, the pizza weight formula, and the Friday recommendation. You can also open `/demo` directly. The walkthrough uses the original sample cafeteria and leaves the browser’s ledger alone.

## Tests

GitHub Actions runs tests, lint, and the production build for pull requests into `main` and after merges. The workflow uses Node 22 and installs from `package-lock.json`.

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

## Deploy

Vercel, hobby tier. No database.

| Setting | Value |
| --- | --- |
| Framework preset | Vite |
| Install command | `npm install` |
| Build command | `npm run build` |
| Output directory | `dist` |

`vercel.json` sets that build and output, rewrites every non-API route to `index.html`, and leaves `/api/*` on the Node functions.

`OPENAI_API_KEY` is optional. Leave it unset and the demo still runs. Set it, and optionally `OPENAI_VISION_MODEL` (default `gpt-4o-mini`), only in the Vercel project environment. The key stays on the server. Do not use a `VITE_` name.

To try a real photo locally, copy `.env.example` to `.env`, set `OPENAI_API_KEY`, and restart `npm run dev`. Do not commit `.env`.

## Tech stack

- TypeScript, React, and Vite
- A small client-side router and React context
- `localStorage` for the menu, trays, and ledger in this browser
- Pure functions for weight, the cook plan, and week rollups, covered by Vitest
- A `VisionProvider` interface with `demo` and `openai` implementations
- Vite middleware for `/api/status` and `/api/analyze` in local development
- Vercel Node functions in `api/`
- No database and no account

## AI assistance

Cursor agents and OpenAI Codex helped build the application, write tests and documentation, and verify the demo. The sample tray photographs were generated for this demo and are credited in `public/samples/CREDITS.txt`. Optional live analysis calls OpenAI vision only when a server-side `OPENAI_API_KEY` is set.

## Sample photographs

The files in `public/samples/` were generated for this demo. They are not photographs of a real cafeteria or of students.

## Privacy

TrayLine does not ask for names, accounts, or a site. Photos taken in live mode are sent to the configured vision provider for that request and are stored, compressed, in this browser only. The demo photographs stay in the app. Do not aim the camera at faces.

## Project status

TrayLine is deployed on Vercel. The public demo starts with fictional service history and runs without an API key. [Open the live demo](https://trayline-rose.vercel.app/)

See [ROADMAP.md](ROADMAP.md) for the milestone checklists.
