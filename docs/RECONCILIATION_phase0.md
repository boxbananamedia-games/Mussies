# PHASE 0 RECONCILIATION REPORT - THE LONG LINE

Written 2026-08-20. This is the durable Phase 0 artifact required by
RUNBOOK_the_long_line.md section 3. It records every difference found between
the brief and reality, with a recommendation for each. At repo bootstrap this
content becomes the `## CORRECTIONS FROM PHASE 0` section of `docs/BRIEF.md`
per runbook section 4 step 2.

Status: Phase 0 steps 1-5 RAN 2026-08-20 (session f7fa96f0), with the
Higgsfield connector confirmed live in-session. Steps 3, 4 and 5 completed.
Steps 1 and 2 could NOT complete, because the tools they name no longer exist
on the connector. The AMENDMENT section at the foot of this file supersedes
Findings 2, 6, 7 and 8 and adds Findings 12 through 18. Read the amendment
before acting on anything above it.

---

## FINDING 1 - The Higgsfield blocker: duplicate connector, one dead. FIXED.

Higgsfield is a claude.ai connector proxied through mcp-proxy.anthropic.com,
not a local MCP server. Nothing lives on disk except connection logs under
`AppData\Local\claude-cli-nodejs\Cache\C--Users-Alexander-Documents-Games\`.

Those logs showed TWO connectors registered under the same display name:

- Connector A (`mcpsrv_014J2cS3V9Kg9Ea4wqQ3adDc`, earlier
  `mcpsrv_019gYhDYcW6qXRAj9kEfy8Zt`): connected successfully every time,
  1.2-1.4s, "Higgsfield AI" 1.0.0, hasTools: true.
- Connector B (`mcpsrv_01BkbdjAtKiBkCh2bQ3feiVW`): failed every attempt on
  2026-08-18 and 2026-08-19 with `mcp_endpoint_not_found` ("No MCP endpoint
  was found at the URL provided"). It belonged to a second account.

**Resolution 2026-08-20: the user disconnected the broken connector on the
other account.** Verified in log `2026-08-20T04-34-30-765Z.jsonl`: Connector A
connected in 1282ms, and the dead connector logged no attempt at all. One
healthy connector remains.

**Gate for Phase 0 proper: `get_website_creation_instructions` resolves in the
session.** If it does not, check claude.ai Settings > Connectors before
debugging anything local, and check the log directory above for the error.

**Addendum 2026-08-20 (session 4b5b25e9): the gate failed again, for a THIRD
reason distinct from the duplicate connector.** The session was
non-interactive, and no claude.ai connector attached to it at all: the log
directories show zero connection attempts this session for ANY
mcp-logs-claude-ai-* server, while non-claude.ai servers (playwright, vercel,
plugin-engineering-*) logged attempts at session start (04:52:50). The
connector itself remains healthy (04:34 attempt: connected 1282ms, hasTools).
Diagnostic rule: no fresh Higgsfield log at session start means the session
mode is the problem; a fresh log with an error means the connector is. Phase
0 steps 1-5 require an interactive Claude Code session.

## FINDING 2 - The connector exposes the full website pipeline. SUPERSEDED by Finding 12: it no longer does.

Recovered from past session transcripts: 60+ tools under the
`mcp__claude_ai_Higgsfield__` prefix, including everything Phase 0 and brief
section 9 require:

- Research: `get_website_creation_instructions`,
  `get_website_creation_bundle_file`, `list_website_categories`,
  `models_explore`, `animation_actions`
- Scaffold/deploy: `create_website`, `deploy_website`, `publish_website`,
  `list_websites`, `rename_website`, `website_repo_access`
- Workspace: `list_workspaces`, `select_workspace`
- Assets: `generate_image`, `generate_image_batch`, `generate_3d`,
  `generate_audio`, `generate_audio_batch`
- Job control: `job_status`, `jobs_wait`, `job_display`, `balance`

`balance` exists, so runbook section 6 credit estimates can be checked against
a real number. The brief was written against a real tool surface; section 9 is
verifiable, not speculative.

## FINDING 3 - Passage mode needs dt-agnostic ticking or criterion 5 fails

Acceptance criterion 5: 20 in-game years in under 10 seconds. At one tick per
in-game minute that is 20 x 365 x 1440 = 10,512,000 ticks, roughly 10x over
budget for a tick that scores every advertisement for every sim.

The brief's own signature `tickWorld(dt)` (section 2.6) is the fix: Passage
passes a coarse dt (one hour or one day), Live passes a fine one. Same
function, no mode branch, 20 years at one tick per day is 7,300 ticks.

**Hard architectural constraint for Phase 1:** every system integrates over
dt from the first line. Need decay multiplies by dt; Mark severity is computed
analytically per section 2.3: `max(residue_floor, severity - decay_rate *
years_elapsed)`. Write a dt-equivalence test: one coarse step lands in the
same state (within tolerance) as many fine steps. Cheap now, near-impossible
to retrofit.

## FINDING 4 - Tick duration was undefined. DECIDED by user 2026-08-20

The brief fixes one in-game day at 6 real minutes (section 2.6) and gives
`fridge.cook_meal` `duration_ticks: 180` (section 2.2), but never defines
ticks per in-game hour.

**Decision: 60 ticks per in-game hour.** One tick = one in-game minute, 1,440
ticks per in-game day, 4 ticks per real second in Live mode.
**Correction to the brief: `fridge.cook_meal` duration_ticks 180 -> 45** (a
45-minute meal, not a 3-hour one).

## FINDING 5 - Propagation table: 15 rules specified, 7 supplied

Section 2.4 says "Fifteen rules is plenty" and lists seven. The missing eight
are design authoring (new Marks, new causal claims). Process: draft eight
candidates and present for user approval before they ship. Do not invent
family trauma unilaterally.

## FINDING 6 - Pose table internally inconsistent; clip budget is 26, not 12. RESOLVED and revised by Findings 17 and 18: clip budget is 34.

Section 4.3 prose says "Twelve clips cover thirty objects" but its own table
lists 25 archetypes / 26 clip IDs, and the demo object cap is 20 (section 12).
Cost impact: section 4.2 step 3 needs one `generate_3d` call per clip, so the
character clip set is 26 generations, not 12. Budget Phase 7 accordingly.

Still unverified (requires `animation_actions` in Phase 0 proper): the listed
IDs themselves, pagination past item 60 of 157, and the entire `WalkAndRun`
group. Locomotion clips are unknown and Phase 2 needs them.

Mitigation: address clips only through the pose archetype indirection layer so
the table can be corrected without touching gameplay code.

## FINDING 7 - Model IDs unverified. RESOLVED by Findings 13 and 14: all six exist, two corrections.

`nano_banana_2`, `image_to_3d`, `3d_rigging`, `sonilo_music`,
`mirelo_text_to_audio`, `inworld_text_to_speech`. Confirm existence and
parameter names via `models_explore` in Phase 0 proper before any generation.

## FINDING 8 - Stack (brief section 9) is unverified; do not re-target. CORRECTED by Finding 15: there is no scaffold to verify against.

Section 9 wants React 19 + TanStack Start on a Cloudflare Worker with D1, R2
and Durable Objects enabled. Runbook section 3 step 3 says to assume parts are
wrong and verify against the real scaffold - still to do. Do NOT re-target to
another platform (e.g. Vercel) without a user decision: D1/R2/Durable Objects
have no equivalent there and sections 2.6/3.4 put the authoritative town clock
in a Durable Object, so re-targeting is a multiplayer-core redesign, which
runbook section 6 classes as a stop-and-ask.

## FINDING 9 - Filename mismatch

The runbook says `BRIEF.md` and `RUNBOOK.md`; the actual files are
`CLAUDE_CODE_BRIEF_the_long_line.md` and `RUNBOOK_the_long_line.md`. At
bootstrap, copy them into `docs/` as `BRIEF.md` and `RUNBOOK.md`.

## FINDING 10 - Stale project key, checked and cleared

`~/.claude.json` lists `C:\Users\Alexander\Desktop\Games\Mussies` as a project
key, but that path does not exist on disk. It is a leftover from a moved
folder, not a diverged copy. **`C:\Users\Alexander\Documents\Games\Mussies` is
canonical and is the only copy.**

## FINDING 11 - Two copy defects in the brief, cosmetic

Against the stated present-day era (section 0): section 3.2's "he buys the
mill" example is not contemporary (treat as illustrative; use a contemporary
contested asset), and the HUD money string `kr 12,480` (section 8) is Danish
krone in an unnamed city (keep it; section 8 is authoritative on literal UI
strings). No design change.

---

## Settled decisions (do not re-ask)

- Language: plain ESM JavaScript, no build step. Sim core loads unchanged in
  Node and browser, which section 2.6 effectively requires.
- Tick rate: 60 ticks per in-game hour; `cook_meal` corrected to 45.
- Seeded PRNG throughout; every chronicle reproducible from its seed.

## Runbook rules that could not be followed yet

- Rule 4 (deploy after every change): nothing deployable exists yet.
- Rule 3 (`PROGRESS.md`) and section 4 (`docs/`): no repo yet, so both live in
  `Mussies/` and move into `docs/` verbatim at bootstrap.
- Rule 5 (never publish): trivially satisfied.

---

# AMENDMENT - PHASE 0 STEPS 1-5 EXECUTED 2026-08-20

Session f7fa96f0. Higgsfield connector confirmed live in-session before any
other work: transport connected in 1204ms, `hasTools: true`, server "Higgsfield
AI" 1.0.0, and a real `balance` call returned in 723ms (5639.5 credits, plan
`ultra`). Log: `mcp-logs-claude-ai-Higgsfield/2026-08-20T17-51-06-765Z.jsonl`.

The connector is healthy. It is the *tools* that are gone. This is a fourth
failure mode, distinct from the three recorded in Finding 1, and the diagnostic
rule written there does not cover it: a fresh log with a clean connect no longer
proves the pipeline is available.

## FINDING 12 - The Higgsfield website/game pipeline NO LONGER EXISTS. HARD BLOCKER.

`get_website_creation_instructions` does not resolve. Neither does anything else
in that family. Checked by exact-name lookup against the live tool list:

- Absent: `get_website_creation_instructions`,
  `get_website_creation_bundle_file`, `list_website_categories`,
  `create_website`, `deploy_website`, `website_repo_access`
- Also absent, the game-zip variants named in `Skill.md.md`:
  `get_game_creation_instructions`, `get_game_creation_bundle_file`,
  `deploy_game`, `publish_game`, `list_games`
- A keyword sweep for website/game/create/deploy/repo/scaffold/worker across
  the whole connector returns nothing from Higgsfield.

The server's own instructions now say it outright: **"Website Builder apps,
games, and websites are temporarily unavailable. Do not retry legacy website
tools."** The server description has been rewritten to "image, video, and audio
generation, marketing asset workflows, and Virality Predictor" with no mention
of games or websites. Server instruction length went from 4571 chars (log
2026-08-18T06-28) to 4454 chars (2026-08-19T22-05 onward), so the change landed
between 18 and 19 August 2026.

`get_workflow_instructions` (the replacement discovery tool) was called with no
argument. Its full catalog is 13 workflows: brandkit, character-sheet,
faceless-video, narrator, subtitles, thumbnail-generation, and seven ugc-*
video flows. **There is no game workflow and no website workflow.** So there is
no scaffold to read, no bundle file to read, and no category slug to pick.

**Consequence.** Runbook section 3 steps 1 and 2 are unexecutable, not merely
deferred. Brief section 9 is not "partly wrong" as Finding 8 assumed - its
entire delivery mechanism has been withdrawn. Runbook standing rule 4 ("deploy
after every change with `deploy_website`") and rule 5 ("never publish,
`publish_website` needs permission") both name tools that do not exist. Rule 5
is now satisfied in the strongest possible sense: there is no publish path.

**Recommendation: stop and ask.** Runbook section 6 classes a change of
delivery mechanism as stop-and-ask, and this is one. Options in Finding 15.
Note "temporarily unavailable" is the server's own word, so waiting is a real
option.

## FINDING 13 - Image and 3D models all confirmed. Finding 7 RESOLVED for visuals.

`models_explore(action:'get')` on each ID the brief names. All exist. Real
parameter names, which the brief did not have:

**`nano_banana_2`** (Google, image). Params: `resolution` (`1k`|`2k`|`4k`,
default `1k`). Aspect ratios include 1:1, 3:2, 2:3, 4:3, 3:4, 4:5, 5:4, 9:16,
16:9, 21:9. Accepts `image_references` media. Brief sections 4.2 and 4.4 use it
correctly as written.

**`image_to_3d`** (Meshy, 3d). Requires exactly 1 media, role `image`. Relevant
params: `should_texture`, `enable_pbr` (requires `should_texture`),
`enable_rigging`, `enable_animation` (**requires `enable_rigging=true`**),
`animation_action_id` (integer 0-696), `pose_mode` (`a-pose`|`t-pose`),
`rigging_height_meters` (default 1.7), `target_polycount` (100-300000, default
30000), `topology` (`quad`|`triangle`), `symmetry_mode`, `should_remesh`,
`seed`. A `seed` exists, so mesh generation is reproducible.

**`3d_rigging`** (Meshy, 3d). **Takes NO media at all** - `medias: []`. It takes
`model_url` (required), the GLB output URL of a prior 3D job or a public GLB,
plus `height_meters`, `enable_animation`, `animation_action_id`.

**CORRECTION to brief section 4.2 step 3.** The brief says "call `generate_3d`
with `3d_rigging` or `image_to_3d` passing `enable_animation: true`". Those two
are not interchangeable, and the choice is a large cost difference:

- `image_to_3d` per clip re-generates mesh AND texture every time. Preflighted
  at 35 credits per call with texture + PBR + rigging.
- `3d_rigging` per clip reuses the existing GLB and only bakes the clip.
  Preflighted at 8 credits per call.

Over ~34 clips that is 1190 credits versus 272. **The correct pipeline is: one
`image_to_3d` call with `should_texture` + `enable_pbr` + `enable_rigging` +
`pose_mode: "t-pose"` to make the base body, then one `3d_rigging` call per
clip against that GLB's URL.** Use `3d_rigging`, never `image_to_3d`, for clips.
The brief's step 4 (strip AnimationClips in Three.js, attach all to one
SkinnedMesh) is unaffected and still right.

Also, `pose_mode: "t-pose"` exists on the 3D call, so the T-pose is enforceable
at the mesh step and does not rest solely on the reference image coming out
clean.

## FINDING 14 - ALL THREE AUDIO MODELS ARE GAME-PIPELINE-GATED. Brief section 5 is unbuildable.

`sonilo_music`, `mirelo_text_to_audio` and `inworld_text_to_speech` all exist in
the catalog. Every one of their descriptions ends with the same sentence:
**"Game pipeline only."**

The `generate_audio` tool description is blunter: "The models `sonilo_music`
(music), `mirelo_text_to_audio` (sound effects) and `inworld_text_to_speech`
(voice) exist ONLY for the game-generation pipeline and must not be used for
standalone audio." It adds: "there is no standalone music/SFX model here -
decline general music or sound-effect requests rather than substituting a
speech model."

With the game pipeline withdrawn (Finding 12), the whole audio section has no
route through Higgsfield:

- **Music** (4 tracks: menu, daily life, tension, grief): no substitute model on
  this connector. Blocked.
- **SFX** (~15 clips): no substitute model on this connector. Blocked.
- **Narrator**: partially recoverable. `generate_audio` has a general-purpose
  default TTS model `seed_audio` (ByteDance Seed Audio 1.0), plus
  `text2speech_v2` with variants elevenlabs / minimax / seed_speech /
  vibe_voice / cozy_voice. These are not game-gated. Voice ids from
  `list_voices`.

**CORRECTION to brief section 5.** It states `duration` is required for all
three audio models. Wrong for TTS: `inworld_text_to_speech` requires `voice`
(a fixed enum of ~120 named voices, e.g. `"Evelyn (en)"`, `"Graham (en)"`) and
takes no `duration`. `duration` is required for `sonilo_music` and
`mirelo_text_to_audio` only.

**Recommendation.** Audio is a Phase 7 problem, not a Phase 1 problem, so it
blocks nothing now. Do not solve it now. At Phase 7 either the game pipeline is
back and section 5 works as written, or music and SFX come from outside
Higgsfield, and that is a user decision.

## FINDING 15 - Finding 8 CORRECTED. Section 9 cannot be verified, because there is no scaffold.

Runbook section 3 step 3 says to verify brief section 9 "against the real
scaffold". There is no scaffold (Finding 12). So section 9 splits into two very
different halves:

**The Cloudflare half is still sound.** D1, R2 and Durable Objects are real, and
the design reasons for them (sections 2.6 and 3.4 put the authoritative town
clock in a Durable Object; characters, marks, genes, relationships are a
genuinely relational problem) are untouched by anything found today. Local
toolchain verified present: node v24.16.0, npm 11.13.0, git 2.54.0, wrangler
4.125.0.

**The Higgsfield-delivery half is void.** No `create_website`, no repo handed to
us, no `deploy_website`.

Answering runbook step 3's three specific questions as well as they can be
answered with no scaffold:

1. **Framework and file layout.** Unverifiable, and now unconstrained. Nobody
   is handing us a React 19 + TanStack Start scaffold, so section 9's framework
   choice is no longer a fact to comply with - it is an open decision. It also
   contradicts an already-settled decision: plain ESM JavaScript, no build step.
   TanStack Start requires a build step. **These two cannot both hold.**
   Recommendation: keep plain ESM and drop React 19 + TanStack Start. That is
   also what makes the section 2.6 requirement (sim core loads unchanged in Node
   and browser) cheap rather than awkward.
2. **How D1, R2 and Durable Objects are "enabled".** The brief's premise that
   they are "disabled by default" and need enabling is a Higgsfield-scaffold
   notion. On plain Cloudflare there is no toggle: declare bindings in
   `wrangler.jsonc`, create the resources with `wrangler d1 create` and
   `wrangler r2 bucket create`. Durable Objects additionally need a `migrations`
   entry declaring the class. One item to confirm against the user's actual
   Cloudflare account rather than assume: Durable Object availability on their
   plan, and whether the class must be SQLite-backed.
3. **Whether Three.js can be added and how dependencies are declared.** Yes, and
   with no build step. Current release is `three@0.185.1`. Under no-build ESM you
   vendor `three.module.js` plus the `examples/jsm` addons you need (GLTFLoader
   for the GLBs) as static assets and declare them in an import map in
   `index.html`. npm is then an authoring-time fetch tool, not a runtime
   dependency. Strictly simpler than the brief's "import via the project's
   normal dependency path", which assumed a bundler.

**The hosting decision is a stop-and-ask.** Options, none of which I should pick
alone:

- **A. Wait.** The server says "temporarily unavailable". Costs nothing and
  blocks nothing that matters yet, because Phase 1 is headless and needs no host.
- **B. Cloudflare direct.** Own git repo, own `wrangler.jsonc`, `wrangler
  deploy`. Keeps every design property section 9 actually cares about (D1, R2,
  Durable Object town clock) and drops only the Higgsfield hosting wrapper.
  Requires `wrangler login`, which is currently NOT authenticated and is
  interactive, so the user must run it.
- **C. Re-target off Cloudflare.** Not recommended, and not to be done without
  asking. A Vercel MCP is connected in this session, but there is no
  D1/R2/Durable Object equivalent there, so this is a multiplayer-core redesign.

Recommendation: **A plus B.** Phase 1 needs no host, so start Phase 1 now under
option A and take the hosting decision at the Phase 2 boundary, by which point
we will know whether "temporarily" meant days or months.

## FINDING 16 - Credit costs are now preflightable, and measured.

`get_cost: true` on `generate_image` and `generate_3d` returns a credit price
without submitting a job and without spending anything. Measured today:

| Call | Params | Credits |
|---|---|---|
| `nano_banana_2` image | 1k, 1:1 | 1.5 |
| `image_to_3d` base body | texture + PBR + rigging + t-pose | 35 |
| `image_to_3d` prop | texture + PBR, no rigging | 30 |
| `3d_rigging` clip | `enable_animation`, one clip | 8 |

Projected Phase 7 asset budget at the section 12 demo caps (20 objects, one
adult body):

| Item | Count | Credits |
|---|---|---|
| Prop reference images | 20 | 30 |
| Prop meshes | 20 | 600 |
| Base body reference image | 1 | 1.5 |
| Base body rigged mesh | 1 | 35 |
| Animation clips via `3d_rigging` | 34 | 272 |
| Event plate images | 20 | 30 |
| Audio | - | blocked, Finding 14 |
| **Total** | | **~969** |

Against a balance of 5639.5 that is roughly 17 percent, with headroom for
regeneration under STYLE_LOCK. Phase 7 is affordable. Every batch still needs
explicit approval with the count stated, per runbook section 6.

## FINDING 17 - Finding 6 RESOLVED. The pose table is accurate. Its problem is omission.

`animation_actions` paged in full. Corrections to Finding 6 as originally
written, and to brief section 4.3:

**All 26 claimed IDs verified exact, 26 for 26, name for name, zero
mismatches.** Whoever wrote section 4.3 did read the catalog. The ID field is
`id`. Sample item shape:
`{"id":0,"name":"Idle","group":"DailyActions","category":"Idle","preview_url":...}`.

**Catalog shape.** 678 actions total, not 157. Groups: BodyMovements (158),
DailyActions (157), Dancing + Fighting (187 combined), WalkAndRun (176). So the
brief's "157" was the DailyActions group total and was correct - it was the
whole-catalog figure that was missing. 28 categories exist. **The ID space is
sparse and its maximum (696) exceeds the total (678)** - there is no id 332 in
DailyActions, and WalkAndRun skips 591-605, 608-609, 614, 619-620, 630-631,
633-635, 639-642, 649-651, 655-656, 666, 670, 680, 683, 690-691. Never iterate
a dense range.

**The single most important omission: `_inplace` variants.** Roughly 76
locomotion clips have an `_inplace` twin - same motion, root motion stripped.
For an engine-driven character with grid pathfinding, which is exactly what
brief section 10 Phase 2 specifies, you want the `_inplace` ID, or the character
will fight its own animation for position. **Section 4.3's table contains zero
`_inplace` clips.** This is a correctness issue, not a polish issue.

**Locomotion clips, which the brief lacked entirely:**

| Role | ID | Name |
|---|---|---|
| walk loop | 613 | `Casual_Walk_inplace` (root-motion twin: 30 `Casual_Walk`) |
| run loop | 673 | `Standard_Forward_Charge_inplace` |
| turn in place left | 576 | `Idle_Turn_Left` |
| turn in place right | 586 | `Idle_Turn_Right` |
| walk to idle | **none** | does not exist in the library |
| idle to walk | **none** | does not exist in the library |

There is no start or stop transition anywhere in 678 clips. The nearest are 116
`Run_to_Walk_Transition` and 531 `Sprint_and_Sudden_Stop`, neither of which
reaches idle. **Locomotion start and stop must be engine cross-fades.** Budget
that work in Phase 2; it is not an asset problem and no generation will fix it.

Turn coverage is asymmetric: 577 `Idle_Step_Turn_Left` has no right-hand
partner. Match on `id`, never on name - id 42 `Gentlemans_Bow` uses a curly
apostrophe in its asset filename.

## FINDING 18 - NEW. The catalog has none of a life simulator's core verbs.

This is the finding with real design consequences, and it was invisible before
paging the catalog. Confirmed by whole-catalog substring searches, not just
group browsing:

| Verb the demo needs | In the library? |
|---|---|
| eating | **no** - `query:"eat"` returns 6 hits, all false positives |
| cooking | **no** - `query:"cook"` returns 0 |
| reading | **no** - 1 hit, a substring match inside `Hands_Spread` |
| washing, bathing, toilet | **no** - `query:"wash"` returns 0 |
| desk work | **no** - only 263 `Sleep_on_Desk`, which is asleep |
| crying, grief | **no** - `query:"cry"` 1 false positive, `query:"sad"` 0 |
| drinking | yes, exactly 2: 342 `Stand_and_Drink`, 343 `Sit_and_Drink` |
| dying | yes, but in `Fighting`: 8 `Dead`, 189 `dying_backwards`. Non-violent nearest in DailyActions is 366 `falling_down` |
| carrying | yes, but in `WalkAndRun`: 551 `Carry_Heavy_Object_Walk` (in-place twin 611), 552 `Carry_Water_Bucket_Walk` (612) |

Note the `query` parameter is naive substring matching on name and category, not
semantic, so absence needs several spellings before it is conclusive. It was
given several.

**What this means for the brief.** Section 2.1's six needs are Hunger, Energy,
Hygiene, Bladder, Social, Comfort. Three of those six - Hunger, Hygiene, Bladder
- have **no** matching animation in the library, and `fridge.cook_meal`, the
brief's own worked example of an interaction in section 2.2, has none either.

This does **not** require a design change, and I am not proposing one. It
vindicates the pose-archetype indirection layer that section 4.3 already
mandates and that Finding 6 recommended as mitigation. The substitutions:

| Need or action | Substitute clip |
|---|---|
| cook, eat | 284 `Collect_Object` at the fridge, then 343 `Sit_and_Drink` at the table |
| hygiene | 48 `Mirror_Viewing` |
| bladder | 60 `Walk_to_Sit` plus 32/33 `Chair_Sit_Idle_F/M`, seated and brief |
| desk work, bills | 307 `Sitting_Answering_Questions` |
| grief, distress | 316 `Headache_Relief`, 368 `Angry_To_Tantrum_Sit`, 579 `Depressed_Full_Turn_Left` |
| doors | 285-289, five `open_door` variants |

Section 4.3's prose "Twelve clips cover thirty objects" was already wrong in
both numbers (Finding 6). The corrected clip set is **34**: the 26 verified, plus
4 locomotion, plus 4 substitutes for the missing verbs. At 8 credits per
`3d_rigging` call that is 272 credits.

**Phase 2 needs only 6 of the 34**, per brief section 10's "four pose
archetypes": 0 `Idle`, 613 `Casual_Walk_inplace`, 60 `Walk_to_Sit`, 32
`Chair_Sit_Idle_F`, 52 `Sit_to_Stand_Transition_F`, 267 `Sleep_Normally`. 48
credits. The other 28 clips wait for Phase 3 and Phase 7.

## Phase 0 gate

Steps 3, 4 and 5 are complete. Steps 1 and 2 are unexecutable and will stay
unexecutable until Higgsfield restores the pipeline. Findings 6 and 7 are
resolved, Finding 8 is corrected by Finding 15, and Findings 12 through 18 are
new. The one thing Phase 0 cannot deliver is a verified scaffold, because there
is none to verify.

Outstanding user decisions, both stop-and-ask under runbook section 6:

1. Hosting and delivery, per Finding 15. Recommended: A plus B - start Phase 1
   now, decide hosting at the Phase 2 boundary.
2. Whether to drop React 19 and TanStack Start from brief section 9 in favour of
   the already-settled plain ESM with no build step. These two cannot coexist.
