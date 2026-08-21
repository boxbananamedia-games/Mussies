# PROGRESS

## Current phase
Phase 1 - Headless simulation. Status: building, BLOCKED ON A USER DECISION.
Plan approved 2026-08-20.
Order-of-work steps 1 (bootstrap), 2 (first runnable checkpoint), 3 (the
advertisement system), 4 (Marks, the Ledger, the foreseeability seasons) and
4b (money) are DONE. Step 4b was unplanned: the foreseeability seasons need
money to mean something, and two of section 2.4's propagation rules key on
householdPovertyYears, so it had to land before step 5.

Step 5 (genetics and propagation) is HELD at its approval gate. The eight
missing propagation rules are drafted in docs/PROPOSAL_propagation.md and
await the user. No propagation code is written and none should be until they
are approved: they are new causal claims, not a reading of the brief. Four
questions are listed at the end of that file. Presented to the user
2026-08-21; they left the machine before answering.

What Phase 1 still needs after step 5: lifecycle (birth and death exist
nowhere yet - sims carry ageTicks and that is all), then step 6, the 100 year
chronicle harness. Note that package.json already declares
"chronicle": "node test/harness-100y.js" and THAT FILE DOES NOT EXIST. The
harness is the Phase 1 gate the brief calls "the single most important
checkpoint in the build".

Phase 0 is closed enough to proceed. Its two open user decisions (hosting per
Finding 15, and dropping React 19 + TanStack Start) are deliberately NOT
blocking, because Phase 1 needs no host and no Higgsfield tool. Both must be
answered before Phase 2.

Phase 0 itself: runbook section 3 steps 3, 4 and 5 ran 2026-08-20 (session
f7fa96f0) with the connector confirmed live. Steps 1 and 2 are UNEXECUTABLE,
not deferred: the tools they name have been withdrawn from the connector. The
reconciliation report is amended with Findings 12 through 18.

## Done
- Phase 1 step 1, repo bootstrap, commit dbdab44. Local git repo on branch
  main, because no scaffold was handed to us (Finding 12). docs/BRIEF.md is the
  governing copy with CORRECTIONS FROM PHASE 0 prepended and the original
  following verbatim; the pristine originals stay at the repo root.
  .gitattributes normalises to LF so the sim core is byte-identical in Node and
  the browser.
- Phase 1 step 2, first runnable checkpoint, commit 8176b93. src/sim/rng.js,
  time.js, needs.js, world.js and test/dt-equivalence.test.js. 13 tests pass
  under "npm test". Equivalence is asserted across 15 dt sizes, fractional dt,
  a full Live day against a Passage day, and at the clamp floor. 20 years of
  Passage is 7300 steps and runs in single-digit milliseconds at this stage,
  which is what leaves room for acceptance criterion 5.
- Phase 1 step 3, the advertisement system. poses.js, interactions.js,
  objects.js, scoring.js, autonomy.js, and world.js reworked into a
  discrete-event loop. 22 tests pass. A sim left alone for three in-game days
  keeps every need off the floor across 42 interactions. Equivalence is now
  proven in its strong form: identical events at identical ticks in identical
  order across dt=1, dt=1440 and dt=97, including under object contention.
- Phase 1 step 4, Marks and the foreseeability seasons. marks.js and threats.js
  added; interactions gained cost and locked fields; the world loop now carries
  threat stages as boundaries. 45 tests pass. The brief's absolute rule ("no
  Mark without a prior tick where the player could see it coming") is asserted
  structurally against a full century, not just commented. Two defects were
  found by measuring rather than by reading, both fixed and both now covered by
  regression tests: see "Two step 4 defects" below.
- Phase 1 step 4b, money. economy.js added; interactions gained pays and
  minAge; a workplace object; upkeep charged monthly on a scheduled boundary.
  61 tests pass. The whole subsystem is an ADDITION, not a reading of the
  brief: see "Money" below and the section of the same name in docs/BRIEF.md.
- Phase 0 (partial): all four folder files read in full, including Skill.md.md.
  Reconciliation written and approved 2026-08-20 (11 findings), then amended
  the same day with Findings 12-18 after the research calls ran.
- Higgsfield connector verified live IN-SESSION before any other work:
  connected 1204ms, hasTools true, balance returned 5639.5 credits, plan
  "ultra". Log 2026-08-20T17-51-06-765Z.jsonl.
- Runbook section 3 step 3 (stack): done as far as possible. No scaffold
  exists to verify against. See Finding 15.
- Runbook section 3 step 4 (models): done. All six model IDs exist. Real
  parameter names captured. Two corrections found. Findings 13 and 14.
- Runbook section 3 step 5 (animation): done. Full 678-action catalog paged.
  All 26 claimed IDs verified exact. Locomotion clips identified. Findings 17
  and 18.
- Credit costs preflighted with get_cost (spends nothing): image 1.5, base
  rigged body 35, prop mesh 30, animation clip 8. Phase 7 projected at ~969
  credits, about 17 percent of balance. Finding 16.

## Key decisions made
- Stop and wait for Higgsfield rather than build Phase 1 locally or re-target
  the stack - user decision - 2026-08-20 (same as 2026-08-18). Superseded in
  part on 2026-08-20 when Phase 1 was approved to proceed: Phase 1 is headless,
  so it needs neither.
- Phase 1 language: plain ESM JavaScript, no build step - loads unchanged in
  Node and browser per brief section 2.6 - 2026-08-20. package.json exists only
  to declare "type": "module".
- 60 ticks per in-game hour; fridge.cook_meal corrected 180 -> 45 ticks -
  resolves the brief's undefined tick constant - 2026-08-20.
- Seeded PRNG everywhere; chronicles reproducible from seed - needed for
  tuning - 2026-08-20. Implemented with named substreams via rng.fork(label),
  so adding a die roll to one system cannot reshuffle another.
- dt-agnostic tickWorld(dt) is a hard constraint from line one, with a
  dt-equivalence test - otherwise acceptance criterion 5 fails - 2026-08-20.
  Implemented and under test as of commit 8176b93.
- game-studio skill (Skill.md.md) and its game-zip pipeline are NOT followed;
  the brief and runbook govern - user instruction - 2026-08-20. Moot in any
  case: its get_game_creation_instructions and deploy_game tools are gone too,
  exactly like the website ones. Finding 12.
- Use 3d_rigging and never image_to_3d for per-clip animation baking - 8
  credits versus 35 per clip - 2026-08-20. Finding 13.
- Local git repo lives in Mussies/ on branch main - no scaffold was handed to
  us, and this was in the approved Phase 1 manifest - 2026-08-20.
- Money comes from a work INTERACTION, not from the engine - user decision -
  2026-08-20. One object, one shift, no progression tree, so it stays inside
  section 12's exclusion of careers. Income is something a sim chooses inside
  the advertisement system.
- Money is owned PER PERSON and pooled by the household - user decision -
  2026-08-20. Spending draws from the actor, then the shared pot, then
  relatives. Individual ownership gives inheritance and dowry something real to
  move in Phase 5.

## Money: an invention, flagged as such
The brief requires money in six places (HUD string, illness cost, debt and
foreclosure, householdPovertyYears, property and jobs, dowry, wealth
thresholds) and specifies none of it. Section 12 also defers careers, removing
the earning side while keeping the spending side. So a model had to be chosen.
It was raised with the user and decided on 2026-08-20; the two decisions are
under "Key decisions made". Every constant is a tuning value, calibrated by
measurement, and all of it is documented in docs/BRIEF.md under "Money".

Tuning values: opening balance 12,480 (the brief's one literal number); shift 8
hours, pays 450, minimum age 18; upkeep 6,000 base plus 3,500 per member beyond
the first, charged monthly; poverty line one month's upkeep; savings target
three months'; doctor 800; settling debts 500; WAGE_URGENCY 25;
DEFUSE_URGENCY 120.

### Three findings from step 4b, do not rediscover these
1. POVERTY CANNOT COME FROM A MARK. The wage pull is a negative feedback
   controller: a sim works until the savings target is met, then stops. A Mark
   that makes a sim reluctant to work only makes them work later, and the
   controller still converges. Measured over 60 years: a healthy adult, a
   chronically ill one, a grieving one and a resentful one gave byte identical
   outcomes, 214 shifts a year and kr 16,030 left, every time. Poverty needs
   DEPENDENTS, people who consume upkeep and cannot work, which is why upkeep
   scales per member. Verified reachable: one adult with six young children
   passes 8 household poverty years, so the section 2.4 threshold works.
2. A MARK MUST BE ABLE TO REACH THE WORK DECISION. The pulls are additive, so
   trait_multiplier did not apply to them, and a Mark biasing "work" changed
   nothing: a chronically ill sim worked 3,308 shifts a decade against a
   healthy sim's 3,309. trait_multiplier now applies to the pulls too.
3. DEBT MUST BE EDGE TRIGGERED. Opening it on the state of being in the red
   gave 523 warnings and 88 foreclosures in 14 years. Clearing the latch at
   zero was not enough either, because a wage lifts the balance positive for an
   hour: still 44. The latch now releases only on recovery to the point of
   covering upkeep. Down to 2.

## Known problems
- BRIEF section 2.4's showcase sentence is NOT PRODUCIBLE by the seven rules
  the brief supplies. "Your grandmother's poverty made your father frugal,
  which made you resent him, and now your son will not call" needs three
  links; the table has one. poverty -> frugal and poverty -> resentful are
  siblings keyed on the same condition, so nothing transmits between
  generations at all. Proposed rules 8.1 and 8.2 close it. Do not rediscover
  this by reading the table and assuming it chains.
- TWO MARK TYPES ARE UNREACHABLE as shipped. `vigilant`'s only producer is the
  brief's rule 7, keyed on parentHas("addiction", 0.4), and there is no
  `addiction` Mark type anywhere in src/ or test/ - grep returns zero hits.
  `estranged_from_parent` has only the feud threat, which nothing opens until
  Phase 5, and the brief's self-perpetuating rule 5, which needs a parent who
  already has it. Neither can fire from a clean founding generation. Proposed
  rules 8.6 and 8.2 seed them.
- The `addiction` hole is a SYSTEMS gap, not a propagation one. grief and
  foreclosure both unlock drinks_cabinet.drink_alone, tagged `vice`, and
  nothing accumulates repeated use into anything. Closing it means a fourth
  threat with a foreseeable season, in the shape threats.js already enforces.
  Proposed as step 5c; the brief's rule 7 stays unfired until then.
- HARD BLOCKER, NEW 2026-08-20: the Higgsfield website and game pipeline no
  longer exists. get_website_creation_instructions,
  get_website_creation_bundle_file, list_website_categories, create_website,
  deploy_website, website_repo_access and the whole game family are all absent
  from the live tool list. The server states "Website Builder apps, games, and
  websites are temporarily unavailable. Do not retry legacy website tools." The
  get_workflow_instructions catalog has 13 workflows and none is a game or
  website. Changed between 18 and 19 Aug 2026 (server instruction length 4571
  -> 4454 chars). Finding 12.
  The connector itself is HEALTHY. Do not debug the connector for this.
- Consequence: runbook standing rule 4 (deploy_website after every change) and
  rule 5 (publish_website needs permission) both name tools that do not exist.
  There is currently no deploy path and no publish path at all.
- RUNBOOK section 4 step 5 (deploy the untouched scaffold once, to prove the
  pipeline before there is code to blame) COULD NOT BE DONE. There is no
  scaffold and no deploy tool. Recorded, not skipped silently. The same applies
  to standing rule 4 for every commit so far.
- Brief section 5 (audio) is unbuildable through Higgsfield. sonilo_music,
  mirelo_text_to_audio and inworld_text_to_speech all exist but are all marked
  "Game pipeline only", and generate_audio explicitly forbids using them
  standalone with no substitute for music or SFX. Narrator is partly
  recoverable via seed_audio. Phase 7 problem, not a Phase 1 problem.
  Finding 14.
- Brief section 9 contradicts a settled decision: React 19 + TanStack Start
  requires a build step, and we settled on plain ESM with no build step. These
  cannot both hold. Needs a user decision. Finding 15.
- wrangler login is NOT authenticated. Interactive, so the user must run it if
  we go the Cloudflare-direct route. Toolchain otherwise present: node
  v24.16.0, npm 11.13.0, git 2.54.0, wrangler 4.125.0.
- The animation library has no eating, cooking, reading, washing, desk-work or
  crying clip, and no idle-to-walk or walk-to-idle transition anywhere in 678
  actions. Three of the six needs have no matching animation. Handled by the
  pose-archetype indirection layer plus engine cross-fades, not by generation.
  Finding 18.
- Needs can touch zero mid-interaction, and that is section 2.2 as written:
  deltas apply on completion, so Energy falls throughout an 8 hour sleep and
  jumps to 75 on waking. Harmless in the simulation, but it will show on the
  HUD as an empty bar on a sleeping sim. Decision for the Phase 1 gate: accept
  it, or apply deltas continuously over an interaction's duration, which reads
  better and departs from the brief's wording.
- The world loop visits every sim at every event boundary, so cost grows with
  roughly the square of the household. A 7 sim, 40 year run took 41 seconds.
  Fine for a 2 family demo but worth remembering at Phase 5. The test suite
  shares one expensive fixture instead of rebuilding it, which took the suite
  from 119 seconds to 40.
- Claude.ai connectors only attach at session start, and a clean connect log no
  longer proves the pipeline is present. Verify the specific tool resolves.
- Eight plugin:engineering:* MCP servers sit unauthenticated every turn (noise,
  not a blocker).

## Deferred (not in demo, do not build)
- Everything in brief section 12, verbatim: careers with progression trees,
  create-a-character, pets, weather, seasons beyond a name label, multiple lots
  per family, skill trees, >20 objects, >3 ambitions, >6 needs, romance beyond
  marriage proposal, children beyond birth and inheritance.
- Child and elder body meshes (post-demo per section 4.2).
- Collision and Inheritance modes (section 7; demo ships modes 1 and 2).

## Corrections to BRIEF.md
Applied in full at the top of docs/BRIEF.md as CORRECTIONS FROM PHASE 0.
Summary:
- fridge.cook_meal duration_ticks: 180 -> 45 (tick = one in-game minute).
- Section 4.3 "Twelve clips cover thirty objects": the clip set is 34 (26
  verified + 4 locomotion + 4 substitutes) and the object cap is 20. Clip
  generation budget is 34 3d_rigging calls, 272 credits.
- Section 4.3 table: all 26 IDs verified correct, but it contains no _inplace
  clips. Engine-driven movement needs the _inplace variants or the character
  fights its own animation for position.
- Section 4.2 step 3: 3d_rigging and image_to_3d are NOT interchangeable.
  3d_rigging takes model_url, no media, 8 credits. Use it for clips.
- Section 5: inworld_text_to_speech takes voice (enum), not duration. duration
  is for sonilo_music and mirelo_text_to_audio only. And all three are
  game-pipeline-gated, so section 5 is currently unbuildable.
- Section 9: delivery mechanism withdrawn; D1/R2/DO are wrangler bindings not
  toggles; Three.js works with no build step via vendored ESM plus an import
  map (three@0.185.1).
- Section 3.2 "the mill": illustrative only; use a contemporary asset.
- Full list with evidence: docs/RECONCILIATION_phase0.md.

## Tuning values currently in use
- Need decay rates: brief section 2.1 starting points (Hunger 4.2, Energy 3.4,
  Hygiene 2.8, Bladder 5.0, Social 2.0, Comfort 3.0 per in-game hour). Live in
  src/sim/needs.js as DECAY_PER_HOUR; change both together.
- need_deficit_weight exponent: 2.5
- Ticks per in-game hour: 60
- PATH_COST_PER_TILE 0.1, TICKS_PER_TILE 1 (src/sim/scoring.js). New in step 3.

### Scoring experiment already run, do not repeat blind
Scoring the *collectable* delta instead of the advertised one was tried on
2026-08-20 and is WORSE. Needs clamp at 100, so shower.wash advertising +70 to
a sim at 90 really only pays +10, and discounting for that looked more honest.
Measured over three in-game days, one sim, seed "alive":
- brief's literal advertised_delta: 42 interactions. Distribution looks like a
  life: 11 toilet, 11 shower, 8 cooked meals, 6 sleeps, 5 calls.
- collectable delta: 97 interactions. Long restorative actions get crowded out,
  because discounting a big offer against a nearly-full need makes every small
  offer competitive. bed.sleep dropped to 1 while bed.nap rose to 10.
The brief's formula wins and is what ships. The open question it leaves is
whether ~4 showers a day is acceptable; that is a tuning call for the Phase 1
gate, not a code defect.

### Two step 4 defects, found by measuring a century
Both were invisible in the unit tests and only showed up in a 100 year trace.
Both now have regression tests.
1. The defuse pull was a MULTIPLIER. Seeing a doctor costs energy and pays
   little comfort, so its motive score is negative, and multiplying a negative
   by 8 pushed it further down the ranking. Result over 100 years: seven
   untreated illnesses, zero doctor visits, money untouched. The symptom season
   was a decorative countdown, exactly what the brief warns against. Fixed by
   making the defuse pull ADDITIVE (DEFUSE_URGENCY 45, scaled by stage), since
   wanting to fix a crisis is not a motive appetite and does not belong in the
   motive sum.
2. Mark effects were SUMMED over the whole Ledger. The Ledger is append-only by
   design, so a sim surviving eight untreated illnesses accumulated eight
   chronic_illness Marks whose motive_decay compounded to an Energy decay
   multiplier of 3.45. Fixed by folding effects once per Mark TYPE at the
   strongest current severity of that type. The Ledger still records all eight.

### Observations for the Phase 1 gate, not defects
- grief_unresolved at decay_rate 0.004 from severity 0.85 needs 162 years to
  reach its residue floor, longer than any life in the game. Within one
  lifetime grief does not measurably decay. Consistent with "nothing heals to
  zero", but it means decay_rate is close to inert for that Mark type.
- There is no income anywhere yet, because careers are deferred and property
  arrives in Phase 5. Money only ever falls. So debt, once opened, is currently
  a one way road, and a household's whole medical budget is its opening 12480.
  Measured: a household with 12480 defuses every illness across a century and
  never fails one; a household with 900 defuses the first and loses every one
  after that. That contrast is the brief's distinction between random
  punishment and foreseeable catastrophe working as intended, but the rich case
  never facing consequences is worth a look at the gate.
- The feud threat is defined with three named stages and a defuse, but nothing
  opens it. A feud needs a second family, which arrives in Phase 5. Wiring it
  to a fake antagonist would be worse than leaving it honest.

## Next session should start by
Reading this file, then docs/PROPOSAL_propagation.md in full, then
docs/BRIEF.md sections 2.3, 2.4 and 2.5. Run "npm test" first: 61 tests, all
green as of 2026-08-21, about 23 seconds. If dt-equivalence is red, fix the
system that broke it and never the tolerance.

Then ASK THE USER the four questions at the end of the proposal. Step 5 is at
an approval gate and the eight rules are design authoring - new Marks and new
causal claims - so they do not get invented in a commit. Do not start writing
propagation.js on assumed answers.

If and only if the rules are approved, step 5 order is: the childhood-history
record and the two audit boundaries, then lifecycle (birth and death, which
propagation has nothing to hang on without), then genetics per section 2.5,
then step 6, the chronicle harness at test/harness-100y.js.

Do NOT re-debug the Higgsfield connector: it is healthy, the pipeline tools are
simply withdrawn. Re-check by seeing whether
get_website_creation_instructions resolves; if it does, the pipeline is back
and the hosting decision gets easier.

Two decisions are still parked before Phase 2 and neither blocks Phase 1:
hosting (Finding 15) and React 19 + TanStack Start versus the settled
no-build-step ESM.
