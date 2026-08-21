// The advertisement schema. BRIEF section 2.2.
//
// An interaction is a static declaration and nothing more. It does not contain
// behaviour, it contains what it offers. The whole AI is "pick the best offer",
// so if a situation seems to need special-case code for one object, the schema
// is missing a field and the field is what gets added. The brief says this
// outright and it is the rule this file exists to enforce.

import { NEEDS } from "./needs.js";
import { isPose } from "./poses.js";
import { TICKS_PER_YEAR } from "./time.js";

function simAgeYears(sim) {
  return sim.ageTicks / TICKS_PER_YEAR;
}

/**
 * Normalise and validate one interaction declaration.
 * Validation is strict on purpose: a typo in a need name or a pose archetype
 * would otherwise be a sim that quietly never fixes one of its needs, which is
 * close to impossible to spot in a 100 year chronicle.
 */
export function defineInteraction(decl) {
  const {
    id,
    label,
    slot,
    duration_ticks,
    requires = { skill: null, item: null },
    advertises = {},
    blocks = true,
    capacity = 1,
    tags = [],
    // Two fields the brief's own section 2.3 implies but its example omits.
    // Added under the rule the brief sets: when a situation seems to need
    // special-case logic, the schema is missing a field.
    //   cost   money required and spent. "a doctor interaction available,
    //          costs money". An unaffordable defuse is the difference between
    //          random punishment and tragedy.
    //   locked hidden until a Mark unlocks it, per the Mark effects `unlocks`.
    cost = 0,
    locked = false,
    // Income. Decided with the user 2026-08-20: money is earned through a work
    // interaction, so income is something a sim chooses inside the
    // advertisement system rather than a number the engine grants.
    pays = 0,
    // Working age. Not a career tree, which BRIEF section 12 excludes: just the
    // fact that a child cannot take a shift, which is what lets a household
    // have dependents and therefore become poor.
    minAge = 0,
  } = decl;

  if (!id || typeof id !== "string") throw new Error("interaction: id must be a string");
  if (!label) throw new Error(`interaction ${id}: label is required, it is player facing`);
  if (!isPose(slot)) throw new Error(`interaction ${id}: unknown pose archetype "${slot}"`);
  if (!Number.isFinite(duration_ticks) || duration_ticks <= 0) {
    throw new Error(`interaction ${id}: duration_ticks must be positive, got ${duration_ticks}`);
  }
  if (!Number.isFinite(capacity) || capacity < 1) {
    throw new Error(`interaction ${id}: capacity must be at least 1`);
  }

  const motives = advertises.motives ?? {};
  for (const need of Object.keys(motives)) {
    if (!NEEDS.includes(need)) {
      throw new Error(`interaction ${id}: advertises unknown need "${need}"`);
    }
  }

  return Object.freeze({
    id,
    label,
    slot,
    duration_ticks,
    requires: Object.freeze({ skill: requires.skill ?? null, item: requires.item ?? null }),
    advertises: Object.freeze({
      motives: Object.freeze({ ...motives }),
      // Most interactions emit nothing. Step 4 fills these in.
      marks: Object.freeze(advertises.marks ?? []),
      relationship: advertises.relationship ?? null,
    }),
    blocks,
    capacity,
    cost,
    locked,
    pays,
    minAge,
    // Not in the brief's example, added under the rule the brief itself sets:
    // traits and Marks need something to bias against that is not an object id.
    tags: Object.freeze([...tags]),
  });
}

/**
 * Can this sim do this at all? Distinct from whether it wants to.
 *
 * Seam for later phases. Skills are out of demo scope (BRIEF section 12 rules
 * out skill trees), and no Phase 1 interaction requires an item, so this is
 * true for now and the shape is what matters.
 */
export function meetsRequirements(sim, interaction) {
  if (interaction.minAge > 0 && simAgeYears(sim) < interaction.minAge) return false;
  const { skill, item } = interaction.requires;
  if (skill !== null && !(sim.skills?.[skill] > 0)) return false;
  if (item !== null && !(sim.inventory?.[item] > 0)) return false;
  return true;
}

/** Does this interaction offer any improvement to the given need? */
export function advertisesNeed(interaction, need) {
  return (interaction.advertises.motives[need] ?? 0) > 0;
}
