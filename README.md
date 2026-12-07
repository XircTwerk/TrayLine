# TrayLine

School cafeterias cook tomorrow from habit. Students send part of that food back on the tray, and the kitchen finds out when it is already in the trash.

TrayLine is a phone-friendly web app for the scrap station. An aide photographs a leftover tray. The app estimates edible waste by food category and turns the weekday pattern into a next-day cook plan, for example: “Friday pizza leftovers were 22%. Cook two fewer pans.” A ledger keeps pounds wasted and pounds diverted over time.

The theme is the product. There is no separate waste page bolted on. Capture, the kitchen board, the cook plan, and the ledger are all the same count.

## How a number is made

The reading does not guess ounces.

1. A vision model, or a pre-measured demo fixture, returns a **fill fraction** for each menu item: how much of one standard portion is still on the tray. An unopened milk carton is 1. Crumbs are near 0.
2. It also returns an **edible share** of that remainder. A whole slice is mostly edible. A banana peel or an apple core is not.
3. TrayLine multiplies. Gross ounces = fill fraction × the portion weight from the menu. Edible ounces = gross × edible share. Inedible ounces are the rest.
4. A service total assumes the photographed trays are a fair sample of the meals served. Per-meal ounces = ounces on the sample ÷ trays photographed. Service pounds = per-meal ounces × meals served ÷ 16.
5. The cook plan uses the leftover rate, which is the average fill fraction on trays where that item was present, pooled by weekday. Batches to cut = habitual batches × (leftover rate − buffer). The default buffer is 8%. The result rounds to a whole batch, and a tie at half a batch rounds toward cooking less. At least one batch stays on the plan.
6. Avoided weight assumes the batches not cooked would have come back at the same leftover rate. Cook-down already taken uses the same formula and is labeled as an estimate, not a scale weight.

Each line shows the formula, a confidence value, and a short note. Sliders on a tray let a person correct the fill fraction or the edible share. A corrected line is marked, and its confidence is set to 0.95.

The plan will not increase production. A line that runs out has to be recorded before the app should cook more. That limit is stated on the plan page.

## Demo mode

Demo mode is the default path and does not need an API key.

- Eight generated tray photographs live in `public/samples/`.
- Each photograph has a fixed reading. Logging one calls the demo vision provider, which ignores the pixels and returns that reading.
- Four weeks of fictional service history load on first visit: weekdays from Nov 9 through Dec 4, 2026, with no service on Nov 26. It is labeled **Sample data** on every screen.
- The seeded Fridays average a 22% pizza fill. With a habitual plan of 14 pans and an 8% buffer, the next Friday plan is exactly: “Friday pizza leftovers were 22%. Cook two fewer pans.”
- In that same history the kitchen already cooked 13 pizza pans on Dec 4. The ledger shows the estimated cook-down separately from food pulled at the share table or set aside for donation.

Live photos are a different path. They are sent to the server, which calls a vision model only when `OPENAI_API_KEY` is set. If the key is missing, the app says so and the sample trays still work. The app never invents a reading for a photo it did not measure.

## Tech stack

- TypeScript, React, and Vite
- A small client-side router and React context
- `localStorage` for the menu, trays, and ledger in this browser
- Pure functions for weight, cook-plan, and week rollups, covered by Vitest
- A `VisionProvider` interface with two implementations: `demo` and `openai`
- Vite middleware for `/api/status` and `/api/analyze` in local dev
- Vercel Node functions in `api/` for deploy
- No database and no account

The OpenAI key is read from the server environment only. It is not prefixed for the client bundle, and the status endpoint reports only whether a key is present.

## Run locally

Node 22 is enough.

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173. The sample cafeteria is already loaded.

Useful checks:

```bash
npm test
npm run lint
npm run typecheck
npm run build
npm run preview
```

To try a real photo, copy `.env.example` to `.env` and set `OPENAI_API_KEY`. Restart `npm run dev`. Optional: `OPENAI_VISION_MODEL` (default `gpt-4o-mini`). Do not commit `.env`.

## Deploy

The app is a static Vite build plus two serverless functions. Vercel’s hobby tier is enough. There is no database to pay for.

1. Import the repository into Vercel.
2. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.
3. Leave `OPENAI_API_KEY` unset if you only need the demo. Set it, and optionally `OPENAI_VISION_MODEL`, to enable live photos.
4. Deploy. `vercel.json` rewrites non-API routes to `index.html` and leaves `/api/*` on the functions.

`GET /api/status` returns `{ "liveAnalysis": false, "provider": "openai", "model": "gpt-4o-mini" }` when no key is configured. It does not return the key.

## What the sample ledger is showing

These figures are the fictional cafeteria, not a weighed kitchen.

On a five-day week the sample lands near **3.2 oz of edible tray waste per meal**, about **1.0 lb per student** for a student who ate every day. A single Friday in the sample is on the order of **65 lb** edible after scaling about 30 photographed trays up to a bit over 300 meals. Milk is the largest share by weight, because 20% of cartons come back full and a carton is 8 oz. Pizza at a 22% leftover rate is fewer pounds than the untouched Wednesday vegetables, which is why the plan can say “two fewer pans” and still flag a larger vegetable cut.

Share-table and donation pounds are logged recoveries. They are not also counted as tray waste. Cook-down pounds are estimated.

## Sample photographs

The files in `public/samples/` were generated for this demo. They are not photographs of a real cafeteria or of students. The same credit is in `public/samples/CREDITS.txt` and on the capture screen.

## Privacy

TrayLine does not ask for names, accounts, or a site. Photos taken in live mode are sent to the configured vision provider for that request and are stored, compressed, in this browser only. The demo photographs never leave the app. Do not aim the camera at faces. The product is the tray.
