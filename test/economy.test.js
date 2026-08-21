// Money: per person, pooled by the household.
//
// The whole subsystem is an invention, not a reading of the brief. The brief
// requires money in six places and specifies it in none, and section 12 defers
// careers, which removes the earning side while keeping every spending side.
// The model was chosen with the user on 2026-08-20: earned through a work
// interaction, owned individually, pooled for spending.
//
// So these tests are load bearing in a way the others are not. They are the
// only thing pinning down behaviour the brief does not describe.

import test from "node:test";
import assert from "node:assert/strict";

import { TICKS_PER_DAY, TICKS_PER_YEAR } from "../src/sim/time.js";
import { createWorld, addSim, tickWorld, runTicks } from "../src/sim/world.js";
import {
  RENT_BASE,
  RENT_PER_MEMBER,
  MONTH_TICKS,
  monthlyUpkeep,
  householdMoney,
  householdPovertyYears,
  financialPressure,
  savingsTarget,
  povertyLine,
  canAfford,
  spend,
  earn,
  formatMoney,
} from "../src/sim/economy.js";
import { findInteraction } from "../src/sim/objects.js";
import { isAvailable, wageBonus } from "../src/sim/scoring.js";
import { meetsRequirements } from "../src/sim/interactions.js";

const TOLERANCE = 1e-9;

/** One adult, six young children. Structurally unable to cover its upkeep. */
const INSOLVENT = [30, 6, 5, 3, 2, 1, 0];

function household(seed, ages, opts = {}) {
  const world = createWorld({ seed, ...opts });
  ages.forEach((ageYears, n) =>
    addSim(world, { name: n === 0 ? "Head" : `Child ${n}`, ageYears })
  );
  return world;
}

// ------------------------------------------------------------ ownership

test("money is owned per person and pooled for spending", () => {
  const world = household("own", [30, 30], { money: 1000 });
  const [a, b] = world.sims;
  earn(world, a, 500);
  earn(world, b, 300);

  assert.equal(a.money, 500, "a wage belongs to the person who earned it");
  assert.equal(b.money, 300);
  assert.equal(world.household.reserve, 1000);
  assert.equal(householdMoney(world), 1800, "the pool is the sum of all of it");
  assert.equal(world.money, 1800, "the HUD figure is the pool");
});

test("spending draws from the actor, then the reserve, then relatives", () => {
  const world = household("order", [30, 30], { money: 100 });
  const [a, b] = world.sims;
  earn(world, a, 200);
  earn(world, b, 900);

  spend(world, a, 250);
  assert.equal(a.money, 0, "the actor pays what they have first");
  assert.equal(world.household.reserve, 50, "then the shared pot");
  assert.equal(b.money, 900, "a relative is not touched while the pot holds");

  spend(world, a, 400);
  assert.equal(world.household.reserve, 0);
  assert.equal(b.money, 550, "only then does a relative cover it");
  assert.equal(householdMoney(world), 550);
});

test("spending past the last coin puts the household in the red", () => {
  const world = household("red", [30], { money: 100 });
  spend(world, world.sims[0], 900);
  assert.equal(householdMoney(world), -800);
  assert.ok(!canAfford(world, 1), "and it cannot afford anything");
});

test("the HUD money string matches BRIEF section 8", () => {
  assert.equal(formatMoney(12480), "kr 12,480");
  assert.equal(formatMoney(0), "kr 0");
  assert.equal(formatMoney(999), "kr 999");
  assert.equal(formatMoney(1234567), "kr 1,234,567");
  assert.equal(formatMoney(-800), "-kr 800");
});

// -------------------------------------------------------------- upkeep

test("upkeep grows with the household, which is what makes poverty possible", () => {
  assert.equal(monthlyUpkeep(household("u1", [30])), RENT_BASE);
  assert.equal(monthlyUpkeep(household("u2", [30, 30])), RENT_BASE + RENT_PER_MEMBER);
  assert.equal(
    monthlyUpkeep(household("u7", INSOLVENT)),
    RENT_BASE + RENT_PER_MEMBER * 6,
    "seven under one roof costs six times the per-member figure over the base"
  );
});

test("rent is charged on a boundary no dt can step over", () => {
  const charges = [];
  const world = createWorld({
    seed: "rent",
    money: 500000,
    onEvent: (e) => {
      if (e.type === "rent_due") charges.push(e.tick);
    },
  });
  addSim(world, { name: "Payer", ageYears: 30 });

  // One giant step across a whole year must still charge twelve times.
  tickWorld(world, TICKS_PER_YEAR);
  assert.equal(charges.length, 12, `expected 12 monthly charges, got ${charges.length}`);
  for (let i = 0; i < 12; i += 1) {
    assert.ok(
      Math.abs(charges[i] - MONTH_TICKS * (i + 1)) < TOLERANCE,
      `charge ${i} landed at ${charges[i]}`
    );
  }
});

test("rent charging is identical under a fine and a coarse clock", () => {
  const run = (dt) => {
    const charges = [];
    const world = createWorld({
      seed: "rentdt",
      money: 500000,
      onEvent: (e) => {
        if (e.type === "rent_due") charges.push(`${e.tick.toFixed(4)}:${e.amount}`);
      },
    });
    addSim(world, { name: "Payer", ageYears: 30 });
    const steps = Math.floor(TICKS_PER_YEAR / dt);
    runTicks(world, dt, steps);
    const remainder = TICKS_PER_YEAR - steps * dt;
    if (remainder > TOLERANCE) tickWorld(world, remainder);
    return { charges, money: householdMoney(world) };
  };

  const daily = run(TICKS_PER_DAY);
  for (const dt of [60, 360, 997]) {
    const other = run(dt);
    assert.deepEqual(other.charges, daily.charges, `dt=${dt} charged differently`);
    assert.ok(Math.abs(other.money - daily.money) < 1e-6, `dt=${dt} ended on a different balance`);
  }
});

// ------------------------------------------------------------- pressure

test("financial pressure is zero when the savings target is met and rises as it is missed", () => {
  const world = household("press", [30], { money: 0 });
  const target = savingsTarget(world);

  world.money = target;
  assert.equal(financialPressure(world), 0, "a household with its buffer feels nothing");

  world.money = target / 2;
  assert.ok(Math.abs(financialPressure(world) - 0.5) < TOLERANCE);

  world.money = 0;
  assert.equal(financialPressure(world), 1);

  world.money = -target * 5;
  assert.equal(financialPressure(world), 2, "capped, so debt does not become infinite urgency");
});

test("the wage pull exists only under pressure, and only on paid work", () => {
  const world = household("pull", [30], { money: 0 });
  const sim = world.sims[0];
  const shift = findInteraction("workplace.day_shift").interaction;
  const shower = findInteraction("shower.wash").interaction;

  world.money = savingsTarget(world);
  tickWorld(world, 1);
  assert.equal(wageBonus(sim, shift), 0, "a comfortable sim feels no pull to work");

  world.money = 0;
  tickWorld(world, 1);
  assert.ok(wageBonus(sim, shift) > 0, "a broke one does");
  assert.equal(wageBonus(sim, shower), 0, "and unpaid work carries no wage pull at all");
});

// -------------------------------------------------------- working age

test("a child cannot take a shift, which is what makes them a dependent", () => {
  const world = household("age", [30, 8]);
  const [adult, child] = world.sims;
  const { object, interaction } = findInteraction("workplace.day_shift");

  assert.equal(interaction.minAge, 18);
  assert.ok(meetsRequirements(adult, interaction), "an adult can work");
  assert.ok(!meetsRequirements(child, interaction), "a child cannot");
  assert.equal(isAvailable(world, child, object, interaction), false);

  // And they grow into it. Ageing is the same clock as everything else.
  child.ageTicks = 18 * TICKS_PER_YEAR;
  assert.ok(meetsRequirements(child, interaction), "eighteen years later, they can");
});

// ----------------------------------------------------------- poverty

test("poverty time integrates over dt rather than being counted per tick", () => {
  const run = (dt) => {
    const world = household("pov", [30], { money: 0 });
    world.household.reserve = -1000000; // permanently below the line
    const steps = Math.floor((2 * TICKS_PER_YEAR) / dt);
    runTicks(world, dt, steps);
    const remainder = 2 * TICKS_PER_YEAR - steps * dt;
    if (remainder > TOLERANCE) tickWorld(world, remainder);
    return householdPovertyYears(world);
  };

  const fine = run(60);
  assert.ok(Math.abs(fine - 2) < 1e-6, `two years below the line should read 2, got ${fine}`);
  for (const dt of [TICKS_PER_DAY, 997]) {
    assert.ok(Math.abs(run(dt) - fine) < 1e-6, `dt=${dt} counted poverty differently`);
  }
});

test("poverty time does not accrue above the line", () => {
  const world = household("nopov", [30], { money: 500000 });
  runTicks(world, TICKS_PER_DAY, 365);
  assert.equal(householdPovertyYears(world), 0);
  assert.ok(householdMoney(world) < 500000, "though the upkeep was still paid");
});

test("a lone adult covers their own upkeep; a household of dependents does not", () => {
  const alone = household("solo", [30], { money: 12480 });
  runTicks(alone, TICKS_PER_DAY, 365 * 15);
  assert.ok(householdMoney(alone) > 0, "one earner, one mouth: solvent");
  assert.equal(householdPovertyYears(alone), 0);

  const burdened = household("burdened", INSOLVENT, { money: 12480 });
  runTicks(burdened, TICKS_PER_DAY, 365 * 15);
  assert.ok(householdMoney(burdened) < 0, "one earner, seven mouths: not solvent");
  assert.ok(
    householdPovertyYears(burdened) > 8,
    `householdPovertyYears must be able to pass 8, the threshold BRIEF section 2.4 uses, got ${householdPovertyYears(burdened)}`
  );
});

// -------------------------------------------------------------- debt

test("debt is edge triggered, so a house is not taken twice a month", () => {
  // Regression test. Opening the threat on the STATE of being in the red gave
  // 523 warnings and 88 foreclosures over 14 years. Clearing the latch at zero
  // was not enough either, because a wage landing lifts the balance positive
  // for an hour and the latch flickered: still 44 foreclosures. It releases on
  // recovery to the point of being able to pay the upkeep again.
  const world = household("edge", INSOLVENT, { money: 12480 });
  let foreclosures = 0;
  world.onEvent = (e) => {
    if (e.type === "threat_failed" && e.threat === "debt") foreclosures += 1;
  };
  runTicks(world, TICKS_PER_DAY, 365 * 14);

  assert.ok(householdMoney(world) < 0, "this household is genuinely in the red");
  assert.ok(foreclosures < 8, `expected a handful of foreclosures, got ${foreclosures}`);
});

test("the latch releases only on real recovery, not on brushing zero", () => {
  const world = household("latch", [30], { money: 0 });

  world.money = -1;
  tickWorld(world, 1);
  assert.equal(world.household.debtLatched, true, "in the red, latched");

  world.money = 1;
  tickWorld(world, 1);
  assert.equal(world.household.debtLatched, true, "a coin above zero is not recovery");

  world.money = povertyLine(world);
  tickWorld(world, 1);
  assert.equal(world.household.debtLatched, false, "covering the upkeep is");
});

test("a household that cannot pay slides into debt rather than failing at once", () => {
  const world = household("slide", INSOLVENT, { money: 0 });
  const warnings = [];
  world.onEvent = (e) => {
    if (e.type === "threat_warning" && e.threat === "debt") warnings.push(e);
  };

  runTicks(world, TICKS_PER_DAY, 365 * 3);
  assert.ok(warnings.length > 0, "the bank writes before it acts");
  assert.equal(warnings[0].stageIndex, 0, "starting with a first notice");
  assert.equal(warnings[0].stagesTotal, 3, "three seasons, per BRIEF section 2.3");
});
