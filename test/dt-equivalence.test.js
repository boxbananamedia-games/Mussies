// The test that has to exist from day one.
//
// Acceptance criterion 5 wants 20 in-game years in under 10 seconds. That is
// only reachable if Passage can take one coarse step where Live takes many fine
// ones and arrive in the same place. This file holds that line. If it goes red,
// something has started integrating per call instead of per dt, and the fix is
// in the offending system, never in this test's tolerance.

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

function worldWith(seed = "dt-test") {
  const world = createWorld({ seed });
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
}

test("one coarse step lands where many fine steps land", () => {
  // Ten in-game hours, chosen so nothing clamps and the comparison is clean.
  const steps = 600;

  const fine = runTicks(worldWith(), 1, steps);
  const coarse = runTicks(worldWith(), steps, 1);
  assertSameState(fine, coarse, "600x1 vs 1x600");
});

test("equivalence holds across a spread of dt sizes", () => {
  const total = 600;
  const reference = runTicks(worldWith(), 1, total);

  for (const dt of [2, 4, 5, 8, 10, 20, 25, 40, 50, 60, 100, 120, 200, 300, 600]) {
    assert.equal(total % dt, 0, `test setup: ${dt} must divide ${total}`);
    const other = runTicks(worldWith(), dt, total / dt);
    assertSameState(reference, other, `dt=${dt}`);
  }
});

test("fractional dt is legal and equivalent", () => {
  const fine = runTicks(worldWith(), 0.25, 400); // 100 ticks
  const coarse = runTicks(worldWith(), 100, 1);
  assertSameState(fine, coarse, "0.25 vs 100");
});

test("the two real clocks agree: a Live day equals a Passage day", () => {
  const live = runTicks(worldWith(), 1, TICKS_PER_DAY);
  const passage = runTicks(worldWith(), TICKS_PER_DAY, 1);
  assertSameState(live, passage, "Live day vs Passage day");
});

test("clamping is order independent: both paths reach the floor exactly", () => {
  // Long enough that every need bottoms out, so the floor itself is compared.
  const fine = runTicks(worldWith(), 1, TICKS_PER_DAY * 3);
  const coarse = runTicks(worldWith(), TICKS_PER_DAY, 3);
  assertSameState(fine, coarse, "3 days, clamped");

  for (const sim of coarse.sims) {
    for (const need of NEEDS) {
      assert.equal(sim.needs[need], 0, `${sim.name}.${need} should have bottomed out`);
    }
  }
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
  // Not the acceptance criterion itself, which needs the full simulation. This
  // only asserts the step count leaves room for it.
  assert.ok(elapsed < 10000, `20 years took ${elapsed}ms`);
});

test("decay matches the brief's per-hour rates", () => {
  const world = createWorld({ seed: "rates" });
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

test("tickWorld rejects a dt that is not a positive finite number", () => {
  const world = worldWith();
  for (const bad of [0, -1, NaN, Infinity, -Infinity, null, undefined, "60"]) {
    assert.throws(() => tickWorld(world, bad), RangeError, `dt=${String(bad)} should throw`);
  }
});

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

  // The whole point of the 2.5 exponent: a half-empty need is worth much less
  // than half of an empty one, so urgency concentrates.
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
  const drawsA = Array.from({ length: 20 }, () => a.float());
  const drawsB = Array.from({ length: 20 }, () => b.float());
  assert.deepEqual(drawsA, drawsB, "same seed must replay exactly");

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
  const forkAfterUse = parentUsed.fork("genetics").float();

  assert.equal(forkFresh, forkAfterUse, "a fork must not depend on the parent's draw count");
  assert.notEqual(
    makeRng("world").fork("genetics").float(),
    makeRng("world").fork("propagation").float(),
    "differently named forks must diverge"
  );
});
