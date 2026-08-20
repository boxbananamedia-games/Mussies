# RUNBOOK: HOW TO BUILD THE LONG LINE

You are building a game. This file governs **how** you work. `BRIEF.md` in the same folder governs **what** you build. Read both before doing anything.

If the two ever conflict, this runbook wins on process and `BRIEF.md` wins on design.

Style rule for everything you write, including commit messages and in-game text: regular hyphens only. No em dashes, no en dashes.

---

## 1. THE STANDING RULES

These apply to every session, forever, without being restated.

1. **Enter plan mode at the start of every phase.** Shift+Tab until the status bar shows plan mode, or start the session with `claude --permission-mode plan`. Produce a plan. Wait for approval. Only then edit.
2. **Re-read `BRIEF.md` at the start of every phase.** Do not work from your memory of it. Context gets compacted and the scope discipline section is the first thing to fall out.
3. **Update `PROGRESS.md` at the end of every phase.** This is the durable state of the project. Assume the next session starts with zero memory of this one.
4. **Deploy after every change** with `deploy_website`. A change that is not deployed does not exist.
5. **Never publish.** `publish_website` requires explicit user permission, every time.
6. **If it is not in `BRIEF.md`, it is not in the demo.** Write it in `PROGRESS.md` under "Deferred" instead of building it.

---

## 2. THE PLAN MODE PROTOCOL

Plan mode is a permission boundary, not a formality. Write and edit tools are blocked at the permission layer, and so are MCP tools that modify state. That is intended. Do not try to route around it.

**A phase plan must contain, in this order:**

1. **Reconciliation** - what you read this phase, and any place the real repo or the Higgsfield instructions contradict `BRIEF.md`. State the contradiction plainly. Do not silently adapt.
2. **File manifest** - every file you will create or modify, with one line on what each does.
3. **Order of work** - the sequence, with the first runnable checkpoint marked.
4. **Verification** - how you will prove the phase works, and which acceptance criteria from `BRIEF.md` section 11 it satisfies.
5. **Open questions** - anything you had to guess. If there are none, say so explicitly, because there usually are some.
6. **Cost** - if the phase spends Higgsfield credits, estimate the number of generations before asking for approval.

**Plan one phase at a time.** Do not plan Phase 4 during Phase 1. You will not know whether Phase 1 produced something worth continuing until it runs.

**Drop out of plan mode once approved.** Inside a phase, accept-edits is the right mode. Per-edit review on a phase of mechanical type-and-table work is friction with no benefit.

**Return to plan mode mid-phase if you drift** - if you discover the plan was wrong, Shift+Tab back in, re-read current file state, and produce a revised plan for what remains. This is normal, not a failure.

---

## 3. PHASE 0 - SPECIAL INSTRUCTIONS

Phase 0 is pure research. Start the session in plan mode and stay there for all of it.

1. Call `get_website_creation_instructions`. This is required and it is the source of truth for the stack.
2. Call `get_website_creation_bundle_file` for **every** reference the instructions name. Read all of them. Do not skim.
3. Compare what you read against `BRIEF.md` section 9 (Tech). That section was written from tool descriptions by someone who had never seen the scaffold. **Assume parts of it are wrong.** Specifically verify:
   - The framework and file layout
   - How D1, R2 and Durable Objects are enabled (the brief says they are disabled by default)
   - Whether Three.js can be added and how dependencies are declared
   - The correct game `category` slug (call `list_website_categories`)
   - The real names of the asset generation tools, since the brief's model IDs may have moved
4. Call `models_explore` for the 3D, image and audio models named in the brief. Confirm they exist and confirm their parameter names.
5. Call `animation_actions` and page past the first 60 results (`after: "60"`) to complete the pose table. Also query `group: "WalkAndRun"` for locomotion clips, which the brief is missing.

**`create_website` will be blocked while you are in plan mode.** That is correct. Do not exit plan mode to run it. Present the Phase 0 findings plus the Phase 1 plan, get approval, then create.

**Phase 0 output:** a written reconciliation report. Every difference between `BRIEF.md` and reality, with your recommendation for each. This report is more valuable than any code you could write today.

---

## 4. REPO BOOTSTRAP

Immediately after `create_website` succeeds and the repo is cloned, before writing any game code:

1. Copy `BRIEF.md` and `RUNBOOK.md` into `docs/` in the repo.
2. Apply the Phase 0 reconciliation to `docs/BRIEF.md` as an edit, with a clearly marked `## CORRECTIONS FROM PHASE 0` section at the top listing what changed and why. Do not rewrite the original silently.
3. Create `docs/PROGRESS.md` from the template in section 7.
4. Commit: `docs: brief, runbook, phase 0 reconciliation`
5. Push and deploy the untouched scaffold once, so you know the deploy pipeline works before you have any code to blame.

That last step matters. Verify the boring path first.

---

## 5. PHASE GATES

A phase is not done because the code runs. It is done when its gate passes.

| Phase | Gate |
|---|---|
| 0 | Reconciliation report written and approved by the user |
| 1 | **User has read a 100-year chronicle and said it is interesting.** You cannot judge this yourself. Print it, hand it over, wait. |
| 2 | A sim survives 3 in-game days unattended, on screen, without getting stuck |
| 3 | User can play an in-game day and it is not annoying |
| 4 | Three generations exist with visible family resemblance in rendered portraits |
| 5 | Two browsers, one town clock, one successful cross-family marriage |
| 6 | A hidden Ambition can be detected, accused, and the accusation can be wrong |
| 7 | Every asset visibly shares one style, no outliers |
| 8 | Live URL, all of section 11 checked |

**Phase 1 is the whole project.** If the printed chronicle is boring, stop and fix the simulation. Do not proceed to 3D hoping it will help. It will not.

---

## 6. STOP AND ASK

Halt and ask the user before:

- Spending Higgsfield credits on any generation batch (state the count and the estimated cost)
- Deviating from `BRIEF.md` in any way that changes the design rather than the implementation
- Adding anything from the "explicitly out of the demo" list in section 12
- Exceeding 20 objects, 6 needs, or 3 ambitions
- Publishing anything
- Any decision where you would otherwise write "I'll assume..."

Asking costs one message. Guessing wrong costs a phase.

---

## 7. PROGRESS.MD TEMPLATE

Create this at bootstrap and update it at the end of every phase.

```markdown
# PROGRESS

## Current phase
Phase N - <name>. Status: planning | building | gate pending | done

## Done
- Phase 0: reconciliation complete, see docs/BRIEF.md CORRECTIONS section
- ...

## Key decisions made
- <decision> - <why> - <date>

## Known problems
- <thing that is broken or fragile>

## Deferred (not in demo, do not build)
- <feature> - requested <when> - <why deferred>

## Corrections to BRIEF.md
- <what the brief got wrong and what is true instead>

## Tuning values currently in use
- Need decay rates: <values>
- need_deficit_weight exponent: <value>
- Ticks per in-game hour: <value>

## Next session should start by
<one sentence>
```

---

## 8. CONTEXT MANAGEMENT

- **Delegate exploration to subagents.** Reading the Higgsfield bundle files, or later grepping a large codebase, should happen in a subagent so only the findings come back into main context.
- **Do not hold `BRIEF.md` in context permanently.** Re-read the sections you need, when you need them.
- **If you notice you are working from memory of the brief rather than the file, stop and re-read.** This is the main failure mode of a long multi-session build.

---

## 9. PHASE SUMMARY

Detail lives in `BRIEF.md` section 10. This is the map.

| Phase | What | Renders? |
|---|---|---|
| 0 | Read and reconcile | no |
| 1 | Headless simulation, needs, advertisements, Ledger, propagation, genetics, two clocks | no |
| 2 | One room, one sim, autonomous, Three.js | yes |
| 3 | Player control, full object set, full pose set | yes |
| 4 | Generations, Passage, family tree, portraits, chronicle | yes |
| 5 | Two players, Durable Object, shared town, bloodline merging | yes |
| 6 | Ambitions, Tells, detection, accusation | yes |
| 7 | Art and audio pass under STYLE_LOCK | yes |
| 8 | Deploy, tune, deploy again | yes |

---

## 10. FIRST MESSAGE OF EVERY SESSION

Start by reading `docs/PROGRESS.md`, then the relevant section of `docs/BRIEF.md`, then say what phase you are on and what you intend to do. Then enter plan mode.
