// The readable "before" and the actionable "during". BRIEF section 2.3.
//
// The brief's rule is absolute: "No Mark is ever applied without at least one
// prior tick where the player could see it coming." That is enforced by shape
// here, not by discipline. A threat cannot apply its Mark except by running out
// of stages, and entering stage zero emits a warning. So a warning always
// precedes the Mark, and a test asserts it rather than trusting it.
//
// Two things make this survive a skipped decade:
//
//   1. Stage transitions are scheduled boundaries, so the world loop stops at
//      each one and the warnings land on the right ticks in the right order,
//      whether dt is a minute or a day.
//   2. Random onsets are drawn as a next-event TIME, once, rather than rolled
//      per tick. Rolling per tick would mean a coarse step made fewer rolls
//      than a fine one and the two clocks would diverge. Drawing the next onset
//      makes the number of draws independent of dt.

import { TICKS_PER_DAY, DAYS_PER_YEAR, TICKS_PER_YEAR } from "./time.js";
import { appendMark } from "./marks.js";

/** One season, used for the debt escalation the brief specifies in seasons. */
export const SEASON_TICKS = (DAYS_PER_YEAR / 4) * TICKS_PER_DAY;

export const THREATS = {
  // "Illness runs a symptom season (visible moodlet, a doctor interaction
  // available, costs money)."
  illness: {
    label: "Illness",
    stages: [
      {
        name: "symptom_season",
        duration_ticks: 30 * TICKS_PER_DAY,
        moodlet: "Unwell",
        defuse: "clinic.see_doctor",
        warning: "has been feeling unwell",
      },
      {
        name: "worsening",
        duration_ticks: 20 * TICKS_PER_DAY,
        moodlet: "Ailing",
        defuse: "clinic.see_doctor",
        warning: "is getting worse, and has not seen a doctor",
      },
    ],
    onFail: { type: "chronic_illness", severity: 0.7, source: "an illness nobody treated" },
    // Mean years between onsets. Step 5 scales this by health predisposition
    // genes, which is what BRIEF section 2.5 means by "raise or lower the base
    // rate for specific illness events".
    meanYearsBetween: 22,
  },

  // "Debt runs three seasons of escalating warnings before foreclosure."
  debt: {
    label: "Debt",
    stages: [
      {
        name: "first_notice",
        duration_ticks: SEASON_TICKS,
        moodlet: "Worried",
        defuse: "desk.settle_debts",
        warning: "has had a first notice from the bank",
      },
      {
        name: "second_notice",
        duration_ticks: SEASON_TICKS,
        moodlet: "Anxious",
        defuse: "desk.settle_debts",
        warning: "has had a second notice, and the tone has changed",
      },
      {
        name: "final_notice",
        duration_ticks: SEASON_TICKS,
        moodlet: "Cornered",
        defuse: "desk.settle_debts",
        warning: "has had a final notice. The house is named in it",
      },
    ],
    onFail: { type: "foreclosure", severity: 0.8, source: "the house was taken" },
    // Opened by a condition, not a hazard roll: money below zero.
    meanYearsBetween: null,
  },

  // "A feud escalates through named stages, each with a defuse interaction."
  // Defined now, triggered in Phase 5. A feud needs a second family, and there
  // is not one until the town exists, so nothing opens this yet. Wiring it to a
  // fake antagonist would be worse than leaving it honest.
  feud: {
    label: "Feud",
    stages: [
      {
        name: "cold_words",
        duration_ticks: 2 * SEASON_TICKS,
        moodlet: "Slighted",
        defuse: "phone.make_amends",
        warning: "exchanged cold words with the other family",
      },
      {
        name: "open_quarrel",
        duration_ticks: 2 * SEASON_TICKS,
        moodlet: "Aggrieved",
        defuse: "phone.make_amends",
        warning: "is openly quarrelling now, and the town has noticed",
      },
      {
        name: "no_longer_speaking",
        duration_ticks: 2 * SEASON_TICKS,
        moodlet: "Estranged",
        defuse: "phone.make_amends",
        warning: "has stopped speaking to them entirely",
      },
    ],
    onFail: { type: "estranged_from_parent", severity: 0.6, source: "a feud nobody defused" },
    meanYearsBetween: null,
  },
};

export const EPS = 1e-9;

function spec(typeId) {
  const t = THREATS[typeId];
  if (!t) throw new Error(`threats: unknown threat type "${typeId}"`);
  return t;
}

/**
 * Draw the tick of the next onset for a hazard-driven threat.
 *
 * Exponential, so onsets are memoryless and the mean is honest. Drawn once per
 * onset rather than rolled per tick, which is what keeps the two clocks
 * identical: the number of random draws does not depend on dt.
 */
export function scheduleHazard(world, sim, typeId) {
  const { meanYearsBetween } = spec(typeId);
  if (!meanYearsBetween) return null;

  const u = Math.max(1e-12, sim.rng.float());
  const years = -Math.log(u) * meanYearsBetween;
  const at = world.tick + years * TICKS_PER_YEAR;
  sim.hazards[typeId] = at;
  return at;
}

/** Open a threat at its first stage. This is the warning the brief requires. */
export function openThreat(world, sim, typeId, { source = null } = {}) {
  if (sim.threats.some((t) => t.typeId === typeId)) return null; // already running

  const threat = {
    typeId,
    stage: 0,
    remaining: spec(typeId).stages[0].duration_ticks,
    openedTick: world.tick,
    source,
    warningsSeen: 0,
  };
  sim.threats.push(threat);
  emitWarning(world, sim, threat);
  return threat;
}

function emitWarning(world, sim, threat) {
  const stage = spec(threat.typeId).stages[threat.stage];
  threat.warningsSeen += 1;

  world.emit({
    type: "threat_warning",
    tick: world.tick,
    simId: sim.id,
    simName: sim.name,
    threat: threat.typeId,
    stage: stage.name,
    stageIndex: threat.stage,
    stagesTotal: spec(threat.typeId).stages.length,
    moodlet: stage.moodlet,
    defuse: stage.defuse,
    text: `${sim.name} ${stage.warning}.`,
  });
}

/** Ticks until this sim's next threat or hazard event, or Infinity. */
export function nextThreatBoundary(sim, tick) {
  let soonest = Infinity;
  for (const threat of sim.threats) {
    if (threat.remaining < soonest) soonest = threat.remaining;
  }
  for (const at of Object.values(sim.hazards)) {
    const until = at - tick;
    if (until < soonest) soonest = until;
  }
  return soonest;
}

export function advanceThreats(sim, slice) {
  for (const threat of sim.threats) threat.remaining -= slice;
}

/**
 * Resolve everything that has come due. A stage running out escalates to the
 * next one and emits its warning; running out of stages applies the Mark.
 */
export function resolveThreats(world, sim) {
  // Hazard onsets first, so an onset scheduled for exactly this tick opens
  // before any stage on the same tick is judged.
  for (const [typeId, at] of Object.entries(sim.hazards)) {
    if (at - world.tick > EPS) continue;
    openThreat(world, sim, typeId, { source: "onset" });
    scheduleHazard(world, sim, typeId);
  }

  for (let i = sim.threats.length - 1; i >= 0; i -= 1) {
    const threat = sim.threats[i];
    if (threat.remaining > EPS) continue;

    const { stages, onFail } = spec(threat.typeId);

    if (threat.stage + 1 < stages.length) {
      threat.stage += 1;
      threat.remaining = stages[threat.stage].duration_ticks;
      emitWarning(world, sim, threat);
      continue;
    }

    // Out of stages. The catastrophe lands, and by construction the sim has
    // seen one warning per stage before this point.
    sim.threats.splice(i, 1);
    appendMark(world, sim, {
      ...onFail,
      source: threat.source && threat.source !== "onset" ? threat.source : onFail.source,
    });
    world.emit({
      type: "threat_failed",
      tick: world.tick,
      simId: sim.id,
      simName: sim.name,
      threat: threat.typeId,
      warningsSeen: threat.warningsSeen,
      openedTick: threat.openedTick,
    });
  }
}

/**
 * An interaction completed. If it is the defuse for a running threat's current
 * stage, the threat closes. This is the "actionable during".
 */
export function tryDefuse(world, sim, interactionId) {
  for (let i = sim.threats.length - 1; i >= 0; i -= 1) {
    const threat = sim.threats[i];
    const stage = spec(threat.typeId).stages[threat.stage];
    if (stage.defuse !== interactionId) continue;

    sim.threats.splice(i, 1);
    world.emit({
      type: "threat_defused",
      tick: world.tick,
      simId: sim.id,
      simName: sim.name,
      threat: threat.typeId,
      atStage: stage.name,
      text: `${sim.name} dealt with it in time.`,
    });
    return threat;
  }
  return null;
}

/** Visible moodlets from running threats. BRIEF section 8 shows one mood chip. */
export function activeMoodlets(sim) {
  return sim.threats.map((t) => spec(t.typeId).stages[t.stage].moodlet);
}

/** The defuse interactions a sim currently has a reason to want. */
export function wantedDefuses(sim) {
  return new Set(sim.threats.map((t) => spec(t.typeId).stages[t.stage].defuse));
}

/**
 * How urgent each wanted defuse is, as a multiple of the base pull. A final
 * notice should outrank a first notice, so urgency rises with the stage. Where
 * two threats share a defuse, the more advanced one sets the urgency.
 */
export function defuseUrgency(sim) {
  const urgency = new Map();
  for (const threat of sim.threats) {
    const { stages } = spec(threat.typeId);
    const stage = stages[threat.stage];
    const scale = (threat.stage + 1) / stages.length;
    urgency.set(stage.defuse, Math.max(urgency.get(stage.defuse) ?? 0, scale));
  }
  return urgency;
}
