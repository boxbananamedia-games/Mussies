# PROGRESS

## Current phase
Phase 0 - Read and reconcile. Status: gate pending on two user decisions.
Runbook section 3 steps 3, 4 and 5 ran 2026-08-20 (session f7fa96f0) with the
connector confirmed live. Steps 1 and 2 are UNEXECUTABLE, not deferred: the
tools they name have been withdrawn from the connector. Reconciliation report
amended with Findings 12 through 18. Phase 1 plan presented, awaiting approval.

## Done
- Phase 0 (partial): all four folder files read in full, including Skill.md.md.
  Reconciliation written and approved 2026-08-20 (11 findings), then amended
  the same day with Findings 12-18 after the research calls ran.
- Higgsfield connector verified live IN-SESSION before any other work:
  connected 1204ms, hasTools true, `balance` returned 5639.5 credits, plan
  `ultra`. Log 2026-08-20T17-51-06-765Z.jsonl.
- Runbook section 3 step 3 (stack): done as far as possible. No scaffold
  exists to verify against. See Finding 15.
- Runbook section 3 step 4 (models): done. All six model IDs exist. Real
  parameter names captured. Two corrections found. Findings 13 and 14.
- Runbook section 3 step 5 (animation): done. Full 678-action catalog paged.
  All 26 claimed IDs verified exact. Locomotion clips identified. Findings 17
  and 18.
- Credit costs preflighted with `get_cost` (spends nothing): image 1.5, base
  rigged body 35, prop mesh 30, animation clip 8. Phase 7 projected at ~969
  credits, about 17 percent of balance. Finding 16.

## Key decisions made
- Stop and wait for Higgsfield rather than build Phase 1 locally or re-target
  the stack - user decision - 2026-08-20 (same as 2026-08-18).
- Phase 1 language: plain ESM JavaScript, no build step - loads unchanged in
  Node and browser per brief section 2.6 - 2026-08-20.
- 60 ticks per in-game hour; `fridge.cook_meal` corrected 180 -> 45 ticks -
  resolves the brief's undefined tick constant - 2026-08-20.
- Seeded PRNG everywhere; chronicles reproducible from seed - needed for
  tuning - 2026-08-20.
- dt-agnostic `tickWorld(dt)` is a hard constraint from line one, with a
  dt-equivalence test - otherwise acceptance criterion 5 fails - 2026-08-20.
- game-studio skill (Skill.md.md) and its game-zip pipeline are NOT followed;
  the brief and runbook govern - user instruction - 2026-08-20. Now moot in
  any case: its `get_game_creation_instructions` / `deploy_game` tools are
  gone too, exactly like the website ones. Finding 12.
- Use `3d_rigging` and never `image_to_3d` for per-clip animation baking -
  8 credits versus 35 per clip - 2026-08-20. Finding 13.

## Known problems
- HARD BLOCKER, NEW 2026-08-20: the Higgsfield website and game pipeline no
  longer exists. `get_website_creation_instructions`,
  `get_website_creation_bundle_file`, `list_website_categories`,
  `create_website`, `deploy_website`, `website_repo_access` and the whole
  `*_game` family are all absent from the live tool list. The server states
  "Website Builder apps, games, and websites are temporarily unavailable. Do
  not retry legacy website tools." The `get_workflow_instructions` catalog has
  13 workflows and none is a game or website. Changed between 18 and 19 Aug
  2026 (server instruction length 4571 -> 4454 chars). Finding 12.
  The connector itself is HEALTHY. Do not debug the connector for this.
- Consequence: runbook standing rule 4 (`deploy_website` after every change)
  and rule 5 (`publish_website` needs permission) both name tools that do not
  exist. There is currently no deploy path and no publish path at all.
- Brief section 5 (audio) is unbuildable through Higgsfield. `sonilo_music`,
  `mirelo_text_to_audio` and `inworld_text_to_speech` all exist but are all
  marked "Game pipeline only", and `generate_audio` explicitly forbids using
  them standalone with no substitute for music or SFX. Narrator is partly
  recoverable via `seed_audio`. Phase 7 problem, not a Phase 1 problem.
  Finding 14.
- Brief section 9 contradicts a settled decision: React 19 + TanStack Start
  requires a build step, and we settled on plain ESM with no build step.
  These cannot both hold. Needs a user decision. Finding 15.
- `wrangler login` is NOT authenticated. Interactive, so the user must run it
  if we go the Cloudflare-direct route. Toolchain otherwise present: node
  v24.16.0, npm 11.13.0, git 2.54.0, wrangler 4.125.0.
- The animation library has no eating, cooking, reading, washing, desk-work or
  crying clip, and no idle-to-walk or walk-to-idle transition anywhere in 678
  actions. Three of the six needs have no matching animation. Handled by the
  pose-archetype indirection layer plus engine cross-fades, not by generation.
  Finding 18.
- Claude.ai connectors only attach at session start, and a clean connect log
  no longer proves the pipeline is present. Verify the specific tool resolves.
- Eight plugin:engineering:* MCP servers sit unauthenticated every turn
  (noise, not a blocker).

## Deferred (not in demo, do not build)
- Everything in brief section 12, verbatim: careers with progression trees,
  create-a-character, pets, weather, seasons beyond a name label, multiple
  lots per family, skill trees, >20 objects, >3 ambitions, >6 needs, romance
  beyond marriage proposal, children beyond birth and inheritance.
- Child and elder body meshes (post-demo per section 4.2).
- Collision and Inheritance modes (section 7; demo ships modes 1 and 2).

## Corrections to BRIEF.md
- `fridge.cook_meal` duration_ticks: 180 -> 45 (tick = one in-game minute).
- Section 4.3 "Twelve clips cover thirty objects": the clip set is 34 (26
  verified + 4 locomotion + 4 substitutes) and the object cap is 20. Clip
  generation budget is 34 `3d_rigging` calls, 272 credits.
- Section 4.3 table: all 26 IDs verified correct, but it contains no
  `_inplace` clips. Engine-driven movement needs the `_inplace` variants or
  the character fights its own animation for position.
- Section 4.2 step 3: `3d_rigging` and `image_to_3d` are NOT interchangeable.
  `3d_rigging` takes `model_url`, no media, 8 credits. Use it for clips.
- Section 5: `inworld_text_to_speech` takes `voice` (enum), not `duration`.
  `duration` is for `sonilo_music` and `mirelo_text_to_audio` only. And all
  three are game-pipeline-gated, so section 5 is currently unbuildable.
- Section 9: delivery mechanism withdrawn; D1/R2/DO are wrangler bindings not
  toggles; Three.js works with no build step via vendored ESM plus an import
  map (`three@0.185.1`).
- Section 3.2 "the mill": illustrative only; use a contemporary asset.
- Full list with evidence: RECONCILIATION_phase0.md.

## Tuning values currently in use
- Need decay rates: brief section 2.1 starting points (Hunger 4.2, Energy 3.4,
  Hygiene 2.8, Bladder 5.0, Social 2.0, Comfort 3.0 per in-game hour)
- need_deficit_weight exponent: 2.5
- Ticks per in-game hour: 60

## Next session should start by
Reading this file and RECONCILIATION_phase0.md including the AMENDMENT
section, then checking whether the two Phase 0 user decisions have been made:
(1) hosting and delivery per Finding 15, (2) drop React 19 + TanStack Start in
favour of plain ESM per Finding 15. If Phase 1 was approved, note it needs no
host and no Higgsfield tool, so it can proceed regardless of the blocker. Do
NOT re-debug the Higgsfield connector: it is healthy, the pipeline tools are
simply withdrawn. Re-check by seeing whether
`get_website_creation_instructions` resolves; if it does, the pipeline is back.
