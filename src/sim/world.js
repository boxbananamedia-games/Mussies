// tickWorld. The single clock. BRIEF section 2.6.
//
// There is no mode branch in here and there must never be one. Live mode calls
// tickWorld(world, DT_LIVE), Passage mode calls tickWorld(world, DT_PASSAGE),
// and the only legal place to know the difference is the renderer.
//
// The loop is discrete-event rather than fixed-step. Continuous quantities
// (needs, age) integrate over the slice; discrete ones (an interaction
// finishing) happen at an exact boundary. So the world advances to the next
// boundary, resolves it, and repeats until dt is used up. One step of a whole
// day runs the same interactions in the same order as 1440 steps of a minute.
//
// Phase 1 step 3 scope: needs, advertisements, scoring, autonomy. Marks
// (step 4), genetics and propagation (step 5) and chronicle prose (step 6) hook
// into the marked seams.

import { makeRng } from "./rng.js";
import { createNeeds, decayNeeds } from "./needs.js";
import { TICKS_PER_YEAR } from "./time.js";
import { OBJECTS, allAdvertisements, createObjectState } from "./objects.js";
import { resolvePose } from "./poses.js";
import {
  EPS,
  beginActivity,
  nextBoundary,
  advanceActivity,
  resolveBoundaries,
} from "./autonomy.js";
import { recomputeMarkEffects } from "./marks.js";
import {
  createHousehold,
  householdMoney,
  financialPressure,
  accruePoverty,
  nextRentBoundary,
  chargeRentIfDue,
  debtJustOpened,
} from "./economy.js";
import {
  THREATS,
  scheduleHazard,
  openThreat,
  nextThreatBoundary,
  advanceThreats,
  resolveThreats,
  wantedDefuses,
  defuseUrgency,
} from "./threats.js";

// A single dt must not resolve more boundaries than this. It is a runaway
// guard, not a design limit: a zero-duration interaction or a mutex that never
// releases would otherwise spin forever inside one call.
const MAX_BOUNDARIES_PER_CALL = 1_000_000;

/**
 * @param {object} opts
 * @param {string} opts.seed the world seed. Every chronicle is reproducible
 *   from this string alone.
 * @param {function|null} opts.onEvent optional sink for simulation events. Left
 *   null, events are counted but not retained, which is what keeps a 100 year
 *   run from growing without bound.
 */
export function createWorld({
  seed = "the-long-line",
  objects = OBJECTS,
  onEvent = null,
  money = 12480, // the HUD's opening figure, BRIEF section 8
} = {}) {
  const world = {
    seed: String(seed),
    rng: makeRng(seed),
    tick: 0,
    sims: [],
    nextSimId: 1,
    objects,
    objectState: createObjectState(objects),
    advertisements: allAdvertisements(objects),
    household: createHousehold({ money }),
    markCounter: 0,
    onEvent,
    householdPressure: 0,
    stats: {
      events: 0,
      interactionsCompleted: 0,
      idleSlices: 0,
      marksApplied: 0,
      threatsOpened: 0,
      threatsDefused: 0,
      threatsFailed: 0,
    },
    emit(event) {
      this.stats.events += 1;
      switch (event.type) {
        case "interaction_complete":
          this.stats.interactionsCompleted += 1;
          break;
        case "mark_applied":
          this.stats.marksApplied += 1;
          break;
        case "threat_warning":
          if (event.stageIndex === 0) this.stats.threatsOpened += 1;
          break;
        case "threat_defused":
          this.stats.threatsDefused += 1;
          break;
        case "threat_failed":
          this.stats.threatsFailed += 1;
          break;
        default:
          break;
      }
      if (this.onEvent) this.onEvent(event);
    },

    // The HUD's single figure, BRIEF section 8. Money is owned per person and
    // pooled by the household, so this is a view over the pool rather than a
    // field. Assigning to it adjusts the shared reserve, which is what a
    // scenario or a test means by "this household has X".
    get money() {
      return householdMoney(this);
    },
    set money(value) {
      this.household.reserve += value - householdMoney(this);
    },
  };
  return world;
}

/**
 * A minimal inhabitant. This factory moves to lifecycle.js in step 5, when
 * birth, genes and Ledgers exist. It is here now only so the clock has
 * something to act on.
 */
export function addSim(
  world,
  { name = "Unnamed", ageYears = 25, needs = {}, pos, money = 0 } = {}
) {
  const sim = {
    id: world.nextSimId,
    name,
    // Owned individually so inheritance and dowry in Phase 5 have something
    // real to move. Spent through the household pool.
    money,
    financialPressure: 0,
    ageTicks: ageYears * TICKS_PER_YEAR,
    needs: createNeeds(needs),
    pos: pos ? { ...pos } : { x: 0, y: 0 },

    // Each sim draws from its own named substream, so one sim's luck never
    // depends on how many numbers another sim happened to draw first.
    rng: world.rng.fork(`sim/${world.nextSimId}`),

    // Autonomy state.
    activity: null,
    queue: [],
    pose: "idle",
    poseClip: resolvePose("idle"),

    // Marks. The Ledger is append-only; the three derived fields below are
    // recomputed from it and are what the simulation actually reads.
    ledger: [],
    needMultipliers: null,
    markBias: null,
    unlocks: null,

    // Threats in progress, and the scheduled tick of each hazard's next onset.
    threats: [],
    hazards: {},
    defuseWanted: null,
    defuseUrgency: null,

    // Seam. Step 5 fills traitBias from temperament genes.
    traitBias: null,
    skills: null,
    inventory: null,
  };
  world.nextSimId += 1;
  world.sims.push(sim);

  for (const typeId of Object.keys(THREATS)) {
    scheduleHazard(world, sim, typeId);
  }

  return sim;
}

export function ageYears(sim) {
  return sim.ageTicks / TICKS_PER_YEAR;
}

/**
 * Refresh the values derived from a sim's Ledger and running threats.
 *
 * Mark severity decays continuously, so the bias it exerts moves continuously
 * too and is recomputed per slice rather than cached. It is all analytic in the
 * tick, so this is cheap and cannot drift between the two clocks.
 */
function refreshDerived(world, sim) {
  if (sim.ledger.length > 0) recomputeMarkEffects(sim, world.tick);
  sim.financialPressure = world.householdPressure;
  const hasThreats = sim.threats.length > 0;
  sim.defuseWanted = hasThreats ? wantedDefuses(sim) : null;
  sim.defuseUrgency = hasThreats ? defuseUrgency(sim) : null;
}

/**
 * Advance the world by dt ticks.
 *
 * dt may be any positive size, fractional included. One call with dt = 1440
 * must land where 1440 calls with dt = 1 land, within floating point
 * tolerance. test/dt-equivalence.test.js holds that line.
 *
 * @param {object} world
 * @param {number} dt ticks
 */
export function tickWorld(world, dt) {
  if (!Number.isFinite(dt) || dt <= 0) {
    throw new RangeError(`tickWorld: dt must be a positive finite number, got ${dt}`);
  }

  let remaining = dt;
  let guard = 0;

  while (remaining > EPS) {
    // Derived values first, so a sim choosing this slice sees the right biases.
    world.householdPressure = financialPressure(world);
    for (const sim of world.sims) {
      refreshDerived(world, sim);
    }

    // Anyone idle picks something. Done before measuring the next boundary,
    // because starting an activity creates one.
    for (const sim of world.sims) {
      if (!sim.activity) beginActivity(world, sim);
    }

    // Advance to whichever comes first: the next event, or the end of dt.
    // Threat stages and hazard onsets are boundaries too, which is what keeps
    // the warnings landing on the right ticks under a coarse Passage step.
    let slice = remaining;
    for (const sim of world.sims) {
      const next = Math.min(nextBoundary(sim), nextThreatBoundary(sim, world.tick));
      if (next < slice) slice = next;
    }
    // Rent is a scheduled boundary too, so no dt can step over a rent day.
    const untilRent = nextRentBoundary(world);
    if (untilRent < slice) slice = untilRent;
    if (slice <= EPS) slice = Math.min(remaining, EPS);
    if (slice === remaining) world.stats.idleSlices += 1;

    world.tick += slice;
    for (const sim of world.sims) {
      sim.ageTicks += slice;
      decayNeeds(sim.needs, slice, sim.needMultipliers);
      advanceActivity(sim, slice);
      advanceThreats(sim, slice);
    }

    accruePoverty(world, slice);

    for (const sim of world.sims) {
      resolveBoundaries(world, sim);
      resolveThreats(world, sim);
    }

    chargeRentIfDue(world);

    // Debt opens on a condition rather than a hazard roll. Money only moves
    // when an interaction completes, which is a boundary, so checking here is
    // dt-agnostic. It marks everyone under the roof: a foreclosure is not one
    // person's event, and BRIEF section 1 item 4 is about inherited damage.
    if (debtJustOpened(world)) {
      for (const sim of world.sims) openThreat(world, sim, "debt", { source: "the house was taken" });
    }

    // Seams, in the order they will be added:
    //   step 5  lifecycle: birth, ageing into stages, death, propagation
    //   step 6  chronicle: notable event detection and the Passage halt
    // Each must resolve on a boundary or integrate over the slice. If a system
    // can only work at dt = 1, it belongs in the renderer, not here.

    remaining -= slice;

    guard += 1;
    if (guard > MAX_BOUNDARIES_PER_CALL) {
      throw new Error(
        `tickWorld: ${guard} boundaries in one call of dt=${dt}. Something has a zero duration or never releases its mutex.`
      );
    }
  }

  return world;
}

/**
 * Run many ticks. Passage mode is this with dt = DT_PASSAGE.
 * Returns the world for chaining.
 */
export function runTicks(world, dt, steps) {
  for (let i = 0; i < steps; i += 1) {
    tickWorld(world, dt);
  }
  return world;
}
