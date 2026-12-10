# TrayLine submission notes

Draft copy for the Devpost listing. The product name is TrayLine. Public credit is the handle Xirc, with no real name, campus, or contact details.

## What it does

Cafeterias cook tomorrow from yesterday’s habit. The evidence of what students did not eat leaves on the tray, and by then the food is waste.

TrayLine is a phone web app for the scrap station. An aide photographs a tray. The app estimates leftovers by category, separates edible food from peel, core, and packaging, and converts that into weight using the kitchen’s own portion sizes. The kitchen board shows the day and the recent weeks. The next-day cook plan turns a weekday leftover rate into a batch change, in the kitchen’s own words: “Friday pizza leftovers were 22%. Cook two fewer pans.” A ledger tracks edible pounds and diverted pounds week over week, split into food recovered at the share table or for donation and food never cooked because production was cut.

It runs as a full demo with no API key. Bundled tray photographs have pre-measured readings, and four weeks of labeled sample history make the charts and the plan real enough to click through.

## How we built it

The client is TypeScript and React on Vite. The menu, trays, and ledger stay in `localStorage`, so a deploy is a static site plus two small functions and does not need a database.

Weight is not asked of the model. A `VisionProvider` interface returns a fill fraction, an edible share, and a confidence for each menu item. The demo provider returns a fixture for a known photograph. The OpenAI provider runs only on the server, reads `OPENAI_API_KEY` from the environment, and is never bundled into the client. TrayLine then does `fill × portion ounces`, and `that × edible share`.

The cook plan is deterministic. For each upcoming weekday it averages the fill fraction of that item, subtracts an 8% buffer, multiplies by the habitual batch count, and rounds to whole batches. Half a batch rounds toward cooking less. Recommendations under eight trays are withheld. Avoided pounds use the same rate, and the screen shows the arithmetic.

Tests cover the weight formula, the 22% → two pans case, the sample history that produces that sentence, week rollups, the short week, cook-down, and the vision response parser.

## Challenges we ran into

Vision models are better at naming food than at weighing it. Putting ounces in the model made the number impossible to audit. Keeping ounces in a portion table makes a wrong fill fraction obvious, and a slider can correct it without a second API call.

Edible and inedible are not the same problem. A banana peel is leftover mass and almost no edible waste. An unopened milk carton is the opposite, and because a carton is 8 oz it dominates a day that also has a dramatic-looking pizza slice. The board has to show rate and pounds, or the kitchen will chase the wrong tray.

Not every tray is photographed. Service totals are an extrapolation, and the screen says so. A short week also makes “pounds per student per week” drop even when each meal was the same, so the ledger keeps ounces per meal beside it.

The demo has to survive a hackathon network. Pre-measured photographs and a seeded ledger mean the story does not depend on a key, a quota, or a model having a good day.

## Kitchen tools

- Mark an item that ran out on Today. At the next matching cook, Plan holds the usual batch count and asks the cook to review whether to prepare more.
- Enter the net weight from a scale in a tray reading and compare it with TrayLine’s estimate. Use the difference to check the portion table.
- Record how many batches the kitchen actually cooked for each item and service date. Ledger uses those counts and the tray readings to estimate waste avoided.
- Log the day’s share-table pounds from Capture. Ledger lists it as recovered food and keeps it separate from tray waste.

## What's next

- A multi-site rollup that still stores no student identity.

## Theme

School kitchens waste cooked food because production is copied forward from habit. The unused portion shows up on the tray after the meal, when it can no longer be uncooked. TrayLine’s whole workflow is that measurement: category, edible share, portion weight, weekday rate, and a batch change the kitchen can cook tomorrow.

Whether it worked is a before-and-after on the same menu cycle, not a vibe. Run four weeks as a baseline with the camera and no cook changes, then four weeks in which the kitchen cooks the recommended batches. The primary measure is **pounds of edible tray waste per student per week**: average edible ounces on the photographed trays, times the service days that week, divided by 16, for a student who ate every day. Publish ounces per meal next to it so a short week is not counted as a win. The second measure is **pounds diverted**, split into food actually recovered (share table or donation) and edible pounds not cooked because production was cut.

The pilot succeeds if edible waste per student per week falls at least 15% from that kitchen’s own baseline, the recommended batches were actually cooked, and the entree did not run out. The sample cafeteria in the app is fictional. It illustrates the instrument: on its five-day weeks, edible waste sits near 3.2 oz per meal, about 1.0 lb per student. That number is not a field result. A real pilot would throw it out and use the kitchen’s own baseline.

## AI tools used

Disclose all of these.

- **Cursor agent, Grok 4.7.** Used to design and write the application, the estimation and cook-plan code, the tests, the docs, and this submission draft.
- **OpenAI Codex.** Helped develop and verify the app after the initial build, including accessibility and mobile improvements, deployment checks, tests, documentation, and the kitchen tools added after the first demo.
- **Cursor image generation.** Used to create the eight sample tray photographs in `public/samples/`. They are generated images, not stock photos and not a real cafeteria. Credited in the app, the README, and `public/samples/CREDITS.txt`.
- **OpenAI vision, optional at runtime.** `POST /api/analyze` calls the OpenAI chat completions API with a vision-capable model. The default model is `gpt-4o-mini`, overridable with `OPENAI_VISION_MODEL`. This runs only when an operator sets `OPENAI_API_KEY` on the server. The demo path does not call it. The key is not shipped to the browser.

No other model is called at runtime. The demo readings are hand-specified fixtures, not a cached model response.
