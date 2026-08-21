<!--
THIS IS THE GOVERNING COPY OF THE BRIEF.
The pristine original is CLAUDE_CODE_BRIEF_the_long_line.md at the repo root
and is left untouched on purpose. Everything below the CORRECTIONS section is
that original, verbatim. Where the two disagree, the CORRECTIONS section wins.
-->

# CORRECTIONS FROM PHASE 0

Applied at repo bootstrap 2026-08-20, per RUNBOOK section 4 step 2. Each entry
says what the brief got wrong, what is true instead, and why. Evidence for every
one is in `docs/RECONCILIATION_phase0.md`; finding numbers are cited.

The original text below is unmodified. This section is the diff. Read it first.

## Blocking: the delivery mechanism in section 9 no longer exists

**Finding 12.** The Higgsfield website and game pipeline has been withdrawn from
the connector. `get_website_creation_instructions`,
`get_website_creation_bundle_file`, `list_website_categories`,
`create_website`, `deploy_website`, `website_repo_access` and the whole `*_game`
family are all absent from the live tool list. The server states: "Website
Builder apps, games, and websites are temporarily unavailable. Do not retry
legacy website tools." The change landed between 18 and 19 August 2026.

Consequences that touch the runbook, not just the brief:

- Section 9's "Entry point: call `get_website_creation_instructions` FIRST" is
  unexecutable. There is no scaffold, no bundle file, no category slug.
- RUNBOOK standing rule 4, "deploy after every change with `deploy_website`",
  names a tool that does not exist. There is currently no deploy path.
- RUNBOOK standing rule 5, "never publish", is satisfied absolutely. There is
  no publish path.
- The connector itself is HEALTHY. Do not debug the connector for this. A clean
  connect log no longer proves the pipeline is present; check that the specific
  tool resolves.

Open user decision, not settled: hosting and delivery. Cloudflare is NOT being
re-targeted. See Finding 15.

## Section 9 (Tech) - corrected

- **Framework.** "React 19 + TanStack Start" is withdrawn as a requirement. It
  was written against a scaffold that no longer exists, and it contradicts the
  settled decision of plain ESM JavaScript with no build step, because TanStack
  Start requires a build step. Plain ESM wins. This is also what makes section
  2.6's requirement, that the sim core load unchanged in Node and browser,
  cheap instead of awkward. (Finding 15)
- **D1, R2, Durable Objects.** The premise that they are "disabled by default"
  and need enabling was a scaffold notion. On plain Cloudflare there is no
  toggle: declare bindings in `wrangler.jsonc`, create resources with `wrangler
  d1 create` and `wrangler r2 bucket create`. A Durable Object additionally
  needs a `migrations` entry declaring the class. Still to confirm against the
  real Cloudflare account: DO availability on that plan, and whether the class
  must be SQLite-backed. (Finding 15)
- **Three.js.** Confirmed addable with no build step. Current release is
  `three@0.185.1`. Vendor `three.module.js` plus the `examples/jsm` addons
  needed (GLTFLoader for the GLBs) as static assets and declare them in an
  import map in `index.html`. npm is an authoring-time fetch tool, not a runtime
  dependency. This replaces "import via the project's normal dependency path",
  which assumed a bundler. (Finding 15)
- **Repo access / Deploy / Publish.** All three bullets name withdrawn tools.

## Section 2.2 - tick constant defined

The brief fixes one in-game day at 6 real minutes but never defines ticks per
in-game hour. **Decided: 60 ticks per in-game hour**, so one tick is one in-game
minute, 1,440 ticks per in-game day, 4 ticks per real second in Live mode.

**`fridge.cook_meal` `duration_ticks`: 180 -> 45.** At 60 ticks per hour, 180
was a three-hour meal. (Finding 4)

## Section 2.6 - dt-agnostic ticking is a hard constraint, not a style note

Acceptance criterion 5 wants 20 in-game years in under 10 seconds. At one tick
per in-game minute that is 10,512,000 ticks, roughly 10x over budget for a tick
that scores every advertisement for every sim. `tickWorld(dt)` must integrate
over dt from the first line: need decay multiplies by dt, and Mark severity is
computed analytically as `max(residue_floor, severity - decay_rate *
years_elapsed)` rather than stepped. Passage passes a coarse dt, Live a fine
one, and 20 years at one tick per day is 7,300 ticks.

A dt-equivalence test ships with Phase 1: one coarse step must land in the same
state, within tolerance, as many fine steps. Cheap now, near-impossible to
retrofit. (Finding 3)

## Section 2.4 - the propagation table is 8 rules short

Section 2.4 says "Fifteen rules is plenty" and supplies seven. The missing eight
are design authoring, new Marks and new causal claims, so they will be drafted
and presented for approval rather than invented unilaterally. (Finding 5)

## Section 4.2 step 3 - `3d_rigging` and `image_to_3d` are NOT interchangeable

The brief offers them as alternatives for baking animation clips. They are not.

- `image_to_3d` requires exactly 1 media, role `image`, and re-generates mesh
  AND texture on every call. Preflighted at **35 credits** with texture + PBR +
  rigging.
- `3d_rigging` takes **no media at all**. It takes `model_url`, the GLB output
  of a prior 3D job, and only bakes the clip. Preflighted at **8 credits**.

**The pipeline is: one `image_to_3d` call with `should_texture` + `enable_pbr` +
`enable_rigging` + `pose_mode: "t-pose"` for the base body, then one
`3d_rigging` call per clip against that GLB's URL.** Over 34 clips that is 272
credits instead of 1190. Use `3d_rigging` for clips, never `image_to_3d`.

Also confirmed: `enable_animation` requires `enable_rigging: true`;
`animation_action_id` is an integer in 0-696; `pose_mode` accepts `a-pose` or
`t-pose`, so the T-pose is enforceable at the mesh step and does not rest solely
on the reference image; and `image_to_3d` accepts a `seed`, so meshes are
reproducible. Step 4, stripping AnimationClips in Three.js and attaching them
all to one SkinnedMesh, is unaffected and still correct. (Finding 13)

## Section 4.3 - the pose table is accurate but incomplete

**All 26 listed IDs verified exact, 26 for 26, name for name, zero mismatches.**
The catalog field is `id`. The table's problem is omission, not error.

- **"Twelve clips cover thirty objects" is wrong in both numbers.** The clip set
  is **34**: the 26 verified, plus 4 locomotion, plus 4 substitutes. The object
  cap is 20 per section 12. (Findings 6, 17, 18)
- **Catalog shape.** 678 actions total, not 157. The 157 figure was the
  DailyActions group total and was correct; the whole-catalog number was
  missing. Groups: BodyMovements 158, DailyActions 157, WalkAndRun 176, Dancing
  plus Fighting 187. The ID space is **sparse**, and its maximum (696) exceeds
  the total. Never iterate a dense range. Match on `id`, never on name: id 42
  `Gentlemans_Bow` uses a curly apostrophe in its asset filename. (Finding 17)
- **The table contains no `_inplace` clips, and it needs them.** Roughly 76
  locomotion clips have an `_inplace` twin with root motion stripped. Section 10
  Phase 2 specifies grid pathfinding, so the engine drives position and the
  `_inplace` variant is the correct one. Using the root-motion clip makes the
  character fight its own animation for position. This is correctness, not
  polish. (Finding 17)

**Locomotion, which the brief lacked entirely:**

| Role | ID | Name |
|---|---|---|
| walk loop | 613 | `Casual_Walk_inplace` (root-motion twin: 30 `Casual_Walk`) |
| run loop | 673 | `Standard_Forward_Charge_inplace` |
| turn in place, left | 576 | `Idle_Turn_Left` |
| turn in place, right | 586 | `Idle_Turn_Right` |
| walk to idle | none | does not exist in the library |
| idle to walk | none | does not exist in the library |

**There is no start or stop transition anywhere in 678 clips.** Nearest are 116
`Run_to_Walk_Transition` and 531 `Sprint_and_Sudden_Stop`, neither reaching
idle. Locomotion start and stop must be engine cross-fades. Budget that in
Phase 2; no generation will fix it. (Finding 17)

## Section 4.3 and 2.1 - the library has none of this game's core verbs

Confirmed by whole-catalog substring searches, not group browsing alone. Absent:
**eating, cooking, reading, washing or bathing or toilet, desk work, crying.**
Present: drinking (exactly 2 clips), dying (in `Fighting`, not DailyActions),
carrying (in `WalkAndRun`).

Three of the six needs in section 2.1 - Hunger, Hygiene, Bladder - have no
matching animation, and `fridge.cook_meal`, the brief's own worked example of an
interaction, has none either.

**This is not a design change and none is proposed.** It is what the pose
archetype indirection layer in section 4.3 is for: objects declare an
archetype, the archetype maps to an id, and the map can change without touching
gameplay code. The substitutions:

| Need or action | Substitute clip |
|---|---|
| cook, eat | 284 `Collect_Object` at the fridge, then 343 `Sit_and_Drink` at the table |
| hygiene | 48 `Mirror_Viewing` |
| bladder | 60 `Walk_to_Sit` plus 32/33 `Chair_Sit_Idle_F/M`, seated and brief |
| desk work, bills | 307 `Sitting_Answering_Questions` |
| grief, distress | 316 `Headache_Relief`, 368 `Angry_To_Tantrum_Sit`, 579 `Depressed_Full_Turn_Left` |
| doors | 285-289, five `open_door` variants |

**Phase 2 needs only 6 of the 34 clips**, per section 10's "four pose
archetypes": 0 `Idle`, 613 `Casual_Walk_inplace`, 60 `Walk_to_Sit`, 32
`Chair_Sit_Idle_F`, 52 `Sit_to_Stand_Transition_F`, 267 `Sleep_Normally`. That
is 48 credits. The other 28 wait for Phase 3 and Phase 7. (Finding 18)

## Section 5 (Audio) - currently unbuildable, and one parameter is wrong

All three named models exist. All three are marked **"Game pipeline only"**, and
`generate_audio` states they "exist ONLY for the game-generation pipeline and
must not be used for standalone audio", adding that "there is no standalone
music/SFX model here". With the pipeline withdrawn (Finding 12):

- **Music**, the four tracks: no substitute on this connector. Blocked.
- **SFX**, the ~15 clips: no substitute on this connector. Blocked.
- **Narrator**: partly recoverable. `generate_audio` defaults to `seed_audio`
  (ByteDance Seed Audio 1.0), and `text2speech_v2` offers elevenlabs, minimax,
  seed_speech, vibe_voice, cozy_voice. Not game-gated. Voice ids from
  `list_voices`.

**Parameter correction.** Section 5 says `duration` is required for all three.
Wrong for TTS: `inworld_text_to_speech` requires `voice`, a fixed enum of ~120
named voices such as `"Evelyn (en)"`, and takes no `duration`. `duration` is
required for `sonilo_music` and `mirelo_text_to_audio` only.

Audio is a Phase 7 problem and is deliberately not solved now. (Finding 14)

## Section 4.4 and 7 - asset costs, now measured

`get_cost: true` preflights a price without submitting a job and without
spending anything. Measured 2026-08-20: `nano_banana_2` image at 1k, 1.5
credits; `image_to_3d` base body with texture + PBR + rigging, 35; `image_to_3d`
prop with texture + PBR, 30; `3d_rigging` clip, 8.

Phase 7 at the section 12 caps projects to about **969 credits**: 20 prop images
(30), 20 prop meshes (600), base body image (1.5), base body rigged mesh (35),
34 clips (272), 20 event plates (30), audio blocked. Against a balance of 5639.5
that is roughly 17 percent, with headroom for regeneration under STYLE_LOCK.
Every batch still needs explicit approval with the count stated, per RUNBOOK
section 6. (Finding 16)

## Section 3.2 - one illustrative example is off-era

"He buys the mill" is not contemporary against the present-day setting in
section 0. Treat it as illustrative and use a contemporary contested asset. The
mechanic it illustrates, finite property, is unchanged. (Finding 11)

The HUD money string `kr 12,480` in section 8 is kept as written. Section 8 is
authoritative on literal UI strings. (Finding 11)

## Money: required in six places, specified in none. ADDED, not read.

This is the largest thing in this document that the brief does not contain. It
is recorded as an addition rather than a correction, because none of it is a
reading of the brief.

The brief requires money in six places:

- section 8, the HUD, one literal string: `Money: kr 12,480`
- section 2.3: illness "costs money"; debt runs three seasons before foreclosure
- section 2.4: two of the seven supplied propagation rules key on
  `householdPovertyYears >= 8`
- section 3.2: "Property and jobs. Finite."
- section 3.3: "A dowry transfers"
- section 6: THE FORTUNE tracks "wealth thresholds"

It then specifies none of it: no starting balance, no income, no expenses, no
definition of poverty, no statement of whether money belongs to a person or a
household. Section 12 also defers careers, which removes the obvious earning
side while keeping every spending side.

**Decided with the user on 2026-08-20, after the gap was raised:**

1. **Income comes from a work interaction, not from the engine.** One object,
   one shift, no progression tree, no titles, no promotion ladder, which keeps
   it inside section 12's exclusion of "careers with progression trees". Income
   is therefore something a sim chooses inside the advertisement system.
2. **Money is owned per person and pooled by the household.** Spending draws
   from the actor, then the shared pot, then relatives. Individual ownership is
   what gives inheritance and dowry in Phase 5 something real to move.

Everything below this line is a tuning value, not a design decision, and each
was calibrated by measurement rather than guessed:

- Opening balance 12,480, the one literal number the brief supplies.
- A shift is 8 in-game hours and pays 450. Minimum age 18, which is not a
  career, just the fact that a child cannot take a shift.
- Upkeep is charged monthly: 6,000 base plus 3,500 per member beyond the first.
  Upkeep scaling with the household is the load bearing part, see below.
- Poverty line is one month's upkeep. Savings target is three months', and the
  shortfall against it is what makes a sim want to work.
- A doctor visit costs 800. Settling debts costs 500.

### Three findings that shaped it, kept so they are not rediscovered

**Poverty cannot come from a Mark. It has to come from dependents.** The wage
pull is a negative feedback controller: a sim works until the savings target is
met and then stops. So any Mark making a sim reluctant to work only makes them
work later, and the controller still converges on the same balance. Measured
over 60 years, a healthy adult, a chronically ill one, a grieving one and a
resentful one produced byte identical outcomes: 214 shifts a year and kr 16,030
left, every time. A household only becomes poor when its outgoings outrun what
its earners can physically cover, which means people who consume upkeep and
cannot work. That is why upkeep scales per member, and it is exactly the story
section 2.4 wants, where poverty settles on children and becomes "resentful"
and "frugal" a generation later. Verified: one adult with six young children
passes eight household poverty years, so the section 2.4 threshold is reachable.

**A Mark has to be able to reach the decision to go to work.** The wage and
defuse pulls are additive, so `trait_multiplier` originally did not apply to
them, and a Mark biasing against the "work" tag changed nothing: a chronically
ill sim worked 3,308 shifts a decade against a healthy sim's 3,309. Illness
with no economic consequence breaks the chain the propagation table assumes.
`trait_multiplier` now applies to the pulls as well as to the motive sum.

**Needs can touch zero mid-interaction, and that is section 2.2 behaving as
written.** Deltas apply on completion, so during an eight hour sleep Energy
keeps falling and only jumps at the end. Once work delays bedtime, Energy
reaches zero in the small hours and is back at 75 on waking. It is harmless in
the simulation but it will be visible on the HUD as an empty bar on a sleeping
sim, and it is worth a decision at the Phase 1 gate: either accept it, or apply
deltas continuously across an interaction's duration, which would read better
and would depart from section 2.2's "applies the deltas on completion".

## Not corrections, but recorded here so they are not re-litigated

- Language is plain ESM JavaScript, no build step.
- Seeded PRNG throughout; every chronicle reproducible from its seed.
- The `game-studio` skill in `Skill.md.md` and its game-zip pipeline are NOT
  followed. This brief and the runbook govern. Moot in any case: its
  `get_game_creation_instructions` and `deploy_game` are withdrawn too.
- `Mussies/` is the canonical and only copy of this project.

---

# ORIGINAL BRIEF, VERBATIM AND UNMODIFIED

# BUILD BRIEF: THE LONG LINE

Paste this whole file into Claude Code as the task. It is the spec, the build order, and the acceptance criteria. Do not start coding before finishing Phase 0.

Style rule for all prose you generate (in-game text, marketplace copy, commit messages): regular hyphens only. No em dashes, no en dashes.

---

## 0. WHAT THIS IS

**Title:** The Long Line

**Pitch:** A two-player life simulator where each player tends one bloodline across generations in a shared town. You play the days that matter in real-time 3D and skip the years that do not. Nothing that happens to your family ever fully goes away.

**Era:** Present day. An unnamed midsize city. Contemporary clothing, contemporary jobs, contemporary problems. Not historical.

**Why it exists:** The Sims never lets anything permanently go wrong, so nothing you do matters. Crusader Kings has permanent consequence but no moment-to-moment life. This is the pipe between them.

**Platform:** Browser. Higgsfield game pipeline, Cloudflare Worker.

---

## 1. THE FIVE THINGS THAT MUST BE TRUE

If the build loses any of these, it has failed, regardless of what else works.

1. **Advertisements carry Marks.** The object-interaction system that drives second-to-second life is the same system that writes family history. There is no separate "history system".
2. **Two clocks, one simulation.** Live mode renders; Passage mode does not. Identical tick code. A skipped decade produces the same kind of record as a played afternoon.
3. **Nothing heals to zero.** Marks decay toward a residue floor, never to nothing.
4. **Children inherit their parents' damage.** Not as flavour text. As starting Marks that change behaviour.
5. **Two bloodlines, one town, contested resources.** Including each other's children.

---

## 2. CORE SIMULATION

### 2.1 Needs

Six floats, 0-100, decaying per tick. Tuning values are starting points, expect to change them.

| Need | Decay per in-game hour | Notes |
|---|---|---|
| Hunger | 4.2 | Below 20 applies `hungry` moodlet |
| Energy | 3.4 | Below 15 forces autonomous sleep-seeking |
| Hygiene | 2.8 | Affects social interaction outcomes |
| Bladder | 5.0 | Fastest decay, drives contention |
| Social | 2.0 | Decays slower when `emotionally_distant` Mark present |
| Comfort | 3.0 | Restored passively by seating |

Plus one derived value per room: **Environment** (0-100), driven by clutter, repair state, and decor. Affects mood for everyone in the room.

### 2.2 The advertisement system

This is the spine. Build it first and build it correctly.

Every object exposes one or more **interactions**. An interaction is a static declaration:

```js
{
  id: "fridge.cook_meal",
  label: "Cook a meal",
  slot: "stand_use_low",          // which pose archetype, see 4.3
  duration_ticks: 180,
  requires: { skill: null, item: null },
  advertises: {
    motives: { hunger: +45 },
    marks: [],                     // most interactions emit nothing
    relationship: null
  },
  blocks: true,                    // occupies the object mutex
  capacity: 1
}
```

Scoring, run every autonomy tick per sim:

```
score = advertised_delta
      * need_deficit_weight(current_motive_value)
      * trait_multiplier(sim, interaction)
      / (1 + path_cost)
```

`need_deficit_weight` must be strongly nonlinear. Use `((100 - value) / 100) ^ 2.5`. Linear weighting produces sims that wander aimlessly instead of urgently fixing what is broken.

The sim picks the highest-scoring advertisement, paths to the object's slot, plays the pose, applies the deltas on completion. That is the entire AI. Do not write a behaviour tree. Do not write a state machine per object. If you find yourself adding special-case logic for a specific object, the advertisement schema is missing a field. Add the field instead.

**Player control overrides autonomy.** A player-queued interaction is inserted at the front of the sim's queue with infinite score. Autonomy resumes when the queue empties.

### 2.3 Marks and the Ledger

Every character owns a Ledger: an append-only list of Marks.

```js
{
  id: "mark_00417",
  type: "grief_unresolved",
  source: "death_of_parent",
  age_at_event: 12,
  severity: 0.85,               // 0-1
  decay_rate: 0.004,            // per in-game year
  residue_floor: 0.20,          // NEVER decays below this
  tags: ["loss", "childhood", "family"],
  effects: {
    motive_decay: { social: -0.4 },
    interaction_bias: { "any.social_positive": -0.3 },
    unlocks: ["interaction.drink_alone"]
  }
}
```

Current severity is `max(residue_floor, severity - decay_rate * years_elapsed)`.

**Rule: every tragedy needs a readable "before" and an actionable "during".** Random punishment is bad design. Foreseeable catastrophe you could not afford to prevent is tragedy. Concretely:

- Illness runs a **symptom season** (visible moodlet, a doctor interaction available, costs money)
- Debt runs **three seasons of escalating warnings** before foreclosure
- A feud escalates through named stages, each with a defuse interaction

No Mark is ever applied without at least one prior tick where the player could see it coming.

### 2.4 Generational propagation

The crown jewel. When a child is born, roll their starting Marks from a lookup table keyed on parent Marks plus household conditions during ages 0-12.

```js
const PROPAGATION = [
  { when: p => p.parentHas("grief_unresolved", 0.5),
    gives: "emotionally_distant", chance: 0.45 },
  { when: p => p.householdPovertyYears >= 8,
    gives: "resentful", chance: 0.40 },
  { when: p => p.householdPovertyYears >= 8,
    gives: "frugal", chance: 0.35 },
  { when: p => p.parentDiedBefore(childAge = 16),
    gives: "fear_of_loss", chance: 0.70 },
  { when: p => p.parentHas("estranged_from_parent"),
    gives: "estranged_from_parent", chance: 0.30 },
  { when: p => p.householdEnvironmentAvg < 30,
    gives: "shame_of_home", chance: 0.30 },
  { when: p => p.parentHas("addiction", 0.4),
    gives: "vigilant", chance: 0.50 },
];
```

Fifteen rules is plenty. This is roughly 100 lines of code and it generates stories nobody wrote. Log every propagation to the chronicle with the causal chain intact, because the chain is the payoff: *"Your grandmother's poverty made your father frugal, which made you resent him, and now your son will not call."*

### 2.5 Genetics

Simple diploid. Each trait carries two alleles; the child takes one from each parent at random.

- **Appearance genes** drive the 3D character (height scale, build, skin/hair/eye colour indices, facial morph weights if the mesh supports them). Family resemblance is automatic.
- **Health predispositions** raise or lower the base rate for specific illness events.
- **Temperament** biases `trait_multiplier` in advertisement scoring.

Recessive traits skipping generations is free drama. Do not overthink it.

### 2.6 The two clocks

```
LIVE:     1 in-game day = 6 real minutes. Renders. Player controls one sim directly.
PASSAGE:  headless. Same tick function, no render, no pathfind interpolation.
          Runs at max speed, emits Marks, stops on "notable events".
```

Passage halts and offers to drop into Live when: a birth, a death, a marriage proposal, an illness onset, a debt warning, an Ambition stage change, or an interaction with the other player's family.

Both clocks call the identical `tickWorld(dt)`. If you need a branch on mode inside the simulation, you have made a mistake. The only legal branch is in the renderer.

---

## 3. TWO PLAYERS

### 3.1 Structure

Two families. One town. No score, no win condition in Chronicle mode. A shared **Chronicle** panel shows wealth, renown, notable ancestors, family size for both lines. Comparable, not competitive.

### 3.2 Contested resources

- **Marriage market.** A finite pool of eligible NPCs regenerates each generation, plus each other's children.
- **Property and jobs.** Finite. He buys the mill, you do not get the mill.
- **Reputation.** Public. Scandal propagates and affects your descendants' marriage prospects decades later.

### 3.3 Bloodline merging

The single best mechanic here. When a child of family A marries a child of family B:

- Both players are now co-invested in the same grandchildren
- The couple lives in one household, negotiated between players
- A dowry transfers
- On the parents' deaths, inheritance splits per a rule both players can see

Build this. It produces diplomacy, alliance, and inheritance disputes between two real people about fictional grandchildren, and nothing else on this list generates that.

### 3.4 Network model

Authoritative Durable Object holds the town clock and shared state. Clients hold their own household and send intents.

Synced: world clock, town-level resources, marriage market, property ownership, reputation, cross-family interactions, chronicle entries.

Not synced: each player's own household interior simulation, until an event crosses families.

Passage mode requires both players to agree to advance. Show a "Both players ready" gate.

---

## 4. VISUAL

### 4.1 Locked art direction

One style string, used verbatim as a suffix on every single image and 3D generation. Do not vary it.

```
STYLE_LOCK = "stylised contemporary realism, soft matte surfaces, muted
desaturated palette of warm greys, clay pink, olive, and faded ochre, gentle
diffuse lighting, slight film grain, no hard specular highlights, understated
and melancholy, clean silhouettes, no text"
```

If a generated asset does not match, regenerate rather than accept it. Style drift across a 60-asset set is the most visible failure mode in AI-assisted game art.

### 4.2 Character pipeline

This is the part that needs precision, so follow it exactly.

1. `generate_image` (model `nano_banana_2`) to produce a clean full-body T-pose reference for ONE adult base body. Neutral clothing, plain background, `STYLE_LOCK` appended.
2. `generate_3d` with model `image_to_3d`, texturing and PBR on, **rigging enabled**. This is your base rigged mesh. Keep the job_id.
3. For each animation clip you need, call `generate_3d` with `3d_rigging` or `image_to_3d` passing `enable_animation: true` and `animation_action_id: <id>`. Each call returns a GLB with that one clip baked in.
4. **In Three.js, load every animated GLB, strip its `AnimationClip`, and attach all clips to a single `SkinnedMesh`.** They share the Meshy biped rig, so the clips are compatible. You end up with one character carrying N animations. This is the trick that makes the whole approach affordable. Do not load N separate meshes.
5. **Character variety comes from material swaps, colour indices, and bone scale, not from new meshes.** Generating a mesh per character will bankrupt you in credits and break family resemblance. One base body serves the entire town.

For the demo: one adult body. Post-demo: add a child body and an elder body, same pipeline.

### 4.3 Pose archetypes and verified animation IDs

Instead of bespoke animation per object, define pose archetypes. Each object slot declares an archetype plus an offset transform. Twelve clips cover thirty objects.

These IDs are **verified present** in the `animation_actions` catalog:

| Archetype | Clip | ID |
|---|---|---|
| `idle` | Idle | 0 |
| `idle_alt` | Idle_02 / Idle_03 | 11 / 12 |
| `sit_enter` | Walk_to_Sit | 60 |
| `sit_idle_f` | Chair_Sit_Idle_F | 32 |
| `sit_idle_m` | Chair_Sit_Idle_M | 33 |
| `sit_exit_f` | Sit_to_Stand_Transition_F | 52 |
| `sit_exit_m` | Sit_to_Stand_Transition_M | 53 |
| `sleep` | Sleep_Normally | 267 |
| `sleep_restless` | Toss_and_Turn | 270 |
| `wake` | Wake_Up_and_Look_Up | 271 |
| `doze_seated` | Sit_and_Doze_Off | 268 |
| `pick_up_low` | Male_Bend_Over_Pick_Up | 276 |
| `pick_up_crouch` | Female_Crouch_Pick_Up_Place_Side | 274 |
| `talk_standing` | Stand_and_Chat | 56 |
| `talk_walking` | Discuss_While_Moving | 37 |
| `listen` | Listening_Gesture | 47 |
| `agree` | Agree_Gesture | 25 |
| `argue` | Angry_Stomp | 26 |
| `greet` | Big_Wave_Hello | 28 |
| `groom` | Mirror_Viewing | 48 |
| `confused` | Confused_Scratch | 36 |
| `elderly_doze` | Dozing_Elderly | 38 |
| `sick_in_bed` | Cough_While_Sleeping | 264 |
| `phone` | Phone_Call_Gesture | 50 |
| `push` | Push_and_Walk_Forward | 261 |

**Not yet looked up, you must query these yourself** via `animation_actions`:
- Walk and run cycles: `group: "WalkAndRun"`
- Drinking, Dying, WorkingOut, Acting: these categories exist in DailyActions but I only paginated the first 60 of 157 items. Call with `after: "60"` to continue.

### 4.4 Objects and environment

- Furniture and props: `generate_image` (nano_banana_2, `STYLE_LOCK`) then `generate_3d` `image_to_3d`. Batch the images with `generate_image_batch`.
- Floors, walls, ground: procedural in code where possible, generated tiling textures where not.
- Portraits: **render offscreen from the character's own 3D model.** Do not generate portrait images. This gives free consistency, free ageing, free genetic resemblance.
- Event plates: roughly 20 for the demo (funeral, hospital corridor, empty chair at a table, courthouse, foreclosure notice, wedding, hospital birth, night window, argument silhouette, etc). `generate_image_batch`, `STYLE_LOCK`, no characters in frame, atmospheric only.

### 4.5 Camera

Orbiting three-quarter view over the household, mouse-drag rotate, scroll zoom. Not first-person, not locked isometric. Chronicle and Passage views are 2D overlays.

---

## 5. AUDIO

Available inside the game pipeline only, which is where you are:

- **Music:** `generate_audio` model `sonilo_music`, `duration` required. Four tracks: menu, daily life, tension, grief. Loop-friendly.
- **SFX:** `generate_audio` model `mirelo_text_to_audio`, `duration` required. Roughly 15 clips: door, chair scrape, kettle, cutlery, bed rustle, phone buzz, rain, distant traffic, clock tick, envelope tear, key in lock, TV murmur, cough, footsteps interior, chronicle page turn.
- **Narrator (optional, strongly recommended):** `inworld_text_to_speech`. One voice reading chronicle entries at generational transitions. Low cost, very high emotional return. Cache aggressively, generate only at real event boundaries.

---

## 6. AMBITIONS (DEMO SCOPE: THREE)

Ambitions belong to the **family**, not the person. Each heir advances, betrays, or replaces the family Ambition. Walking away applies **Betrayal Debt**, a permanent Mark the next generation inherits as resentment.

Every Ambition needs all five fields or it is not an Ambition, it is a modifier.

**THE FORTUNE** (public track)
- Track: 5 stages, wealth thresholds
- Cost: every heir starts with an `emotionally_neglected` Mark
- Tell: property purchases are public
- Counter: outbid, or marry into the line and dilute inheritance
- Succession: heir inherits assets plus enemies plus the Marks

**THE WEB** (hidden track)
- Track: control 3 other households by proxy (debt held, marriage leverage, employment dependency)
- Cost: one exposure collapses the entire structure
- Tell: suspicious marriages, debts held, unexplained influence
- Counter: accusation, which costs reputation if wrong
- Succession: heir inherits the web but not the relationships holding it together

**REDEMPTION** (public track)
- Track: restore a disgraced line to standing over 5 stages
- Cost: you inherit every Mark and none of the assets
- Tell: public, everyone remembers why
- Counter: none directly, but the other player can hire, marry, or shun
- Succession: this IS the succession mechanic, turned into a goal

Full roster for later: The Unbroken Line, The Name, The Work, The Saint, The Syndicate, The Hollow, The Ending, Erasure, True Love, Escape, The Long Grudge.

**Detection layer:** hidden tracks leak Tells slowly into the other player's chronicle feed. Accusing correctly exposes them. Accusing wrongly costs you reputation. Act on incomplete information. That tension is the two-player game.

**Content register for dark tracks:** keep The Hollow and anything similar at chronicle abstraction. Dates, absences, a name that stops appearing, a portrait that greys out in the family tree. Never depiction. This is the stronger design (implication beats rendering in a text-and-portrait medium), it keeps the tone consistent so the tender parts still land, and it keeps the game publishable.

---

## 7. MODES

1. **Chronicle** - no ambitions, no win. Ship this first, everything is built on it.
2. **Ambitions** - the main mode.
3. **Collision** - forced opposing tracks dealt at start. 45 minutes, adversarial.
4. **Inheritance** - scenario mode. Handed a family mid-catastrophe. Almost no new code, best showcase of the trauma engine.

Demo ships modes 1 and 2 only.

---

## 8. CONTROLS AND UI

### Controls, every binding

- `Left click` on ground: move controlled sim
- `Left click` on object: open interaction radial
- `Right drag`: orbit camera
- `Scroll`: zoom
- `1` `2` `3`: speed 1x / 2x / 4x (Live mode)
- `SPACE`: pause / resume
- `TAB`: family tree
- `L`: open Ledger for selected character
- `C`: Chronicle feed
- `P`: propose Passage (requires both players)
- `ESC`: pause overlay

### Literal on-screen strings, all English

**Main menu**
- Logo: `THE LONG LINE`
- Subtitle: `EVERY GENERATION INHERITS THE LAST`
- Name field placeholder: `Your family name`, min 2 chars
- Buttons: `START A LINE` / `JOIN A LINE` / `HOW IT WORKS`
- Version line: `The Long Line v0.1`

**HUD**
- Need bars labelled: `Hunger` `Energy` `Hygiene` `Bladder` `Social` `Comfort`
- Clock: `Spring, Year 3 - Tuesday 14:20`
- Money: `kr 12,480`
- Mood chip, e.g. `Uneasy`

**Ledger panel**
- Header: `The Ledger of <name>`
- Empty state: `Nothing has marked them yet.`
- Row format: `Age 12 - Lost their mother - severity 0.85`
- Footer: `Marks fade. They do not disappear.`

**Chronicle feed**
- Header: `The Chronicle`
- Entry format: `In the autumn of Year 7, Margrethe outlived her second son.`
- Filter tabs: `Your line` / `Their line` / `The town`

**Family tree (TAB)**
- Columns: `NAME` / `BORN` / `DIED` / `MARKS`
- Living rows in full colour, dead rows greyed, your line marked `(yours)`

**Passage gate**
- `<name> wants to let the years pass.`
- Buttons: `Let them pass` / `Not yet`
- Progress: `Passing... Year 9 of 14`
- Interrupt: `Something happened. Stop here?`

**Notable event modal**
- Title varies, e.g. `A death in the family`
- Body: generated chronicle prose
- Buttons: `Play this day` / `Read on`

**Pause**
- `PAUSED` with controls reference and `BACK TO THE HOUSE`

---

## 9. TECH

- **Entry point:** call `get_website_creation_instructions` FIRST. It is required and it is the source of truth. Then `get_website_creation_bundle_file` for every reference it names.
- **Create:** `create_website` with `type: 'game'`, a game genre as `category`, no template. Pick a subdomain like `the-long-line`.
- **Stack:** React 19 + TanStack Start, single Cloudflare Worker.
- **D1** (enable it): characters, marks, genes, relationships, property, chronicle entries. This is a relational problem, use SQL properly.
- **Durable Object** (enable it): one per town. Authoritative clock and shared state.
- **R2** (enable it): GLBs, textures, audio.
- **Three.js** for rendering. Import via the project's normal dependency path.
- **Repo access:** `website_repo_access` for git URL and token. Clone, edit, commit, push.
- **Deploy:** `deploy_website` after every change. Nothing ships without it.
- **Publish:** ask the user first. Do not auto-publish.

---

## 10. BUILD ORDER

Do not reorder. Each phase must run before the next starts.

**Phase 0 - Read.** `get_website_creation_instructions`, then every bundle file it references. Confirm the stack matches this brief; if it does not, the instructions win and you flag the difference.

**Phase 1 - Headless simulation, no rendering.** Needs, advertisements, Ledger, Marks, propagation, genetics, the two clocks. Node test harness that runs 100 in-game years and prints a chronicle. **Do not proceed until the printed chronicle is interesting to read.** If it is boring here, no amount of 3D will save it. This is the single most important checkpoint in the build.

**Phase 2 - One room, one sim, real time.** Three.js scene, base rigged mesh, four pose archetypes, pathfinding on a grid, five objects. Sim autonomously fixes its own needs. No player input yet.

**Phase 3 - Player control and the full object set.** Interaction radial, queueing, roughly 20 objects, the full pose archetype set.

**Phase 4 - Generations.** Passage mode, birth, death, family tree, portrait rendering, chronicle UI.

**Phase 5 - Two players.** Durable Object, shared town, marriage market, bloodline merging.

**Phase 6 - Ambitions.** The three demo tracks, Tells, detection, accusation.

**Phase 7 - Art and audio pass.** Full asset generation under `STYLE_LOCK`, music, SFX, narrator.

**Phase 8 - Deploy, tune, deploy again.**

---

## 11. ACCEPTANCE CRITERIA FOR THE DEMO

- [ ] A 100-year headless run produces a chronicle a stranger would enjoy reading
- [ ] A sim left alone keeps itself alive for 3 in-game days without player input
- [ ] Two sims contest a single bathroom and the queue is legible on screen
- [ ] A child born to a grieving parent visibly starts with a propagated Mark, and the chronicle states the causal chain
- [ ] Passage runs 20 years in under 10 seconds and stops on a notable event
- [ ] Portraits show family resemblance across three generations
- [ ] Two browsers, two families, one town clock, one successful cross-family marriage
- [ ] Every generated asset visibly shares one style
- [ ] The game is deployed at a live URL

---

## 12. SCOPE DISCIPLINE

**Explicitly out of the demo, do not build:** careers with progression trees, create-a-character, pets, weather, seasons beyond a name label, multiple lots per family, skill trees, more than 20 objects, more than 3 ambitions, more than 6 needs, romance beyond marriage proposal, children beyond birth and inheritance.

Every one of those is how a project like this dies at 40 percent. If a feature is not in this brief, it is not in the demo. Write it down for later instead.
