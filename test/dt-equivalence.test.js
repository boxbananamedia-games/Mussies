// The test that has to exist from day one.
//
// Acceptance criterion 5 wants 20 in-game years in under 10 seconds. That is
// only reachable if Passage can take one coarse step where Live takes many fine
// ones and arrive in the same place. This file holds that line. If it goes red,
// something has started integrating per call instead of per dt, and the fix is
// in the offending system, never in this test's tolerance.
//
// Since step 3 the strong form is also asserted: the same interactions complete
// at the same ticks in the same order whatever dt is used. That is BRIEF
// section 1 item 2, "two clocks, one simulation", stated as a test.

import test from "node:test";
import assert from "node:assert/strict";

import { makeRng } from "../src/sim/rng.js";
import {
  TICKS_PER_HOUR,
  TICKS_PER_DAY,
  TICKS_PER_YEAR,
  LIVE_TICKS_PER_REAL_SECOND,
  calendar,
  formatClock,
} from "../src/sim/time.js";
import {
  NEEDS,
  createNeeds,
  needDeficitWeight,
  clampNeed,
  DECAY_PER_HOUR,
} from "../src/sim/needs.js";
import { createWorld, addSim, tickWorld, runTicks, ageYears } from "../src/sim/world.js";

const TOLERANCE = 1e-9;

/** A household with objects, so autonomy runs. */
function worldWith(seed = "dt-test", { onEvent = null } = {}) {
  const world = createWorld({ seed, onEvent });
  addSim(world, { name: "Margrethe", ageYears: 34 });
  addSim(world, { name: "Johan", ageYears: 31, needs: { hunger: 62, social: 18 } });
  return world;
}

/** No objects, so nothing acts and decay can be checked in isolation. */
function bareWorld(seed = "bare") {
  const world = createWorld({ seed, objects: [] });
  addSim(world, { name: "Margrethe", ageYears: 34 });
  addSim(world, { name: "Johan", ageYears: 31, needs: { hunger: 62, social: 18 } });
  return world;
}

function assertSameState(a, b, label) {
  assert.equal(a.sims.length, b.sims.length, `${label}: sim count`);
  assert.ok(Math.abs(a.tick - b.tick) < TOLERANCE, `${label}: world tick`);

  for (let i = 0; i < a.sims.length; i += 1) {
    const sa = a.sims[i];
    const sb = b.sims[i];
    assert.equal(sa.name, sb.name, `${label}: sim ${i} identity`);
    assert.ok(
      Math.abs(sa.ageTicks - sb.ageTicks) < TOLERANCE,
      `${label}: ${sa.name} age drifted by ${Math.abs(sa.ageTicks - sb.ageTicks)}`
    );
    for (const need of NEEDS) {
      const drift = Math.abs(sa.needs[need] - sb.needs[need]);
      assert.ok(
        drift < TOLERANCE,
        `${label}: ${sa.name}.${need} drifted by ${drift} (${sa.needs[need]} vs ${sb.needs[need]})`
      );
    }
  }

  assert.equal(
    a.stats.interactionsCompleted,
    b.stats.interactionsCompleted,
    `${label}: interactions completed`
  );
}

// ---------------------------------------------------------------- decay only

test("one coarse step lands where many fine steps land", () => {
  const steps = 600; // ten in-game hours, chosen so nothing clamps
  assertSameState(runTicks(bareWorld(), 1, steps), runTicks(bareWorld(), steps, 1), "600x1 vs 1x600");
});

test("equivalence holds across a spread of dt sizes", () => {
  const total = 600;
  const reference = runTicks(bareWorld(), 1, total);

  for (const dt of [2, 4, 5, 8, 10, 20, 25, 40, 50, 60, 100, 120, 200, 300, 600]) {
    assert.equal(total % dt, 0, `test setup: ${dt} must divide ${total}`);
    assertSameState(reference, runTicks(bareWorld(), dt, total / dt), `dt=${dt}`);
  }
});

test("fractional dt is legal and equivalent", () => {
  assertSameState(runTicks(bareWorld(), 0.25, 400), runTicks(bareWorld(), 100, 1), "0.25 vs 100");
});

test("clamping is order independent: both paths reach the floor exactly", () => {
  const fine = runTicks(bareWorld(), 1, TICKS_PER_DAY * 3);
  const coarse = runTicks(bareWorld(), TICKS_PER_DAY, 3);
  assertSameState(fine, coarse, "3 days, clamped");

  for (const sim of coarse.sims) {
    for (const need of NEEDS) {
      assert.equal(sim.needs[need], 0, `${sim.name}.${need} should have bottomed out`);
    }
  }
});

test("decay matches the brief's per-hour rates", () => {
  const world = createWorld({ seed: "rates", objects: [] });
  const sim = addSim(world, { name: "Rate check" });
  tickWorld(world, TICKS_PER_HOUR);

  for (const need of NEEDS) {
    const expected = 100 - DECAY_PER_HOUR[need];
    assert.ok(
      Math.abs(sim.needs[need] - expected) < TOLERANCE,
      `${need}: expected ${expected} after one hour, got ${sim.needs[need]}`
    );
  }
});

// -------------------------------------------------- equivalence with autonomy

test("a full household is dt-equivalent across a Live day and a Passage day", () => {
  const live = runTicks(worldWith(), 1, TICKS_PER_DAY);
  const passage = runTicks(worldWith(), TICKS_PER_DAY, 1);
  assertSameState(live, passage, "Live day vs Passage day");
  // Fewer than before the economy existed: an eight hour shift is one event
  // where six short need-servicing actions used to fit.
  assert.ok(live.stats.interactionsCompleted > 10, "a day should contain real activity");
});

test("a skipped decade produces the same record as a played one", () => {
  // BRIEF section 1 item 2. This is the strong form: not just the same end
  // state, the same events at the same ticks in the same order.
  const record = (dt, steps) => {
    const log = [];
    const world = worldWith("record", {
      onEvent: (e) => log.push(`${e.tick.toFixed(6)} ${e.simId} ${e.interactionId}`),
    });
    runTicks(world, dt, steps);
    return log;
  };

  const fine = record(1, TICKS_PER_DAY * 2);
  const coarse = record(TICKS_PER_DAY, 2);
  const uneven = record(97, Math.ceil((TICKS_PER_DAY * 2) / 97));

  assert.ok(fine.length > 20, `expected a busy two days, got ${fine.length} events`);
  assert.deepEqual(coarse, fine, "one step per day must replay the minute-by-minute record");
  assert.deepEqual(uneven.slice(0, fine.length), fine, "an awkward dt must not shift the record");
});

test("dt-equivalence survives object contention", () => {
  // Two sims, one toilet, capacity 1. Contention resolves at mutex release,
  // which is a boundary, so the coarse path sees it too.
  const build = (seed) => {
    const world = createWorld({ seed });
    addSim(world, { name: "A", needs: { bladder: 4 } });
    addSim(world, { name: "B", needs: { bladder: 4 } });
    return world;
  };
  assertSameState(runTicks(build("q"), 1, 600), runTicks(build("q"), 600, 1), "contended");
});

test("twenty years of Passage is 7300 steps, not ten million", () => {
  const world = worldWith();
  const steps = 20 * 365;
  const started = Date.now();
  runTicks(world, TICKS_PER_DAY, steps);
  const elapsed = Date.now() - started;

  assert.equal(steps, 7300, "20 years at one step per day");
  assert.ok(
    Math.abs(world.tick - 20 * TICKS_PER_YEAR) < TOLERANCE,
    `expected 20 years of ticks, got ${world.tick}`
  );
  assert.ok(
    Math.abs(ageYears(world.sims[0]) - 54) < 1e-6,
    `Margrethe should be 54, is ${ageYears(world.sims[0])}`
  );
  assert.ok(elapsed < 10000, `20 years took ${elapsed}ms, criterion 5 allows 10000ms`);
});

// ------------------------------------------------------------------ autonomy

test("a sim left alone keeps itself alive for three in-game days", () => {
  // Phase 2's gate in headless form. What matters is that the sim recovers,
  // not that no need ever touches zero.
  //
  // A need CAN touch zero briefly, and that is not a failure. BRIEF section 2.2
  // applies an interaction's deltas on completion, so during an eight hour
  // sleep energy keeps falling and only jumps at the end. Once work delays
  // bedtime, energy reaches zero in the small hours and is back at 75 on
  // waking. So the assertion is about time spent empty, not the minimum.
  const world = createWorld({ seed: "alive" });
  const sim = addSim(world, { name: "Solveig", needs: { hunger: 55, energy: 40 } });

  const total = TICKS_PER_DAY * 3;
  const emptyTicks = Object.fromEntries(NEEDS.map((n) => [n, 0]));
  for (let i = 0; i < total; i += 1) {
    tickWorld(world, 1);
    for (const need of NEEDS) if (sim.needs[need] <= 0) emptyTicks[need] += 1;
  }

  for (const need of NEEDS) {
    const share = emptyTicks[need] / total;
    assert.ok(
      share < 0.03,
      `${need} sat empty for ${(share * 100).toFixed(1)} percent of three days`
    );
    assert.ok(sim.needs[need] > 5, `${need} ended at ${sim.needs[need].toFixed(1)}`);
  }
  assert.ok(
    world.stats.interactionsCompleted > 20,
    `three days should be busy, got ${world.stats.interactionsCompleted}`
  );
});

test("urgency drives the choice: the emptiest need gets served first", () => {
  const world = createWorld({ seed: "urgency" });
  const sim = addSim(world, { name: "Urgent", needs: { bladder: 3 } });
  tickWorld(world, 1);
  assert.equal(sim.activity.interactionId, "toilet.use", `chose ${sim.activity?.interactionId}`);
});

test("exhaustion forces sleep-seeking", () => {
  const world = createWorld({ seed: "tired" });
  const sim = addSim(world, { name: "Tired", needs: { energy: 8, hunger: 30 } });
  tickWorld(world, 1);
  assert.ok(
    sim.activity.interaction.advertises.motives.energy > 0,
    `below 15 energy the sim must seek rest, chose ${sim.activity?.interactionId}`
  );
});

test("a player-queued interaction overrides autonomy, then autonomy resumes", () => {
  const world = createWorld({ seed: "player" });
  const sim = addSim(world, { name: "Directed", needs: { bladder: 3 } });

  sim.queue.push("phone.call_someone"); // the last thing it would pick itself
  tickWorld(world, 1);
  assert.equal(sim.activity.interactionId, "phone.call_someone", "the queue must win");
  assert.equal(sim.activity.source, "player");
  assert.equal(sim.queue.length, 0, "the queued item is consumed");

  // Run past the end of it and autonomy takes over again.
  runTicks(world, 1, 200);
  assert.equal(sim.activity.source, "autonomy", "autonomy resumes when the queue empties");
});

test("a blocking interaction holds the object mutex against a second sim", () => {
  const world = createWorld({ seed: "mutex" });
  const a = addSim(world, { name: "A", needs: { bladder: 3 } });
  const b = addSim(world, { name: "B", needs: { bladder: 3 } });

  tickWorld(world, 1);
  const both = [a.activity?.interactionId, b.activity?.interactionId];
  assert.equal(both.filter((id) => id === "toilet.use").length, 1, `both got in: ${both}`);
  assert.equal(world.objectState.get("toilet").occupants.length, 1);
});

test("travel happens before the pose, and arriving moves the sim", () => {
  const world = createWorld({ seed: "travel" });
  const sim = addSim(world, { name: "Walker", pos: { x: 0, y: 0 }, needs: { bladder: 3 } });

  tickWorld(world, 1);
  assert.equal(sim.activity.phase, "travel", "the toilet is ten tiles away");
  assert.equal(sim.pose, "walk");

  runTicks(world, 1, 12);
  assert.equal(sim.activity.phase, "act");
  assert.deepEqual(sim.pos, { x: 9, y: 1 }, "the sim should be at the toilet");
  assert.equal(sim.pose, "relieve_seated");
});

test("a bad dt or a bad interaction id fails loudly", () => {
  const world = worldWith();
  for (const bad of [0, -1, NaN, Infinity, -Infinity, null, undefined, "60"]) {
    assert.throws(() => tickWorld(world, bad), RangeError, `dt=${String(bad)} should throw`);
  }
  assert.throws(() => {
    world.sims[0].queue.push("fridge.no_such_thing");
    tickWorld(world, 1);
  }, /unknown interaction/);
});

// ------------------------------------------------------------ data integrity

test("every declared interaction is well formed and its pose resolves", async () => {
  const { OBJECTS, MAX_OBJECTS, allAdvertisements } = await import("../src/sim/objects.js");
  const { resolvePose, POSES } = await import("../src/sim/poses.js");

  assert.ok(OBJECTS.length <= MAX_OBJECTS, "the object cap is a stop-and-ask");

  const seen = new Set();
  for (const { object, interaction } of allAdvertisements()) {
    assert.ok(!seen.has(interaction.id), `duplicate interaction id ${interaction.id}`);
    seen.add(interaction.id);
    assert.ok(
      interaction.id.startsWith(`${object.id}.`),
      `${interaction.id} should be namespaced by its object`
    );
    assert.ok(Number.isFinite(resolvePose(interaction.slot)), `${interaction.id} pose`);
    assert.ok(
      Object.keys(interaction.advertises.motives).length > 0,
      `${interaction.id} advertises nothing, so nobody will ever choose it`
    );
  }

  // Every need must be servable, or a sim can never fix it. This is the check
  // that would have caught the missing-animation problem as a missing object.
  for (const need of NEEDS) {
    const servable = allAdvertisements().some(
      ({ interaction }) => (interaction.advertises.motives[need] ?? 0) > 0
    );
    assert.ok(servable, `no interaction serves ${need}`);
  }

  assert.equal(POSES.walk.id, 613, "locomotion must use the _inplace clip, Finding 17");
  assert.equal(POSES.stand_use_low.id, 284, "cooking is a substitute clip, Finding 18");
});

// ---------------------------------------------------------------- primitives

test("the clock constants are the ones Phase 0 settled on", () => {
  assert.equal(TICKS_PER_HOUR, 60);
  assert.equal(TICKS_PER_DAY, 1440);
  assert.equal(TICKS_PER_YEAR, 525600);
  assert.equal(LIVE_TICKS_PER_REAL_SECOND, 4);
});

test("the calendar reads out the way the HUD prints it", () => {
  const c = calendar(0);
  assert.equal(c.year, 1);
  assert.equal(c.season, "Spring");
  assert.equal(c.hour, 0);
  assert.equal(c.minute, 0);

  const t = 2 * TICKS_PER_YEAR + 14 * TICKS_PER_HOUR + 20;
  const reading = calendar(t);
  assert.equal(reading.year, 3);
  assert.equal(reading.hour, 14);
  assert.equal(reading.minute, 20);
  assert.match(formatClock(t), /^Spring, Year 3 - \w+ 14:20$/);
});

test("need_deficit_weight is nonlinear, monotonic, and bounded", () => {
  assert.equal(needDeficitWeight(100), 0);
  assert.equal(needDeficitWeight(0), 1);
  assert.ok(needDeficitWeight(clampNeed(-5)) === 1, "clamps below zero");
  assert.ok(needDeficitWeight(50) < 0.5 * needDeficitWeight(0));

  let previous = Infinity;
  for (let v = 0; v <= 100; v += 5) {
    const w = needDeficitWeight(v);
    assert.ok(w <= previous, `weight should fall as the need fills, broke at ${v}`);
    previous = w;
  }
});

test("createNeeds fills to full and clamps what it is given", () => {
  const full = createNeeds();
  for (const need of NEEDS) assert.equal(full[need], 100);

  const given = createNeeds({ hunger: 140, energy: -20, social: 33 });
  assert.equal(given.hunger, 100);
  assert.equal(given.energy, 0);
  assert.equal(given.social, 33);
});

test("the same seed replays exactly, and forks are independent of draw order", () => {
  const a = makeRng("seed-1");
  const b = makeRng("seed-1");
  assert.deepEqual(
    Array.from({ length: 20 }, () => a.float()),
    Array.from({ length: 20 }, () => b.float()),
    "same seed must replay exactly"
  );

  assert.notDeepEqual(
    Array.from({ length: 5 }, () => makeRng("seed-1").float()),
    Array.from({ length: 5 }, () => makeRng("seed-2").float()),
    "different seeds must not coincide"
  );

  // This is the property that keeps a chronicle stable while the code changes:
  // adding a die roll to one system must not reshuffle another.
  const parentFresh = makeRng("world");
  const forkFresh = parentFresh.fork("genetics").float();

  const parentUsed = makeRng("world");
  for (let i = 0; i < 137; i += 1) parentUsed.float();

  assert.equal(
    forkFresh,
    parentUsed.fork("genetics").float(),
    "a fork must not depend on the parent's draw count"
  );
  assert.notEqual(
    makeRng("world").fork("genetics").float(),
    makeRng("world").fork("propagation").float(),
    "differently named forks must diverge"
  );
});
