# Handoff: Wildlife Welfare Companion (Bunurong Wildlife Care)

Last updated 27 December 2026. For the next Claude Code session.

## What it is

- **Purpose:** a phone web app for wildlife carers and vets at Bunurong Wildlife Care (Inverloch, Victoria). It also covers Queensland.
- **What users do:** a vet or carer types or talks, sometimes leaving details out. The app writes a best-practice guide that other carers can follow, filling the gaps from checked sources. The user reviews it, then shares it.
- **Owner:** Ash (Ashley Pettit). His mum is a Bunurong carer.
- **Live site:** https://ashley-pettit.github.io/Vet-consult/care/
- **Beta site:** https://ashley-pettit.github.io/Vet-consult/care-beta/ (Settings has a Live/Beta switch; beta shows a Beta chip on the logo)
- **Claude artifact (single-file build):** https://claude.ai/artifact/Uusjv2zy1ZUN5KQGs3WyW2
- **Repo:** `Ashley-Pettit/Vet-consult`.
  - `main` is the older RSPCA "Consult Scribe" app, served at the site root.
  - `care-prod` is this app's live version, served at `/care/`.
  - `bunurong-wildlife` is this app's beta, served at `/care-beta/`. **All new changes go here.**

## Branches right now

| Branch | State |
|---|---|
| `care-prod` | **Live** (`/care/`). Only moves when Ash asks to promote beta. |
| `bunurong-wildlife` | **Beta** (`/care-beta/`). Day-to-day work lands here. |

**Promote beta to live (only when Ash asks):** `git push origin bunurong-wildlife:care-prod` (fast-forward), then run the workflow. A hotfix for live only: commit on `care-prod`, then cherry-pick it onto `bunurong-wildlife`.

Both copies share the same site, so settings, sign-in and drafts carry across when switching.

## How to ship (standing workflow after every change)

1. `npm run build`
2. If any prompt text in `src/note.js` (or anything else that feeds a prompt) changed, re-bake the examples. Skipping this doesn't break anything, but example runs go live (slow and costly) instead of instant.
   - `FRESH=1 PAR=8 BAKE_LOG=/tmp/bake-log.json npm run bake` (about 15 to 20 minutes; real AI calls through the proxy)
   - `npm run build && node scripts/qa/replay.mjs`: expect every line to start with `OK`. There are 82 lines, covering Vic and Qld. (Since December's prompt changes only 22 answer without a call: the MOP, For the vet and funding examples. The rest go live until the next re-bake.)
   - If replay already shows 82 `OK` lines with `calls=0`, the bake matches the prompts and doesn't need re-running.
3. Commit with the attribution lines. Push `bunurong-wildlife` (beta).
4. Deploy. Pushing the branch doesn't deploy: the workflow on `main` builds `care-prod` into `/care/` and `bunurong-wildlife` into `/care-beta/` (with `CHANNEL=beta`).
   - `gh workflow run "Test and deploy" -R Ashley-Pettit/Vet-consult --ref main`
   - Then `gh run watch <id> -R Ashley-Pettit/Vet-consult --exit-status`
5. Publish the artifact. Use the Artifact tool with `url` = the artifact link above and `file_path` = `dist-artifact/care-scribe.html`.
6. **End the update message with the beta link** (and the live link after a promotion).

### In a Claude Code cloud container

- Baking and `scripts/qa/run.mjs` need the proxy (`care-scribe-proxy.ashley-98e.workers.dev`), which the network policy has blocked before. It was reachable on 27 December 2026: a bare `curl` that answers `forbidden_origin` means it is. If it's blocked, ask Ash to add it under Allowed domains.
- The project's Playwright 1.48.2 looks for `chromium-1140`. Point it at the preinstalled browser before replay or e2e:
  `mkdir -p /opt/pw-browsers/chromium-1140/chrome-linux && ln -sf /opt/pw-browsers/chromium /opt/pw-browsers/chromium-1140/chrome-linux/chrome`

## Ash's standing preferences

- **Videos:** a wide preview (thumbnail and play button) that plays in place, in the app, with one tap. Never YouTube's own player up front (it sends people out to YouTube) and never a small link row on the website.

- **Testing:** run unit tests and the examples replay before shipping; skip the full Playwright end-to-end suite unless Ash asks for it (a quick targeted browser check is fine).

- **Pet birds in Queensland are the only non-wildlife topic,** and only for expert opinions. Their sources live in `src/sources-petbirds-qld.js` and are added to the opinion prompt only when it's about pet, aviary or backyard birds in Queensland. Never add them to the main library, care plans or other documents.
- **Expert opinions: never learn from them.** The documents a vet attaches and what they say are for that one opinion only. Never use real opinion inputs or outputs for baked examples, house-style examples (`template-examples.js`), QA scenarios, the plan library or memory. The app doesn't keep opinions in Recent, doesn't reuse their words for other documents, and clears their attachments when the vet changes tab. The proxy stores nothing.
- **Writing style:** Australian English, no em dashes, short ADHD-friendly bullets, plain and not AI-sounding. Fix first, explain briefly.
- **Updates:** give updates as you go (SendUserMessage) on long jobs.
- **Tests:** don't run the test suites unless he asks; the deploy workflow runs them anyway. When he asks for e2e, run them.
- **Accuracy beats speed.** Anything that speeds up the AI but lowers accuracy is a fail. Never change the models or model settings to get speed.
- **Generate on demand:** Word and PDF are built only when the user taps them, with a loader, never in advance.
- **No streaming UI.** He said no to it.
- **Videos:** each plan shows one "how to care for this animal" video. MOP plans show the same care video too.
  - Australian sources are preferred but not required.
  - Overseas videos carry a **bold** "From X: follow local advice from your vet or wildlife expert."
- **RSPCA material:** internal. It must not be learned from, quoted or shared. The "rspca" access code is not a security measure.
- **Secrets:** the Cloudflare token stays out of the repo. Ask Ash if you need it for `proxy/`.
- **Quiet nights:** if he says he's going to sleep, keep working quietly, with no notifications that beep his phone.

## Architecture in brief

### Optional link to the care register

Each Google Form submission adds one observation to a linked Google Sheet. Filter the sheet by admission ID and sort by observation time to read one animal's care history.

**Set up the register**

1. Create three required questions for the admission ID (short answer), observation date and time (Victoria local time), and care update (paragraph). Under **Responses**, link the form to a Google Sheet. In the spreadsheet settings, set the time zone to Melbourne.
2. Restrict the published form to authorised responders, collect verified email addresses, allow repeat submissions and turn off response summaries. Grant access to the response sheet separately to the people who manage the register. Responders can submit with form access alone.
3. Generate a prefilled responder link with the literal `CASE_ID` in the admission ID field. Share it privately. In each browser that will launch the form, save the link under **Settings → Standard → Printouts and app → Care register form**.

**Record an observation**

Choose **Log update in care register** from an open care plan, the care plan start screen or the daily log start screen. Enter the admission ID from the register. The app opens the form with that ID as its only prefilled value. Check the ID, enter the time the observation took place, type or dictate the update, then review and submit it. The response sheet records the submission time separately from the observation time.

To check a new setup, submit a clearly labelled fictional observation and confirm that one row arrives with the same admission ID and observation time. Sync runs one way, from Forms to Sheets. The historical Excel register and the cage QR chart have separate update workflows.

- **Build:** `scripts/build.mjs` (esbuild).
  - `dist/` is the ESM website with code-split chunks.
  - `dist-artifact/care-scribe.html` is one inline IIFE file for Claude.
  - `__NO_PDF__` is true for the artifact, so pdfmake is left out there and Claude falls back to Word.
- **AI:** `src/ai.js` calls the Cloudflare Worker proxy `care-scribe-proxy.ashley-98e.workers.dev`; the code is in `proxy/`.
  - Models: Sonnet 5.5 by default, Haiku for polish, Opus for media.
  - Prompt caching splits at `CACHE_SPLIT`.
  - `sendTail()` adds today's date and a speed line at send time, outside the bake key. It about halved thinking time with no quality loss.
- **Prompts:** all in `src/note.js`.
  - `buildCarePrompt` and the shared carer rules (around line 230 to 270).
  - Per-tab rules in the docs map: `intake`, `log`, `tovet`, `mop`, `funding`, `media`, `witness`.
  - `buildAmendPrompt` is the "Change plan" step.
- **Baked examples:** `src/baked-examples.js`, keyed by `bakeKey(prompt)` (`src/baked.js`).
  - Made by `scripts/bake-examples.mjs`.
  - Never hand-edit it, and never regenerate `src/template-examples.js` (the templates).
- **Checked knowledge:**
  - `src/species-*.js`: species points with sources.
  - `src/feeding-data.js`, `src/feeding.js`: the feed calculator, from Wombaroo charts.
  - `src/species-ranges.js`: normal ranges. `rangesForAnimal(id, state, context)` drops young rows for adults, early-fur rows for furred joeys, and joey-only vitals for adults, and keeps only the named species' row.
  - `src/sources-*.js`: the cited sources.
- **Videos:** `src/videos.js`. `CARE_VIDEOS` (by species group) and `CARE_CONDITIONS` (condition words, then video). Pick with `careVideoFor(group, context, tags)`.
- **Screens:** `src/app.js`.
  - The care plan renders in `renderCare`.
  - `leaveIt(c)` hides ranges and the tick sheet for "leave it in the wild" plans.
  - Fridge print: `printSheet` prints on desktop and gives a PDF on phones.
  - Share sheet: PDF first, then Word.
- **Printouts:** `src/word.js` builds one model, used by `src/word-docx.js` (Word) and `src/pdf.js` (PDF).
  - Word uses zero side margins with content indented, so the brand band runs edge to edge.

## Sharing, vet accounts, endorsement and prescriptions

- **Proxy (`proxy/`, worker `care-scribe-proxy`):** deploy with `npx wrangler deploy` from `proxy/` (needs Ash's Cloudflare token and his OK; it serves live and beta).
  - KV `SHARES` (care-shares): shared plans for short links (`#s=<id>`, read only) and vet review links (`#r=<id>.<key>`, editable with the key). Kept 90 days.
  - KV `USERS` (care-users): vet accounts (`u:`), sessions (`s:`, hashed tokens), failed sign-ins (`f:`), endorsement records (`e:`), prescription records (`rx:`).
  - Secret `ADMIN_KEY`: Ash sets it in the Cloudflare dashboard. Entered once in Settings > Admin > Vet accounts to approve vets and set new passwords.
- **Short links:** `shortPlanLink` stores the plan and falls back to the long `#p=` link if the proxy can't be reached (for example inside Claude).
- **Link previews (`src/share-cards.js`):** Messages, WhatsApp and Teams read a page's tags without running scripts, so every kind of link goes through its own small page ("koala-care-plan/", "summary-for-the-vet/"), made by `scripts/build.mjs`, with its own title, words and picture (`public/share/*.jpg`, 1200 x 630, made from the koala photo in `og.jpg`). It then opens the app. The page's name gives the animal group and the kind of document only; which plan it is stays after the `#`. QR codes keep the short address. The words sent with a link come from `linkWords`; `copyLink` also copies a named link for email and Word.
- **Endorsement (`src/endorse.js`):** only a signed-in vet the admin has approved, tapping Endorse. Never automatic. The server records each endorsement; the app looks it up, so a hand-typed one shows as unconfirmed. It comes off if the medications change (other edits keep it).
- **Vet review:** a carer taps "Ask a vet to review"; the vet edits and endorses that same stored plan; the carer's saved copy refreshes when opened.
- **Prescriptions (`src/rx.js`, `src/rx-docx.js`):** S4 and S8, one named animal, approved vets only (the server issues the number). Word only. Victorian rules: a printed script must be signed by the vet in their own handwriting, never pre-signed, so there is no signature image. S8 quantities and repeats in words and figures.
- **Settings:** three tabs. Standard (name, drugs, Home Screen until installed, handout style), Vet (vet account), Admin (app version, AI, vet approvals, testing and extras including Allow photos). The Carer/Vet switch is on the front screen: any vet can use vet mode without signing in; a vet account is only needed to endorse plans and write prescriptions.
- **Vet review, other parts:** endorsements fingerprint each part of the plan, so edits after endorsing are named ("Changed since it was endorsed: Feeding") without taking the endorsement off; only medicine changes do. Each side sees what the other changed ("Dr X changed: Housing"), with those sections marked. Vets can edit a plan's text directly (Edit text).
- **Medications section (every care plan except ready-made and leave-it plans):** carers get "Ask a vet about medications" (a review link). Vets get a draft for their review (`buildMedsDraftPrompt`): the medicines already stated, plus at most 4 options from the checked species drug points and sources, marked "Option for you to consider" with why; doses only where a source gives one, else "vet to decide". Drafted automatically for a vet's own wildlife plans; on demand otherwise. Quick typed changes (`buildMedsUpdatePrompt`) or "OK, use these". The draft never reaches the carer, the plan or a printout until accepted.
- **Startup order gotcha:** a refresh can redraw a care plan before the later parts of `app.js` have run, so helpers used by `renderCare`/`renderEndorse` must be function declarations, not `const` arrows (twice now: `savedEntry`, `medLine`). `tests/e2e/refresh.spec.js` catches it.
- **"Prescribed by Dr X"** only ever names a vet signed in to an approved account (`prescribed.signed`). Shelter staff use Vet mode too, so the name in Settings is never used for it. It comes off if the medicines are changed afterwards.
- **Test vet (beta only, NEVER live):** Settings > Admin > "Test vet account (beta only)". The toggle is compiled only into the beta build (`__BETA__`, from `CHANNEL=beta`); live and the Claude artifact don't contain it. The worker's `/auth/test` needs `TEST_VET = "on"`. Everything it makes says TEST (name, reg TEST-0000, script numbers TEST-…, a red "not a valid prescription" banner). Don't remove those markings or add the toggle to live builds.

## Linda's care plan changes, 27 December 2026

Asked for in her emails of 26 December. She reviews the wording, so check with Ash before undoing any of these.

- **Medications table (`src/meds-table.js`):** the same seven columns in the editor, on the plan and on printouts: Medication (mg, g etc), Quantity each time, Route (how it's given), How often, How many days, Vet (Y/N), Vet clinic. The route is picked and kept in its short form ("INJ SC") and shown to carers in words (`routeWords`: "Injection under the skin (subcut)"). An amount written after the name ("Panadol 1 mL") moves to Quantity word for word (`ownQty`), on older plans too. Route, How often and How many days are pick-lists ending in "Write". What's typed shows exactly as typed: no tips, no "as dispensed by the clinic".
  - The vet clinic is per medicine. An older plan's single clinic moves to the medicine it names, or to every medicine not marked N. Older tips move to Other care, so nothing typed is lost.
  - Entries that mean exactly the same as a choice become it ("by mouth" is Oral, "x 1 pd" is x1 a day). Anything else is left alone. "a day" is in the choices so x1 can't be read as one dose only.
  - The AI: `MED_TABLE_RULES` in `src/note.js`, plus `asSaid`, which strips added wording from AI replies whatever the prompt says. The care plan examples in `src/template-examples.js` were corrected by hand, as they were teaching the AI that wording: don't regenerate over them.
- **Title prompts (`src/animal-title.js`):** species, age, sex, name and weight at the top of Edit plan build the title ("Care plan - Koala - Adult - Male - Bruce - 7 kg"), kept with the plan as `about`. The plan shows what's still missing; printouts don't. Use `animalWords(c)`, not `c.animal`, wherever words pick guidance: an adult koala called Joey must not get joey temperatures.
- **Sources:** a wildlife plan shows one, the chosen state's code of practice (`codes` in `src/region.js`; Queensland koalas have their own). The wider library still grounds the plan (`c.sources` is kept), it just isn't listed.
- **Daily tick sheet (Word, PDF, fridge print):** no vet help or emergency boxes, no Initials row. The feeding chart keeps both. Word's blue double underlines came from double spaces it saw as grammar mistakes, so printouts are now marked "don't check" throughout.
- **Vet mode:** a "!" on the SOAP notes button explains S, O, A and P. The prescribing box ("Vet only area") is folded away unless a vet is signed in.
- **Checked with a live AI reply** on beta, 27 December (one koala plan, Carer, VIC): title, table, blanks and source were right. It wrote "Panadol (paracetamol)" for "Panadol", so `asSaid` now also takes the AI's extra names and reasons off a medicine's name, and keeps which product it is ("Metacam (cat)"). **Not tested:** the printout in Microsoft Word itself.

## Department records (Plans → Records)

- **What:** one row per animal in the layout of Bunurong's own record sheet (`BWC_2026 Records`, columns A to T), with the Victorian Department's codes (DEECA lookup tables) worked out from the names. Kept on the device only (`css.records` in localStorage); nothing goes to the proxy.
- **Where:** `src/records.js` (codes, checks, filling a record from a plan or intake record, Excel read and write, the paper form), `src/records-ui.js` (screen and editor), `src/records-data.js` (the code lists, taken from the lookup tables cached in Linda's workbook, December 2026), `src/records-form.js` (Linda's Department paper form, Word, as base64). All load only when Records opens.
- **In:** Import Excel (her workbook; codes are recalculated, so the broken link to her old lookup file doesn't matter), Add animal, or **Add to Department records** on a wildlife care plan or an intake record. Values read from the words are listed in the editor for checking; postcodes come from a 4-digit number or a short list of Bass Coast and South Gippsland places.
- **Out:** Excel (her layout, live VLOOKUP code columns with cached results, dropdowns, a To finish tab and the lookup tables inside), Paper form (her Word form filled in, for the shown records), Copy rows (tab-separated A to T for pasting into her sheet).
- **Version:** Settings → Admin shows the commit the build came from (`__BUILD__`, set in `scripts/build.mjs`).

## The quick check before a care plan, 27 December 2026

- **Flow (Ash's):** talk or type, Create care plan, a short form filled in by a fast AI call (Haiku, `QUICK_MODEL`), then the
  full plan. `createCarePlan` -> `fillCheck` -> `openCheck` -> `createChecked` -> `writePlan` in app.js; the rules, prompt
  and wording are in `src/plan-check.js`.
- **Nothing is written until every box has an answer:** species, age, sex, name, weight, condition, medicines (name,
  quantity, route, how often, how many days) and care needs. "Not known", "No name yet", "Not weighed", "No medications" and
  "Usual care for this animal" are answers. Species and condition have to be filled in; with a photo attached, the species
  can be "Work it out from the photo".
- **"Not known" from the AI only counts if the words say it** (`onlySaid`): in a live test it marked a joey "No name yet" when
  no name was mentioned, so nobody would have been asked. The same goes for "no medications".
- **What's confirmed is put into the plan by the app** (`withChecked`): the title details and the medicines, word for word.
  Not known is left blank there, and a blank quantity or route shows as "Not recorded".
- **Say the rest** adds to the dictation and fills the form again; anything already checked stays. If the fast call fails,
  the form opens blank with their words showing. The same words again reopen the form with no call. It's kept over a refresh.
- **Not covered:** a care plan made from finished SOAP notes, MOP plans and other documents. Try again (thumbs down) reuses the
  confirmed answers.
- **Common medicines (Linda):** one-tap buttons under the medicines, in the form and in Edit plan: `COMMON_MEDS` in
  `src/drugs.js`, then the person's own from Settings. Names only, never a dose, as the guidance leaves that to a vet.
  `sameMedicine` warns when one is on the list under two names (Panadol and paracetamol), on the plan, printouts and text.
- The two care plan examples have their forms written in `EXAMPLE_FORMS`, so opening one makes no AI call.
- The browser tests that make a care plan (`tests/e2e`) were written before this step and need to go through the form.
- **Links:** `?Bruce` after the page name is only for people to read (`nameTag` in `src/sharelink.js`). The preview card can't
  show it: that needs a page made by a server for each link.

## Front page examples and Settings > Updates, 27 December 2026

- Both live in `src/whats-new.js`. `HOME_EXAMPLES` is the six ready-made plans shown under Create care plan (care plans
  only, above the disclaimer); each `id` must be a plan in `src/library-plans.js`. The library itself still loads only
  when a plan is opened.
- `UPDATES` is the patch notes, newest first. **Add to it with every update people will notice.** The newest entry has no
  `version` (the screen shows the version they're on), so first put the last one's commit in. `go` names an entry in
  `GO_TO` (app.js): Settings closes, the screen opens and what changed is ringed.
- Go to shows changes on a made-up plan (`showCare(…, 'example')`), never on someone's own. It isn't kept in Recent
  unless it's changed. Vet-only changes switch to Vet and offer Switch back.

## Plans, Recent and the Back button, 27 December 2026

- **Who made it:** `stamps.by` is "vet" or "carer" (the Carer or Vet switch, or a signed-in vet), shown as a "Vet created" or "Carer created" pill in Plans and at the top of a plan. Things made before 27 December 2026 have none: never guess it. On something shared by someone else, "Vet created" shows only if that vet was signed in to an approved account (`stamps.signed`, `fromSomeoneElse`), as anyone can pick Vet.
- **What it is:** each row in Saved and Recent has a coloured label (`rowPills`): care plans green, SOAP notes blue, other documents brown. SOAP notes can't be saved yet, so they're only in Recent.
- **Autosave:** everything made goes to the top of Recent (12 kept, expert opinions never). Short of space, older things in Recent lose their photos and then go, before the newest does; something chosen with Save comes before all of Recent (`src/storage.js`). `css.last` is no longer written: it kept the newest twice. Two animals with the same title are both kept.
- **Back button (`src/trail.js`):** every screen and dialog is a step in the browser's history. "working" and "edit" give way to whatever comes next. Browsers skip steps added without a tap, so a plan opened from a link gets its home step at the first tap. The app's own Back buttons call `trail.back()`. Off inside Claude.
- **The editor:** Back, Plans and the logo keep what was typed (with Undo). Only Cancel drops it (also with Undo).
- **Vet only area:** the prescribing box is a marked-off panel under the medicines. The "!" on the SOAP notes button opens the S, O, A, P pop-up.
- **Privacy policy and How it works** were corrected to match what the app does (shared copies kept 90 days, vet accounts). **Ash to read the privacy wording before it goes live.**

## Created, edited and shared times

- **What:** every care plan, note, document, cage chart, Department record and progress note keeps when it was created and last edited; plans and documents also keep when they were shared. Shown under the title, in Plans (Saved, Recent, Records), on Word and PDF printouts and in copied text.
- **Where:** `src/stamps.js`. The times live inside the item as `stamps: { created, edited, shared }`, so they travel with share links. Stamp with `stampNew` when something is made, `stampEdited(after, before)` when it changes, `stampShared` when it's sent.
- **Rules:** never sent to the AI (`dropStamps` in the prompts, so baked examples still match). Never guessed: a plan saved before 15 December 2026 shows when it was saved until it's next edited. Closing the share sheet without sending doesn't count as shared.

## Ready-made plans (plan library)

- **What:** the book button in the header opens 30 standard care plans for 11 common Victorian natives (wombat, koala, Pacific black duck, eastern grey kangaroo, ringtail and brushtail possums, echidna, grey-headed flying-fox, magpie, tawny frogmouth, blue-tongue lizard), 2 to 4 per animal by stage and weight. They open instantly with no AI call.
- **Where:** `src/library-plans.js` (generated, loaded only when the library opens). Screens and logic: "ready-made plans" in `src/app.js`; text editing helpers `planToText` / `textToPlan` in `src/note.js`.
- **How they were made:** each plan's description is a scenario in `scripts/qa/scenarios.library.json`. `scripts/qa/sim.mjs` captures the app's own carer care plan prompt for each (so they're grounded in the same checked sources and Wombaroo charts), Claude (Opus) answers them, and `node scripts/library-build.mjs` writes the library. To add or change a plan: edit the scenario (and `META` in the build script), re-run those steps.
- **Admin:** Settings → "Plan library admin". An admin gets "Edit text" (one box per part) and their Change plan results update the library plan; "Reset to original" undoes it. **Edits are kept on that device only** (no database yet). Anyone else's Change plan makes a personal copy in Recent.
- **Limits:** Victorian guidance only (Queensland users see a note). Week numbers in the day-by-day plans are estimates tied to a stage ("around week 3 (fine fur appearing)"); worth a read by an experienced carer.

## Live QA harness (`scripts/qa/`)

- **`run.mjs`** runs realistic inputs through the built app against the real proxy, then saves on-screen text, screenshots, prompts, outputs and timings to `qa-out/<TAG>/` (gitignored).
  - `npm run build && SCEN=scenarios.example.json TAG=L1 PAR=3 node scripts/qa/run.mjs`
  - Scenario fields: `{id, role: "carer"|"vet", mode, region?: "vic"|"qld", text, change?}`.
    - Modes: `carer`, `intake`, `log`, `tovet`, `mop`, `funding`, `vet`, `polish`, `media`, `witness`.
    - `change` also tests the Change plan step.
  - `ONLY=id1,id2` runs a subset.
- **`replay.mjs`** checks that the baked examples answer without an AI call.
- **`sim.mjs`** is for when the proxy is blocked (cloud containers): it runs the scenarios through the built app and saves each prompt it sends to `qa-out/sim/prompts/`.
  - Answer each prompt with Claude on the model the app asked for (one subagent per prompt, reply saved to `qa-out/sim/replies/<key>.txt`), then run it again. Repeat until nothing is pending (a plan made from a note, or a Change, sends follow-up prompts).
  - `npm run build && SCEN=scenarios.vet.json node scripts/qa/sim.mjs`; results land in `qa-out/sim/out/`.
  - The replies come from Claude but not through the app's own settings, so treat them as close to live, not identical.
- **What to review in each output:**
  - accuracy against best practice;
  - nothing repeated across sections;
  - nothing invented;
  - the right video and ranges for the age;
  - easy to read on a phone.

## Open items

- **Small things seen in loop 10, not fixed:**
  - In the witness statement, the plain-words gloss of "pressure sores" still mentions a hard surface (a generic definition, so it was left).
- **Vet QA, 25 October (fixed in code, no re-bake needed):**
  - Brands the vet never said come out of notes and polish (`dropUnsaidBrands` in `src/drugs.js`). Prompts still carry the name as Claude wrote it (`asWritten` in `src/note.js`), so baked replies keep matching.
  - Adult wildlife vitals are flagged against `species-ranges.js` (`wildlifeRanges` in `src/clinical.js`).
  - "1 mL per 10 kg" doses get a total; the sum shows the rate only; wordy dose parts are split with semicolons in copied text.
  - "Early fur just coming through" keeps the lightly furred pouch rows.
  - The feed calculator says when the chart's milk stage differs from the vet's.
  - Findings that only repeat a vital are dropped; vets on phones don't get the photo banner.
- **Vet QA, 25 October (prompt changes, queued in `BACKLOG.md`):** they change bake keys, so do them where the proxy is reachable and re-bake.
- **AI cost and speed, 25 October:**
  - Follow-on drafts (the care plan after an intake, a vet's clinical notes for the discharge pack) are made only when asked for, with a loader, like Word and PDF (`exampleExtra` in `src/app.js`). Built-in examples still start theirs straight away (free).
  - Change plan / Change returns only the parts that changed; `mergeAmend` in `src/note.js` merges them (sections by heading). About 60% fewer output tokens per change in testing.
  - Sources in care plan and document prompts are trimmed to the general ones plus those for the animal named (`sourcesFor` in `src/app.js`): about 6,000 down to about 3,300 tokens. An animal it can't recognise still gets them all. **The built-in examples keep the full list so their baked replies match: remove that exception at the next re-bake.**
  - The website preconnects to the proxy while it loads.
  - Next re-bake, also move the fixed Australian drug list (about 4,500 tokens) before the cache split in `buildPrompt` and `buildCarerPlanPrompt`, keeping the vet's own drugs after it. It's the biggest fixed block still outside the cache.
  - **To check:** commit e59d1e3 said the proxy that accepts cached prompt blocks was "not yet deployed". If the live worker is older, the first call in every session is refused, retried without caching, and nothing is cached. Deploy `proxy/` with `npx wrangler deploy` (needs Ash's Cloudflare login) to be sure.
  - Looked at and left alone, for accuracy: the feeding rows and source key points (most of a care plan's prompt) are per animal and needed; trimming them by stage risks losing the row that applies.
- **Known and accepted:**
  - Koala MOP shows a koala feeding video (his choice).
  - Roof-possum MOP has no legal removal advice (no checked source).
  - Funding drafts repeat figures (normal for grants).
- **Backlog:** see `BACKLOG.md` (weight tracker, vet dose calculator, database and sign-in, reminders branch, Qld after-hours numbers, more Australian videos, bird feed charts).
