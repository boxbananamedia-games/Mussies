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
export function createWorld({ seed = "the-long-line", objects = OBJECTS, onEvent = null } = {}) {
  const world = {
    seed: String(seed),
    rng: makeRng(seed),
    tick: 0,
    sims: [],
    nextSimId: 1,
    objects,
    objectState: createObjectState(objects),
    advertisements: allAdvertisements(objects),
    onEvent,
    stats: { events: 0, interactionsCompleted: 0, idleSlices: 0 },
    emit(event) {
      this.stats.events += 1;
      if (event.type === "interaction_complete") this.stats.interactionsCompleted += 1;
      if (this.onEvent) this.onEvent(event);
    },
  };
  return world;
}

/**
 * A minimal inhabitant. This factory moves to lifecycle.js in step 5, when
 * birth, genes and Ledgers exist. It is here now only so the clock has
 * something to act on.
 */
export function addSim(world, { name = "Unnamed", ageYears = 25, needs = {}, pos } = {}) {
  const sim = {
    id: world.nextSimId,
    name,
    ageTicks: ageYears * TICKS_PER_YEAR,
    needs: createNeeds(needs),
    pos: pos ? { ...pos } : { x: 0, y: 0 },

    // Autonomy state.
    activity: null,
    queue: [],
    pose: "idle",
    poseClip: resolvePose("idle"),

    // Seams. Step 4 fills markBias from the Ledger, step 5 fills traitBias
    // from temperament genes. Both are read in scoring.traitMultiplier.
    traitBias: null,
    markBias: null,
    skills: null,
    inventory: null,
  };
  world.nextSimId += 1;
  world.sims.push(sim);
  return sim;
}

export function ageYears(sim) {
  return sim.ageTicks / TICKS_PER_YEAR;
}

/**
 * Per-need rate multipliers for one sim, 1 being normal.
 *
 * Seam for step 4. Marks act on need decay through here, so nothing downstream
 * needs a special case: an emotionally_distant Mark returns { social: 0.6 }.
 * Returns null while no Marks exist.
 */
function needRateMultipliers(_sim) {
  return null;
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
    // Anyone idle picks something. Done before measuring the next boundary,
    // because starting an activity creates one.
    for (const sim of world.sims) {
      if (!sim.activity) beginActivity(world, sim);
    }

    // Advance to whichever comes first: the next event, or the end of dt.
    let slice = remaining;
    for (const sim of world.sims) {
      const next = nextBoundary(sim);
      if (next < slice) slice = next;
    }
    if (slice <= EPS) slice = Math.min(remaining, EPS);
    if (slice === remaining) world.stats.idleSlices += 1;

    world.tick += slice;
    for (const sim of world.sims) {
      sim.ageTicks += slice;
      decayNeeds(sim.needs, slice, needRateMultipliers(sim));
      advanceActivity(sim, slice);
    }

    for (const sim of world.sims) {
      resolveBoundaries(world, sim);
    }

    // Seams, in the order they will be added:
    //   step 4  marks: severity is analytic in years elapsed, never stepped
    //   step 5  lifecycle: illness seasons, debt warnings, birth, death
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
