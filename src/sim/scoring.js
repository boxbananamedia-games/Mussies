// Advertisement scoring. BRIEF section 2.2, verbatim:
//
//   score = advertised_delta
//         * need_deficit_weight(current_motive_value)
//         * trait_multiplier(sim, interaction)
//         / (1 + path_cost)
//
// An interaction may advertise several motives at once, so advertised_delta
// times the weight is summed across them. A negative delta lowers the score by
// itself, which is why bed.sleep costing hygiene needs no extra machinery.

import { needDeficitWeight, isExhausted } from "./needs.js";
import { meetsRequirements, advertisesNeed } from "./interactions.js";

/** Path cost per tile of straight-line distance. Tuning value. */
export const PATH_COST_PER_TILE = 0.1;

/** Ticks spent walking per tile. One tile per in-game minute. */
export const TICKS_PER_TILE = 1;

export function distance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function pathCost(sim, object) {
  return distance(sim.pos, object.pos) * PATH_COST_PER_TILE;
}

export function travelTicks(sim, object) {
  return distance(sim.pos, object.pos) * TICKS_PER_TILE;
}

/**
 * Temperament and Mark bias. BRIEF section 2.5 says temperament biases this,
 * section 2.3 gives Marks an `interaction_bias` keyed on things like
 * "any.social_positive".
 *
 * Both act through interaction tags rather than object or interaction ids, so a
 * new object inherits the right biases for free and no object gets special
 * cased. Returns 1 while no traits and no Marks exist. Steps 4 and 5 fill it in.
 */
export function traitMultiplier(sim, interaction) {
  let bias = 0;

  for (const tag of interaction.tags) {
    bias += sim.traitBias?.[tag] ?? 0;
    bias += sim.markBias?.[tag] ?? 0;
  }

  // Clamped so no single Mark can flip an advertisement's sign. A Mark makes a
  // sim reluctant, never repelled into the opposite behaviour.
  return Math.max(0.05, 1 + bias);
}

/**
 * The raw appeal of one advertisement to one sim, before availability.
 *
 * This is the brief's formula literally: advertised_delta, not the delta the
 * sim could actually collect. The difference was measured, because needs clamp
 * at 100 and so a +70 hygiene offer to a sim at 90 really only pays +10.
 *
 * Scoring the collectable amount instead was tried and is WORSE. Over three
 * in-game days it took a household from 42 interactions to 97, and crowded out
 * bed.sleep in favour of repeated naps and dozes, because discounting a large
 * offer against a nearly-full need makes every small offer competitive. The
 * brief's version leaves long restorative actions clearly dominant. Recorded in
 * PROGRESS.md under tuning so it is not re-tried blind.
 */
export function scoreAdvertisement(sim, object, interaction) {
  let delta = 0;
  for (const [need, amount] of Object.entries(interaction.advertises.motives)) {
    delta += amount * needDeficitWeight(sim.needs[need]);
  }

  return (delta * traitMultiplier(sim, interaction)) / (1 + pathCost(sim, object));
}

/**
 * Is this advertisement available to this sim right now?
 * Availability is about the object mutex and requirements. It is not about
 * appeal, which is what the score is for.
 */
export function isAvailable(world, sim, object, interaction) {
  if (!meetsRequirements(sim, interaction)) return false;

  const state = world.objectState.get(object.id);
  if (!state) return false;

  if (interaction.blocks) {
    const others = state.occupants.filter((id) => id !== sim.id);
    if (others.length >= interaction.capacity) return false;
  }
  return true;
}

/**
 * Choose what a sim does next. This is the entire AI, per the brief: pick the
 * highest scoring available advertisement. No behaviour tree, no per-object
 * state machine.
 *
 * @returns {{object: object, interaction: object, score: number}|null}
 */
export function chooseAdvertisement(world, sim, advertisements, options = {}) {
  // BRIEF section 2.1: below 15 Energy, sleep-seeking is forced. This is a rule
  // about a need, not about an object, so it stays a filter on the candidate
  // set rather than special-case logic anywhere.
  const forced = options.forceRest ?? isExhausted(sim.needs);

  let best = null;
  for (const { object, interaction } of advertisements) {
    if (forced && !advertisesNeed(interaction, "energy")) continue;
    if (!isAvailable(world, sim, object, interaction)) continue;

    const score = scoreAdvertisement(sim, object, interaction);

    // Note there is no "score must be positive" filter, and adding one would
    // break dt-equivalence. A sim that declines everything has no event
    // boundary, so a coarse Passage step would carry it idle through a whole
    // day while a fine Live step re-evaluated as its needs fell. Always
    // choosing the best available option, even a zero or net-negative one,
    // keeps a boundary on the calendar at all times. It is also true to life:
    // a sim with every need full still does something.
    //
    // Ties break on interaction id so a replayed seed is byte identical.
    if (
      best === null ||
      score > best.score ||
      (score === best.score && interaction.id < best.interaction.id)
    ) {
      best = { object, interaction, score };
    }
  }

  // If exhaustion filtered everything out, fall back to the unfiltered set
  // rather than standing still. A sim with nowhere to sleep still has to live.
  if (best === null && forced) {
    return chooseAdvertisement(world, sim, advertisements, { forceRest: false });
  }

  return best;
}
