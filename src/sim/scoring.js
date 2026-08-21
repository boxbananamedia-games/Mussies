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
import { canAfford } from "./economy.js";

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
 * Base pull of a threat's defuse while the threat is running. Tuning value.
 *
 * Deliberately above WAGE_URGENCY, so that a household which is merely short of
 * savings goes to the doctor rather than to work. It is NOT above wage pull at
 * full pressure, so a household actually in the red works instead of seeking
 * treatment. That ordering is grim and it is meant to be: it is how an illness
 * becomes a consequence of poverty rather than an unrelated die roll.
 */
export const DEFUSE_URGENCY = 120;

/**
 * The "actionable during" half of BRIEF section 2.3, as an ADDITIVE term.
 *
 * It has to be additive. Making it a multiplier was tried and is wrong: seeing
 * a doctor costs energy and pays little comfort, so its motive score is
 * negative, and multiplying a negative number by 8 pushes it further down the
 * ranking rather than up. Measured over 100 years, no sim ever went to the
 * clinic and every illness ran its full course: seven untreated illnesses,
 * zero doctor visits. A symptom season the sim cannot be motivated to act on is
 * exactly the decorative countdown the brief warns against.
 *
 * Wanting to fix a crisis is not a motive appetite, so it does not belong
 * inside the motive sum at all. Later stages pull harder, because a final
 * notice should outrank a first one.
 */
export function defuseBonus(sim, interaction) {
  if (!sim.defuseWanted?.has(interaction.id)) return 0;
  return DEFUSE_URGENCY * (sim.defuseUrgency?.get(interaction.id) ?? 1);
}

/**
 * Base pull of paid work at full financial pressure. Tuning value.
 *
 * Swept over 55, 35, 25, 18 and 12. Solvency is almost completely insensitive
 * to it: every value produced 160 shifts a year and the same balance after 30
 * years, because the pull is a negative feedback controller and a weaker pull
 * just means the sim goes to work slightly later. 25 is chosen for being the
 * same size as a strong motive score rather than an order of magnitude above
 * one, so work competes with needs instead of overruling them.
 */
export const WAGE_URGENCY = 25;

/**
 * The pull of paid work, additive for the same reason the defuse bonus is: a
 * shift costs Energy, Social, Comfort and Hygiene and pays no motive at all,
 * so its motive score is always negative and no multiplier could ever raise it.
 *
 * There is deliberately no seventh "money" need. BRIEF section 12 caps needs at
 * six and RUNBOOK section 6 makes exceeding that a stop-and-ask, so financial
 * pressure is a property of the household rather than an appetite of the sim.
 *
 * The pressure comes from economy.financialPressure: zero once the household
 * holds its savings target, rising as that is missed, above 1 in the red. So a
 * comfortable sim stops going to work and a broke one wants little else, and
 * the cycle between those two states is where poverty comes from.
 */
export function wageBonus(sim, interaction) {
  if (interaction.pays <= 0) return 0;
  return WAGE_URGENCY * (sim.financialPressure ?? 0);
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

  // trait_multiplier applies to the pulls as well as to the motive sum, not
  // just to the motive sum. That matters: the pulls are additive, so a Mark
  // biasing against the "work" tag had no effect on them at all, and a
  // chronically ill sim worked 3308 shifts a decade against a healthy sim's
  // 3309. Illness with no economic consequence breaks the causal chain the
  // brief's propagation table is built on, where poverty descends from
  // hardship. Marks have to be able to reach the decision to go to work.
  const pull = defuseBonus(sim, interaction) + wageBonus(sim, interaction);

  // Distance discounts everything, so a far clinic is still worse than a near
  // one, but a crisis is not talked out of itself by the walk.
  return ((delta + pull) * traitMultiplier(sim, interaction)) / (1 + pathCost(sim, object));
}

/**
 * Is this advertisement available to this sim right now?
 * Availability is about the object mutex and requirements. It is not about
 * appeal, which is what the score is for.
 */
export function isAvailable(world, sim, object, interaction) {
  if (!meetsRequirements(sim, interaction)) return false;

  // Locked until a Mark unlocks it. BRIEF section 2.3, Mark effects `unlocks`.
  if (interaction.locked && !sim.unlocks?.has(interaction.id)) return false;

  // Cannot afford it. This is what makes an untreated illness a tragedy rather
  // than a punishment: the doctor was there, and the money was not. Checked
  // against the whole household pool, not the sim's own pocket.
  if (interaction.cost > 0 && !canAfford(world, interaction.cost)) return false;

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
