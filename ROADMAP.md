# TrayLine roadmap

M0–M3 and Stretch are complete. See [Release follow-ups](#release-follow-ups) for pre-freeze fixes and [M4](#m4--video-and-devpost) for the owner’s submission checklist.

## End goal

A polished, deployed, judge-ready TrayLine, submitted to Arbiter Hacks V1 by Dec 20, 2026, 9:00pm PT, with a real chance at the Rethinking Waste theme track.

The theme is the product: photograph leftover trays, estimate edible waste, recommend the next cook, and keep a ledger of waste and diversion.

## Definition of done

- A public demo URL loads the sample cafeteria with no API key. Capture, the tray reading, Today, Plan, and Ledger all work on a phone.
- Plan shows “Friday pizza leftovers were 22%. Cook two fewer pans.” on a fresh sample load, and a judge can reach that sentence in under 60 seconds.
- `npm test`, `npm run lint`, and `npm run build` pass.
- Empty, loading, and error states are real screens, not blank pages.
- No personal names, school names, ages, locations, or email addresses anywhere in the repo or the UI. Public credit is the handle Xirc only.
- The Devpost submission and the demo video are filed by the owner before the deadline. Those two tasks are owner-only.

## M0 — Public repo and Vercel deploy

**Dec 8, 2026.**

- [x] `vercel.json` builds with `npm run build`, outputs `dist`, and rewrites non-API routes to `index.html`.
  - Acceptance: the file matches the Deploy table in [README.md](README.md).
- [x] The public GitHub repo has the existing TrayLine history on `main`.
  - Acceptance: `main` includes this roadmap and the Xirc-authored project commits. Existing author and committer metadata is accepted.
- [x] A Vercel project is connected to that repo with the Vite preset, install `npm install`, build `npm run build`, output `dist`.
  - Acceptance: a production deployment succeeds. `OPENAI_API_KEY` is unset.
- [x] The deployed site serves the demo.
  - Acceptance: `/` shows the Sample data banner and **Log the Friday pizza sample**. `/api/status` returns `liveAnalysis: false` and does not include a key. A sample image under `/samples/` returns 200.

## M1 — Product polish

**Dec 9–11, 2026.** Mostly the mobile capture flow, the empty, loading, and error states, and the copy.

What already exists: `CapturePage` has camera capture and upload, a loading note, and an error note. `EmptyState` is used for an empty day, an empty ledger, an empty plan, and a missing tray. The phone layout uses a bottom nav and a header **Menu setup** link.

- [x] Capture offers **Take a photo** (`capture="environment"`) and **Upload a photo**.
  - Acceptance: both inputs are in `src/pages/CapturePage.tsx`.
- [x] Capture shows a loading state and an error message.
  - Acceptance: `LoadingNote` and `ErrorNote` render from that page.
- [x] Empty states exist for no trays on the selected date, no service days, an empty ledger, an empty plan, and an unknown tray id.
  - Acceptance: each of those screens renders `EmptyState` with a way back to capture or menu setup.
- [x] Phone pass on capture at about 390px wide.
  - Acceptance: **Take a photo**, **Log the Friday pizza sample**, and the sample cards sit above the bottom nav. The date field does not overflow the screen. No horizontal scroll on the page.
- [x] Failed photo reads name the next step.
  - Acceptance: an unreadable file, a file over the size limit, and a live analysis attempt with no key each show an error that points at the sample trays. The message can be cleared. Sample logging still works.
- [x] Copy pass on Capture, Today, Plan, Ledger, and Menu.
  - Acceptance: the five screens use the same kitchen words (tray, portion, pan, buffer, edible). No placeholder or developer notes remain in the UI.
- [x] Tray reading is usable on a phone without hunting for the formula.
  - Acceptance: after **Log the Friday pizza sample**, the photo, edible and inedible totals, and the pizza formula are on screen before a long scroll, at 390px wide.
  - Verified at 390 x 667 and 390 x 844. The photo, totals, and pizza formula fit above the bottom nav without scrolling.

## M2 — Demo story

**Dec 11–12, 2026.** A judge understands the Friday pizza story in under 60 seconds.

What already exists: `test/cookPlan.test.ts` locks the sentence “Friday pizza leftovers were 22%. Cook two fewer pans.” `CapturePage` has **Log the Friday pizza sample**. `Shell` shows the Sample data banner on every screen. Logging that sample adds a tray and can move the Friday average off 22%.

- [x] Fresh sample data produces the Friday pizza sentence.
  - Acceptance: `npm test` covers that headline for the seeded Fridays and a 14-pan, 8% buffer plan.
- [x] Capture has one obvious sample action for that story.
  - Acceptance: **Log the Friday pizza sample** is on the capture screen and opens a tray reading.
- [x] The sample label is on every screen.
  - Acceptance: `Shell` renders the Sample data banner for the seeded history.
- [x] A first-run path of three stops, with a visible next step on each.
  - Acceptance: from a fresh load, a person can go sample tray, then the formula, then the Plan sentence, using on-screen buttons only. No README required. A cold run of that path is under 60 seconds.
- [x] The 22% sentence stays intact until the judge has seen it.
  - Acceptance: opening the demo does not change the seeded Friday average before Plan is shown, or the UI states that logging another Friday tray will change the average and offers a way to view the plan first.

## M3 — Quality

**Dec 12–14, 2026.** Accessibility, performance, tests, and a clean console.

What already exists: focus-visible rings and `prefers-reduced-motion` in `src/styles.css`, a skip link, chart `aria-label`s, tray slider `aria-valuetext`, and 32 Vitest tests for estimation, the cook plan, the ledger, and vision parsing. Sample-card images in the capture grid use empty alt text because the title sits beside them.

- [x] Focus rings and reduced motion are styled.
  - Acceptance: `src/styles.css` contains `:focus-visible` and `prefers-reduced-motion`.
- [x] Keyboard pass.
  - Acceptance: from the skip link, a keyboard user can reach capture, log a sample tray, change a fill slider, and open Plan, Today, Ledger, and Menu without a pointer.
- [x] Contrast pass on the banner, waste numbers, and buttons.
  - Acceptance: text that carries meaning meets WCAG AA against its background, including the amber sample banner and the green nav state.
- [x] Alt text pass.
  - Acceptance: every informative image has a text alternative. Decorative images stay `alt=""` only when the adjacent text names the same tray.
- [x] Console is clean in demo mode.
  - Acceptance: Capture, Today, Plan, Ledger, Menu, and one tray reading load with no console errors or warnings, with no API key set.
- [x] Client bundle does not call the vision API host.
  - Acceptance: `npm run build` output contains no request URL for the vision provider. Live analysis remains a call to `/api/analyze`.
- [x] Tests cover any logic added in M1 or M2.
  - Acceptance: `npm test`, `npm run lint`, and `npm run build` pass. New branching in estimation, the cook plan, or the ledger has a test.

## Code freeze

**Dec 14, 2026.** The owner has finals Dec 15–18. During the freeze, agents ship only a fix for a broken demo, a broken build, or a broken deploy. No new features, no dependency upgrades, no visual redesigns.

## M4 — Video and Devpost

**Dec 19–20, 2026. Owner only. Not for agents.**

- [ ] Record the demo from [VIDEO_SCRIPT.md](VIDEO_SCRIPT.md) and upload it. Owner only.
- [ ] Submit the Devpost project using [SUBMISSION.md](SUBMISSION.md), including the theme paragraph and the AI disclosure. Owner only.
- [ ] Confirm the public demo URL is the one in the submission. Owner only.

## Stretch

Not required for the deadline. Pick these up only after M3 is done and the freeze has not started.

- [x] A one-tap “line ran out” mark so a later plan can recommend more food.
- [x] A known-weight reference tray to check the portion table against a scale.
- [x] A production screen where the cook records batches actually cooked.
- [x] Share-table pounds entered in the same pass as the scrap photos.
- [x] A print stylesheet review so the Plan page is usable on paper.

## Release follow-ups

- [x] Show saved batch counts in Plan even when no tray was logged.
  - Acceptance: The next matching weekday shows the latest recorded count and date, including zero, without changing the recommendation.

- [x] Keep Capture reachable after opening an invalid tray link.
  - Acceptance: If a malformed or missing tray ID reaches the app, it shows the missing-tray screen and its Back to capture action. Valid encoded IDs still work.

- [x] Bring the public README and recording guide up to date.
  - Acceptance: The README links the live demo, the draft describes shipped tools, and the rehearsed script closes on the original 22% result even after logging a sample.

- [x] Show when browser storage could not keep the latest tray data.
  - Acceptance: A full or blocked save shows a persistent warning and retry. A quota fallback says the readings were saved without uploaded photos.

- [x] Make seeded and additional share-table weights clear in Capture.
  - Acceptance: Dates with sample recovery show its weight separately. Entering, replacing, or clearing an additional entry leaves the sample record in place.

- [x] Cancel tray photo reads when the cook leaves Capture.
  - Acceptance: A pending response cannot save a tray or navigate after leaving Capture. A completed read and sample logging still work.

- [x] Keep missing tray readings out of waste estimates and trends.
  - Acceptance: An unsampled service keeps its date and meal count but shows no waste estimate. A logged zero counts as measured waste. Recovery and cook-down remain visible.

- [x] Make the cook plan’s leftover-buffer explanation read naturally.
  - Acceptance: Plan and the walkthrough introduce the selected buffer without an awkward article. The seeded 22% headline and arithmetic stay intact.

- [ ] Run TrayLine quality checks automatically in GitHub Actions.
  - Acceptance: A hosted pull-request check uses Node 22 and the lockfile and passes tests, lint, and production build without an application key. The same workflow also targets pushes to main.

## Not doing

- Accounts, student names, face photos, or a school directory.
- A database or any new paid service. Optional OpenAI vision stays server-side and off unless a key is set.
- Automatic increases to the cook plan.
- Rewriting git history inside a task PR.
- Force-pushing `cursor/trayline-waste-app-4183`.
