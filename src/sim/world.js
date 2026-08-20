// tickWorld. The single clock. BRIEF section 2.6.
//
// There is no mode branch in here and there must never be one. Live mode calls
// tickWorld(world, DT_LIVE), Passage mode calls tickWorld(world, DT_PASSAGE),
// and the only legal place to know the difference is the renderer.
//
// Phase 1 step 2 scope: time advances, ages advance, needs decay. Advertisements
// (step 3), Marks (step 4), genetics and propagation (step 5) and the chronicle
// (step 6) hook into the marked seams below. The dt-agnostic contract is the
// thing to preserve when they do: continuous quantities integrate over dt,
// discrete events must be driven from a scheduled tick and not from "once per
// call", or a coarse step will silently skip them.

import { makeRng } from "./rng.js";
import { createNeeds, decayNeeds } from "./needs.js";
import { TICKS_PER_YEAR } from "./time.js";

/**
 * @param {object} opts
 * @param {string} opts.seed the world seed. Every chronicle is reproducible
 *   from this string alone.
 */
export function createWorld({ seed = "the-long-line" } = {}) {
  return {
    seed: String(seed),
    rng: makeRng(seed),
    tick: 0,
    sims: [],
    nextSimId: 1,
  };
}

/**
 * A minimal inhabitant. This factory moves to lifecycle.js in step 5, when
 * birth, genes and Ledgers exist. It is here now only so the clock has
 * something to act on.
 */
export function addSim(world, { name = "Unnamed", ageYears = 25, needs = {} } = {}) {
  const sim = {
    id: world.nextSimId,
    name,
    ageTicks: ageYears * TICKS_PER_YEAR,
    needs: createNeeds(needs),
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

  world.tick += dt;

  for (const sim of world.sims) {
    sim.ageTicks += dt;
    decayNeeds(sim.needs, dt, needRateMultipliers(sim));
  }

  // Seams, in the order they will be added:
  //   step 3  autonomy: score advertisements, run queued interactions
  //   step 4  marks: severity is analytic in years elapsed, never stepped
  //   step 5  lifecycle: illness seasons, debt warnings, birth, death
  //   step 6  chronicle: drain emitted events
  // Each must be dt-agnostic. If a system can only work at dt = 1, it belongs
  // in the renderer, not here.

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
