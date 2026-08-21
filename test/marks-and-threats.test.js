// Marks, the Ledger, and the foreseeability rule. BRIEF section 2.3.
//
// The rule under test is the absolute one: "No Mark is ever applied without at
// least one prior tick where the player could see it coming." That is asserted
// against a full century of simulation rather than argued for in a comment.

import test from "node:test";
import assert from "node:assert/strict";

import { TICKS_PER_DAY, TICKS_PER_YEAR } from "../src/sim/time.js";
import { NEEDS } from "../src/sim/needs.js";
import { createWorld, addSim, tickWorld, runTicks } from "../src/sim/world.js";
import {
  MARK_TYPES,
  appendMark,
  currentSeverity,
  recomputeMarkEffects,
  hasMark,
  ledgerRows,
  formatLedgerRow,
} from "../src/sim/marks.js";
import { THREATS, openThreat, activeMoodlets } from "../src/sim/threats.js";
import { scoreAdvertisement, defuseBonus, isAvailable } from "../src/sim/scoring.js";
import { findInteraction } from "../src/sim/objects.js";

const TOLERANCE = 1e-9;

/** Advance to an exact tick total, whatever dt is, so spans are comparable. */
function runExactly(world, dt, totalTicks) {
  const steps = Math.floor(totalTicks / dt);
  runTicks(world, dt, steps);
  const remainder = totalTicks - steps * dt;
  if (remainder > 1e-9) tickWorld(world, remainder);
  return world;
}

/**
 * A household, run for a span.
 *
 * `ages` matters more than `money` now that there is an income. A lone adult
 * out-earns their upkeep whatever they start with, so hardship has to come from
 * dependents: people who consume upkeep and are too young to work. One adult
 * supporting six children is structurally insolvent and is what the poverty
 * cases below use.
 */
function collect(seed, { money, years, dt = TICKS_PER_DAY, ages = [20] } = {}) {
  const events = [];
  const world = createWorld({ seed, money, onEvent: (e) => {
    if (e.type !== "interaction_complete") events.push(e);
  } });
  const sims = ages.map((ageYears, n) =>
    addSim(world, { name: n === 0 ? "Johan" : `Child ${n}`, ageYears })
  );
  runExactly(world, dt, years * TICKS_PER_YEAR);
  return { world, sim: sims[0], sims, events };
}

/** One adult, six young children. Cannot cover its own upkeep. */
const INSOLVENT = [30, 6, 5, 3, 2, 1, 0];

// These two runs are the expensive part of the suite: the insolvent household
// is seven sims, and the world loop visits every sim at every event boundary,
// so cost grows with the square of the household. Computed once and shared,
// which took the three tests below from 119 seconds to about 15.
let insolventRun = null;
function insolvent() {
  insolventRun ??= collect("hardship", { years: 20, ages: INSOLVENT });
  return insolventRun;
}

let solventRun = null;
function solvent() {
  solventRun ??= collect("hardship", { years: 20, ages: [30] });
  return solventRun;
}

// ------------------------------------------------------- the absolute rule

test("no Mark ever arrives without a prior warning, across twenty years", () => {
  const { world, events } = insolvent();

  assert.ok(world.stats.marksApplied > 3, `expected real hardship, got ${world.stats.marksApplied}`);

  const warningsSeen = [];
  for (const event of events) {
    if (event.type === "threat_warning") {
      warningsSeen.push(event);
      continue;
    }
    if (event.type !== "mark_applied") continue;

    const priorForThisSim = warningsSeen.filter(
      (w) => w.simId === event.simId && w.tick < event.tick
    );
    assert.ok(
      priorForThisSim.length > 0,
      `${event.markType} at tick ${event.tick} arrived with no prior warning`
    );
  }
});

test("a failed threat has been warned about once per stage", () => {
  const { events } = insolvent();
  const failures = events.filter((e) => e.type === "threat_failed");
  assert.ok(failures.length > 0, "expected at least one threat to run its course");

  for (const failure of failures) {
    assert.equal(
      failure.warningsSeen,
      THREATS[failure.threat].stages.length,
      `${failure.threat} failed after ${failure.warningsSeen} warnings`
    );
  }
});

test("means decide whether a defuse can be used, on the same seed", () => {
  const coping = solvent();
  const struggling = insolvent();

  assert.equal(coping.world.stats.threatsFailed, 0, "a household that copes loses nobody");
  assert.ok(struggling.world.stats.threatsFailed > 0, "an insolvent one does not cope");
  assert.ok(
    struggling.world.stats.threatsFailed > coping.world.stats.threatsFailed,
    "hardship has to cost more than comfort does"
  );

  // The adult's illness onsets are identical in both, because each sim draws
  // from its own substream. Same dice, different means, different outcome:
  // that is the brief's distinction between random punishment and foreseeable
  // catastrophe you could not afford to prevent.
  const onsets = (r) =>
    r.events
      .filter(
        (e) =>
          e.type === "threat_warning" &&
          e.stageIndex === 0 &&
          e.threat === "illness" &&
          e.simId === 1
      )
      .map((e) => e.tick);
  assert.deepEqual(onsets(struggling).slice(0, 2), onsets(coping).slice(0, 2));
});

test("an unaffordable defuse is genuinely unavailable, not merely unappealing", () => {
  const world = createWorld({ seed: "broke", money: 10 });
  const sim = addSim(world, { name: "Broke" });
  const { object, interaction } = findInteraction("clinic.see_doctor");

  assert.equal(isAvailable(world, sim, object, interaction), false, "cannot afford it");
  world.money = 5000;
  assert.equal(isAvailable(world, sim, object, interaction), true, "now it can");
});

// ------------------------------------------------- the additive defuse bonus

test("a defuse is chosen even though its motive score is negative", () => {
  // Regression test. The defuse pull was a multiplier first, which pushed a
  // net-negative advertisement further DOWN the ranking. Over a century that
  // produced seven untreated illnesses and zero doctor visits.
  const world = createWorld({ seed: "additive", money: 5000 });
  const sim = addSim(world, { name: "Ill" });
  const { object, interaction } = findInteraction("clinic.see_doctor");

  const before = scoreAdvertisement(sim, object, interaction);
  assert.equal(defuseBonus(sim, interaction), 0, "no threat, no bonus");

  openThreat(world, sim, "illness");
  tickWorld(world, 1);

  assert.ok(defuseBonus(sim, interaction) > 0, "a running threat wants its defuse");
  assert.ok(
    scoreAdvertisement(sim, object, interaction) > before,
    "the bonus must raise the score, whatever sign the motive part has"
  );
  assert.equal(sim.activity.interactionId, "clinic.see_doctor", `chose ${sim.activity?.interactionId}`);
});

test("a later stage pulls harder than an earlier one", () => {
  const world = createWorld({ seed: "urgency", money: 5000 });
  const sim = addSim(world, { name: "Debtor" });
  const { interaction } = findInteraction("desk.settle_debts");

  const threat = openThreat(world, sim, "debt");
  tickWorld(world, 1);
  const atFirst = defuseBonus(sim, interaction);

  threat.stage = THREATS.debt.stages.length - 1;
  tickWorld(world, 1);
  assert.ok(defuseBonus(sim, interaction) > atFirst, "a final notice should outrank a first");
});

// --------------------------------------------------------- severity and decay

test("severity decays toward the floor and never below it", () => {
  const world = createWorld({ seed: "decay" });
  const sim = addSim(world, { name: "Bearer" });
  const mark = appendMark(world, sim, {
    type: "grief_unresolved",
    source: "Lost their mother",
    severity: 0.85,
  });

  assert.equal(currentSeverity(mark, world.tick), 0.85);

  const spec = MARK_TYPES.grief_unresolved;
  const after10 = currentSeverity(mark, world.tick + 10 * TICKS_PER_YEAR);
  assert.ok(Math.abs(after10 - (0.85 - spec.decay_rate * 10)) < TOLERANCE, "linear in years");

  // Worth knowing: at 0.004 a year from 0.85, grief takes (0.85 - 0.2) / 0.004
  // = 162 years to reach its floor, which is longer than any life in the game.
  // Within one lifetime grief barely decays at all. That is consistent with
  // BRIEF section 1 item 3 and it is deliberate, but it does mean decay_rate is
  // close to inert for this Mark type and is a tuning question for the gate.
  const yearsToFloor = (0.85 - spec.residue_floor) / spec.decay_rate;
  assert.ok(yearsToFloor > 120, `grief reaches its floor in ${yearsToFloor} years`);
  assert.ok(
    currentSeverity(mark, world.tick + 100 * TICKS_PER_YEAR) > spec.residue_floor,
    "a century is not enough to wear it down to the floor"
  );

  // Exactly at the crossover the two expressions differ by one float ulp, so
  // the boundary is checked with tolerance and the clamp itself is checked
  // past it.
  assert.ok(
    Math.abs(currentSeverity(mark, world.tick + yearsToFloor * TICKS_PER_YEAR) - spec.residue_floor) <
      TOLERANCE
  );

  // BRIEF section 1 item 3: nothing heals to zero, ever.
  for (const years of [yearsToFloor + 1, 1000, 100000]) {
    assert.equal(
      currentSeverity(mark, world.tick + years * TICKS_PER_YEAR),
      spec.residue_floor,
      `after ${years} years it must rest on the floor, never below`
    );
  }
});

test("severity is analytic, so it cannot drift between the two clocks", () => {
  const build = () => {
    const world = createWorld({ seed: "drift" });
    const sim = addSim(world, { name: "Bearer" });
    appendMark(world, sim, { type: "grief_unresolved", source: "Lost their mother", severity: 0.9 });
    return { world, sim };
  };

  const fine = build();
  runTicks(fine.world, 60, 24 * 30); // thirty days, hour by hour
  const coarse = build();
  runTicks(coarse.world, TICKS_PER_DAY, 30); // thirty days, one step each

  assert.ok(Math.abs(fine.world.tick - coarse.world.tick) < TOLERANCE);
  assert.ok(
    Math.abs(
      currentSeverity(fine.sim.ledger[0], fine.world.tick) -
        currentSeverity(coarse.sim.ledger[0], coarse.world.tick)
    ) < TOLERANCE,
    "the same Mark at the same tick must have the same severity"
  );
});

test("the Ledger is append-only and keeps every Mark", () => {
  const world = createWorld({ seed: "ledger" });
  const sim = addSim(world, { name: "Bearer" });

  for (let i = 0; i < 5; i += 1) {
    appendMark(world, sim, { type: "chronic_illness", source: "an illness nobody treated", severity: 0.7 });
    runTicks(world, TICKS_PER_DAY, 1);
  }

  assert.equal(sim.ledger.length, 5, "nothing is ever removed");
  const ids = new Set(sim.ledger.map((m) => m.id));
  assert.equal(ids.size, 5, "every Mark has its own id");
  assert.ok(Object.isFrozen(sim.ledger[0]), "a Mark is not editable after the fact");
});

// ------------------------------------------------------------- Mark effects

test("effects do not compound across repeats of the same Mark type", () => {
  // Regression test. Summing every Mark in the Ledger took a sim who survived
  // eight untreated illnesses to an Energy decay multiplier of 3.45.
  const world = createWorld({ seed: "compound" });
  const one = addSim(world, { name: "One" });
  const many = addSim(world, { name: "Many" });

  appendMark(world, one, { type: "chronic_illness", source: "illness", severity: 0.7 });
  for (let i = 0; i < 8; i += 1) {
    appendMark(world, many, { type: "chronic_illness", source: "illness", severity: 0.7 });
  }

  assert.equal(many.ledger.length, 8, "the Ledger still records all eight");
  assert.deepEqual(
    many.needMultipliers,
    one.needMultipliers,
    "but eight of the same wound must not multiply eightfold"
  );
});

test("emotionally_distant slows Social decay, as section 2.1 describes", () => {
  const world = createWorld({ seed: "distant", objects: [] });
  const plain = addSim(world, { name: "Plain" });
  const marked = addSim(world, { name: "Marked" });
  appendMark(world, marked, {
    type: "emotionally_distant",
    source: "Never learned to need anyone",
    severity: 1,
  });

  assert.ok(marked.needMultipliers.social < 1, "Social should decay more slowly");
  runTicks(world, 60, 10);
  assert.ok(
    marked.needs.social > plain.needs.social,
    `marked ${marked.needs.social} should have kept more Social than plain ${plain.needs.social}`
  );
});

test("a need multiplier can slow decay but never stop or reverse it", () => {
  const world = createWorld({ seed: "floor", objects: [] });
  const sim = addSim(world, { name: "Extreme" });
  // Three different Marks all pressing on Social at once.
  for (const type of ["emotionally_distant", "grief_unresolved", "estranged_from_parent"]) {
    appendMark(world, sim, { type, source: "compounded", severity: 1 });
  }

  assert.ok(sim.needMultipliers.social >= 0.1, "clamped, not frozen or reversed");
  const before = sim.needs.social;
  runTicks(world, TICKS_PER_DAY, 1);
  assert.ok(sim.needs.social < before, "Social must still fall");
});

test("Mark bias reaches scoring through interaction tags, not object ids", () => {
  const world = createWorld({ seed: "bias" });
  const plain = addSim(world, { name: "Plain" });
  const marked = addSim(world, { name: "Marked" });
  appendMark(world, marked, {
    type: "emotionally_distant",
    source: "Never learned to need anyone",
    severity: 1,
  });

  const { object, interaction } = findInteraction("phone.call_someone");
  plain.needs.social = 30;
  marked.needs.social = 30;

  assert.ok(
    scoreAdvertisement(marked, object, interaction) <
      scoreAdvertisement(plain, object, interaction),
    "a distant sim should be more reluctant to call someone"
  );
});

test("a Mark unlocks the interaction the brief names, and only then", () => {
  const world = createWorld({ seed: "unlock" });
  const sim = addSim(world, { name: "Bereaved" });
  const { object, interaction } = findInteraction("drinks_cabinet.drink_alone");

  assert.equal(interaction.locked, true);
  assert.equal(isAvailable(world, sim, object, interaction), false, "locked to begin with");

  appendMark(world, sim, {
    type: "grief_unresolved",
    source: "Lost their mother",
    severity: 0.85,
  });

  assert.ok(sim.unlocks.has("drinks_cabinet.drink_alone"), "grief opens the cabinet");
  assert.equal(isAvailable(world, sim, object, interaction), true);
});

test("hasMark respects a severity threshold, as the propagation rules will", () => {
  const world = createWorld({ seed: "threshold" });
  const sim = addSim(world, { name: "Bearer" });
  appendMark(world, sim, { type: "grief_unresolved", source: "Lost their mother", severity: 0.85 });

  assert.ok(hasMark(sim, "grief_unresolved", 0.5), "0.85 clears a 0.5 bar");
  assert.ok(!hasMark(sim, "grief_unresolved", 0.9), "but not a 0.9 bar");
  assert.ok(!hasMark(sim, "resentful", 0.1), "and does not answer for another type");
});

// -------------------------------------------------- threats and the two clocks

test("threat warnings land on the same ticks whatever dt is used", () => {
  const record = (dt) => {
    const events = [];
    const world = createWorld({
      seed: "clocks",
      money: 900,
      onEvent: (e) => {
        if (e.type === "interaction_complete") return;
        events.push(`${e.tick.toFixed(4)} ${e.type} ${e.threat ?? e.markType ?? ""}`);
      },
    });
    addSim(world, { name: "Johan", ageYears: 20 });
    runExactly(world, dt, 25 * TICKS_PER_YEAR);
    return events;
  };

  const daily = record(TICKS_PER_DAY);
  assert.ok(daily.length > 5, `expected events over 25 years, got ${daily.length}`);

  for (const dt of [720, 360, 97]) {
    assert.deepEqual(record(dt), daily, `dt=${dt} must produce the same record as one step a day`);
  }
});

test("a hazard onset is drawn as a time, so the draw count does not depend on dt", () => {
  const at = (dt) => {
    const world = createWorld({ seed: "hazard" });
    const sim = addSim(world, { name: "Johan" });
    const scheduled = sim.hazards.illness;
    runExactly(world, dt, TICKS_PER_YEAR);
    return scheduled;
  };
  assert.equal(at(TICKS_PER_DAY), at(60), "the first onset time is fixed by the seed, not by dt");
});

test("moodlets are visible while a threat runs, and stop when it is resolved", () => {
  const world = createWorld({ seed: "moodlet", money: 5000 });
  const sim = addSim(world, { name: "Unwell" });

  assert.deepEqual(activeMoodlets(sim), [], "nothing wrong yet");
  openThreat(world, sim, "illness");
  assert.deepEqual(activeMoodlets(sim), ["Unwell"], "BRIEF section 8 shows a mood chip");

  runTicks(world, TICKS_PER_DAY, 5);
  assert.deepEqual(activeMoodlets(sim), [], "the doctor visit closed it");
});

test("debt opens on money going negative and escalates over three seasons", () => {
  const world = createWorld({ seed: "debt", money: 100 });
  const sim = addSim(world, { name: "Overdrawn" });

  world.money = -1;
  tickWorld(world, 1);

  const debt = sim.threats.find((t) => t.typeId === "debt");
  assert.ok(debt, "money below zero must open the debt threat");
  assert.equal(THREATS.debt.stages.length, 3, "the brief says three seasons of warnings");
  assert.equal(debt.stage, 0, "starting at the first notice");
});

test("the Ledger panel formats the way BRIEF section 8 specifies", () => {
  const world = createWorld({ seed: "format" });
  const sim = addSim(world, { name: "Margrethe", ageYears: 12 });
  appendMark(world, sim, { type: "grief_unresolved", source: "Lost their mother", severity: 0.85 });

  const rows = ledgerRows(sim, world.tick);
  assert.equal(rows.length, 1);
  assert.equal(formatLedgerRow(rows[0]), "Age 12 - Lost their mother - severity 0.85");
});

test("a Mark cannot be created without a source or with a nonsense severity", () => {
  const world = createWorld({ seed: "strict" });
  const sim = addSim(world, { name: "Bearer" });

  assert.throws(() => appendMark(world, sim, { type: "nope", source: "x", severity: 0.5 }), /unknown Mark type/);
  assert.throws(() => appendMark(world, sim, { type: "resentful", severity: 0.5 }), /source is required/);
  for (const bad of [0, -1, 1.5, NaN, undefined]) {
    assert.throws(
      () => appendMark(world, sim, { type: "resentful", source: "x", severity: bad }),
      RangeError,
      `severity ${String(bad)} should be rejected`
    );
  }
});

test("every Mark type in the catalog is well formed", () => {
  for (const [type, spec] of Object.entries(MARK_TYPES)) {
    assert.ok(spec.decay_rate >= 0, `${type}: decay_rate must not be negative`);
    assert.ok(spec.residue_floor > 0 && spec.residue_floor <= 1, `${type}: floor in (0, 1]`);
    assert.ok(Array.isArray(spec.tags) && spec.tags.length > 0, `${type}: needs tags`);

    for (const need of Object.keys(spec.effects.motive_decay ?? {})) {
      assert.ok(NEEDS.includes(need), `${type}: motive_decay names unknown need ${need}`);
    }
    for (const id of spec.effects.unlocks ?? []) {
      assert.doesNotThrow(() => findInteraction(id), `${type}: unlocks unknown interaction ${id}`);
    }
  }
});

test("every threat's defuse names a real interaction that a sim can reach", () => {
  for (const [typeId, threat] of Object.entries(THREATS)) {
    assert.ok(threat.stages.length > 0, `${typeId}: needs stages`);
    assert.ok(MARK_TYPES[threat.onFail.type], `${typeId}: onFail names unknown Mark type`);

    for (const stage of threat.stages) {
      assert.ok(stage.name, `${typeId}: every stage is named, the brief asks for named stages`);
      assert.ok(stage.moodlet, `${typeId}.${stage.name}: needs a visible moodlet`);
      assert.ok(stage.warning, `${typeId}.${stage.name}: needs readable warning text`);
      assert.doesNotThrow(
        () => findInteraction(stage.defuse),
        `${typeId}.${stage.name}: defuse ${stage.defuse} does not exist`
      );
      assert.ok(stage.duration_ticks > 0, `${typeId}.${stage.name}: needs a duration`);
    }
  }
});
