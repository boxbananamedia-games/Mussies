// Marks and the Ledger. BRIEF section 2.3.
//
// A Ledger is append-only. Nothing is ever removed and nothing ever heals to
// zero, which is BRIEF section 1 item 3. Severity is computed analytically from
// the elapsed years rather than stepped down each tick, both because the brief
// gives the formula that way and because a stepped version would make a coarse
// Passage step decay differently from many fine Live steps.

import { TICKS_PER_YEAR } from "./time.js";
import { NEEDS } from "./needs.js";

/**
 * The Mark catalog. A Mark instance takes its decay, floor, tags and effects
 * from here, so the numbers live in one table instead of at every call site.
 *
 * effects, per the brief:
 *   motive_decay      per-need decay adjustment. Negative means the need decays
 *                     more slowly, which is how section 2.1 describes
 *                     emotionally_distant slowing Social.
 *   interaction_bias  keyed "any.<tag>" or plain "<tag>". Read in
 *                     scoring.traitMultiplier through interaction tags, so no
 *                     object is ever special cased.
 *   unlocks           interaction ids this Mark makes available.
 */
export const MARK_TYPES = {
  grief_unresolved: {
    decay_rate: 0.004,
    residue_floor: 0.2,
    tags: ["loss", "family"],
    effects: {
      motive_decay: { social: -0.4 },
      interaction_bias: { "any.social_positive": -0.3, "any.work": -0.2 },
      unlocks: ["drinks_cabinet.drink_alone"],
    },
  },
  emotionally_distant: {
    decay_rate: 0.002,
    residue_floor: 0.25,
    tags: ["family"],
    effects: {
      motive_decay: { social: -0.5 },
      interaction_bias: { "any.social": -0.35, "any.social_positive": -0.2 },
      unlocks: [],
    },
  },
  fear_of_loss: {
    decay_rate: 0.003,
    residue_floor: 0.3,
    tags: ["loss", "childhood"],
    effects: {
      motive_decay: {},
      interaction_bias: { "any.social_positive": +0.15 },
      unlocks: [],
    },
  },
  resentful: {
    decay_rate: 0.0025,
    residue_floor: 0.2,
    tags: ["poverty", "family"],
    effects: {
      motive_decay: {},
      interaction_bias: { "any.social_positive": -0.25, "any.chore": -0.2, "any.work": -0.15 },
      unlocks: [],
    },
  },
  frugal: {
    decay_rate: 0.001,
    residue_floor: 0.35,
    tags: ["poverty"],
    effects: {
      motive_decay: {},
      interaction_bias: { "any.chore": +0.2, "any.vice": -0.3 },
      unlocks: [],
    },
  },
  shame_of_home: {
    decay_rate: 0.003,
    residue_floor: 0.15,
    tags: ["poverty", "home"],
    effects: {
      motive_decay: { comfort: +0.3 },
      interaction_bias: { "any.social": -0.2 },
      unlocks: [],
    },
  },
  vigilant: {
    decay_rate: 0.002,
    residue_floor: 0.25,
    tags: ["childhood"],
    effects: {
      motive_decay: { energy: +0.2 },
      interaction_bias: { "any.rest": -0.15 },
      unlocks: [],
    },
  },
  estranged_from_parent: {
    decay_rate: 0.002,
    residue_floor: 0.3,
    tags: ["family"],
    effects: {
      motive_decay: { social: -0.2 },
      interaction_bias: { "any.social_positive": -0.2 },
      unlocks: [],
    },
  },
  chronic_illness: {
    decay_rate: 0.0,
    residue_floor: 0.4,
    tags: ["health"],
    effects: {
      motive_decay: { energy: +0.5, hygiene: +0.2 },
      // The bias against "work" is what makes an illness cost a household
      // money rather than just mood. Without it a chronically ill sim worked
      // the same 331 shifts a year as a healthy one, and poverty could never
      // descend from hardship, which is what section 2.4's propagation table
      // assumes it does.
      interaction_bias: { "any.rest": +0.3, "any.work": -0.45 },
      unlocks: [],
    },
  },
  foreclosure: {
    decay_rate: 0.002,
    residue_floor: 0.3,
    tags: ["poverty", "home"],
    effects: {
      motive_decay: { comfort: +0.4 },
      interaction_bias: { "any.social": -0.25 },
      unlocks: ["drinks_cabinet.drink_alone"],
    },
  },
};

export const MARK_TYPE_NAMES = Object.keys(MARK_TYPES);

/**
 * Create a Mark. `severity` is the only value a caller normally supplies; the
 * rest comes from the catalog so that two Marks of the same type always behave
 * the same way.
 */
export function createMark(world, { type, source, severity, ageAtEvent, tags = [] }) {
  const spec = MARK_TYPES[type];
  if (!spec) throw new Error(`createMark: unknown Mark type "${type}"`);
  if (!source) throw new Error(`createMark ${type}: a source is required, the chronicle prints it`);
  if (!(severity > 0 && severity <= 1)) {
    throw new RangeError(`createMark ${type}: severity must be in (0, 1], got ${severity}`);
  }

  world.markCounter += 1;

  return Object.freeze({
    id: `mark_${String(world.markCounter).padStart(5, "0")}`,
    type,
    source,
    age_at_event: ageAtEvent,
    severity,
    decay_rate: spec.decay_rate,
    residue_floor: Math.min(spec.residue_floor, severity),
    tags: Object.freeze([...spec.tags, ...tags]),
    effects: spec.effects,
    created_tick: world.tick,
  });
}

/**
 * Current severity. BRIEF section 2.3, verbatim:
 *   max(residue_floor, severity - decay_rate * years_elapsed)
 *
 * Analytic in the elapsed time, so it cannot drift between the two clocks and
 * costs nothing to evaluate after a skipped decade.
 */
export function currentSeverity(mark, tick) {
  const yearsElapsed = (tick - mark.created_tick) / TICKS_PER_YEAR;
  return Math.max(mark.residue_floor, mark.severity - mark.decay_rate * yearsElapsed);
}

/** Append to the Ledger. There is no remove, by design. */
export function appendMark(world, sim, markSpec) {
  const mark = createMark(world, { ...markSpec, ageAtEvent: markSpec.ageAtEvent ?? ageOf(sim) });
  sim.ledger.push(mark);
  recomputeMarkEffects(sim, world.tick);

  world.emit({
    type: "mark_applied",
    tick: world.tick,
    simId: sim.id,
    simName: sim.name,
    markId: mark.id,
    markType: mark.type,
    source: mark.source,
    severity: mark.severity,
    ageAtEvent: mark.age_at_event,
  });

  return mark;
}

function ageOf(sim) {
  return Math.floor(sim.ageTicks / TICKS_PER_YEAR);
}

export function hasMark(sim, type, minSeverity = 0, tick = null) {
  return sim.ledger.some(
    (m) =>
      m.type === type &&
      (tick === null ? m.severity : currentSeverity(m, tick)) >= minSeverity
  );
}

export function marksOfType(sim, type) {
  return sim.ledger.filter((m) => m.type === type);
}

/** Strip the brief's "any." prefix from an interaction_bias key. */
function biasTag(key) {
  return key.startsWith("any.") ? key.slice(4) : key;
}

/**
 * Fold the whole Ledger into the two lookups the simulation actually reads:
 * per-need decay multipliers and per-tag interaction bias. Every Mark's
 * contribution scales with its current severity, so a Mark's grip loosens as it
 * decays but never quite lets go.
 *
 * Called whenever the Ledger changes and once per world slice, because severity
 * moves continuously.
 */
export function recomputeMarkEffects(sim, tick) {
  let needMultipliers = null;
  let markBias = null;
  const unlocks = new Set();

  // Effects are folded once per Mark TYPE, at the strongest current severity of
  // that type, rather than summed over every Mark in the Ledger.
  //
  // Summing was tried and is wrong. The Ledger is append-only by design, so a
  // sim who survives seven untreated illnesses across a long life accumulates
  // seven chronic_illness Marks, and their motive_decay effects compounded to
  // an Energy decay multiplier of 3.45. Suffering the same thing repeatedly
  // should deepen a wound, not multiply it without limit. The Ledger still
  // records all seven, and the chronicle can still tell you there were seven.
  const strongest = new Map();
  for (const mark of sim.ledger) {
    const severity = currentSeverity(mark, tick);
    const held = strongest.get(mark.type);
    if (!held || severity > held.severity) strongest.set(mark.type, { mark, severity });
  }

  for (const { mark, severity } of strongest.values()) {
    const { motive_decay = {}, interaction_bias = {}, unlocks: markUnlocks = [] } = mark.effects;

    for (const [need, adjustment] of Object.entries(motive_decay)) {
      if (!NEEDS.includes(need)) continue;
      needMultipliers ??= {};
      needMultipliers[need] = (needMultipliers[need] ?? 1) + adjustment * severity;
    }

    for (const [key, bias] of Object.entries(interaction_bias)) {
      markBias ??= {};
      const tag = biasTag(key);
      markBias[tag] = (markBias[tag] ?? 0) + bias * severity;
    }

    for (const id of markUnlocks) unlocks.add(id);
  }

  // A need may be slowed or hastened but never reversed or frozen entirely.
  if (needMultipliers) {
    for (const need of Object.keys(needMultipliers)) {
      needMultipliers[need] = Math.max(0.1, needMultipliers[need]);
    }
  }

  sim.needMultipliers = needMultipliers;
  sim.markBias = markBias;
  sim.unlocks = unlocks.size > 0 ? unlocks : null;

  return sim;
}

/** Ledger panel rows, BRIEF section 8: "Age 12 - Lost their mother - severity 0.85". */
export function ledgerRows(sim, tick) {
  return sim.ledger.map((mark) => ({
    age: mark.age_at_event,
    source: mark.source,
    type: mark.type,
    severity: currentSeverity(mark, tick),
  }));
}

export function formatLedgerRow(row) {
  return `Age ${row.age} - ${row.source} - severity ${row.severity.toFixed(2)}`;
}
