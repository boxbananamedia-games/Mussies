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
