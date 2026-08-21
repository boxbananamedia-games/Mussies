// Money. Per person, pooled by the household.
//
// PROVENANCE, because this matters: the brief REQUIRES money in six places and
// SPECIFIES it in none.
//
//   section 8    the HUD string "kr 12,480", and nothing else
//   section 2.3  illness "costs money"; debt runs three seasons before
//                foreclosure
//   section 2.4  two of the seven propagation rules key on
//                householdPovertyYears >= 8
//   section 3.2  "Property and jobs. Finite."
//   section 3.3  "A dowry transfers"
//   section 6    THE FORTUNE tracks "wealth thresholds"
//
// Section 12 then defers careers, which removes the obvious earning side while
// keeping every spending side. So an income model had to be chosen rather than
// read. It was put to the user on 2026-08-20 and decided: money is earned
// through a work INTERACTION, so income is something a sim chooses inside the
// advertisement system rather than a number the engine grants; and money is
// owned per person but pooled by the household for spending.
//
// Every constant below is an invention, not a reading of the brief. They are
// tuning values and are listed in PROGRESS.md as such.

import { TICKS_PER_DAY, TICKS_PER_YEAR, DAYS_PER_YEAR } from "./time.js";

/**
 * Rent, charged monthly. The thing foreclosure is a failure to pay.
 *
 * Calibrated against a measured ceiling rather than guessed. A healthy adult
 * under full financial pressure sustains about 331 shifts a year, which at 450
 * a shift is roughly 149,000. At the first value tried, 4,000 a month, rent was
 * 32 percent of that ceiling, every household stayed solvent forever, and
 * householdPovertyYears came out at 0.0 across a century, which would have left
 * two of section 2.4's seven propagation rules permanently dead.
 *
 * At 8,000 a month rent takes about 64 percent of capacity, so a healthy adult
 * copes and an impaired or outnumbered household does not.
 */
export const RENT_BASE = 6000;

/**
 * Added per member beyond the first. This is the lever that makes poverty
 * REACHABLE at all, and it was arrived at by measurement.
 *
 * With a flat rent, poverty never happened, and not because the number was too
 * low. The wage pull is a negative feedback controller: a sim works until the
 * savings target is met and then stops. So any Mark that makes a sim reluctant
 * to work just makes them work slightly later, and the controller still
 * converges on the same balance. Measured over 60 years, a healthy adult, a
 * chronically ill one, a grieving one and a resentful one produced byte
 * identical outcomes: 214 shifts a year and kr 16,030 left, every time.
 *
 * A household only becomes poor when its outgoings outrun what its earners can
 * physically cover. That means dependents: people who consume upkeep and cannot
 * work. Which is exactly the story section 2.4 wants, where poverty descends
 * on children and turns into "resentful" and "frugal" a generation later.
 */
export const RENT_PER_MEMBER = 3500;

/** Monthly upkeep for the household as it currently stands. */
export function monthlyUpkeep(world) {
  const members = Math.max(1, world.sims.length);
  return RENT_BASE + RENT_PER_MEMBER * (members - 1);
}

/** Kept for the poverty line and savings target, which key off a base figure. */
export const RENT_PER_MONTH = RENT_BASE;

/** One in-game month, as the rent cycle. Twelve to the year. */
export const MONTH_TICKS = (DAYS_PER_YEAR / 12) * TICKS_PER_DAY;

/**
 * Below this the household is poor, and the clock the brief's
 * householdPovertyYears counts starts running. One month's rent in hand.
 */
export const POVERTY_LINE = RENT_PER_MONTH;

/**
 * The buffer a household is trying to hold. Financial pressure is the shortfall
 * against this, so a sim with three months of rent banked stops wanting to
 * work, and one with nothing wants it badly.
 */
export const SAVINGS_TARGET = RENT_PER_MONTH * 3;

/** Everything the household holds: the shared pot plus every member's own. */
export function householdMoney(world) {
  let total = world.household.reserve;
  for (const sim of world.sims) total += sim.money;
  return total;
}

/**
 * Financial pressure, 0 when the savings target is met and rising as it is
 * missed. Goes above 1 when the household is in the red, which is what makes
 * a sim in debt want to work harder than one who is merely short.
 */
export function savingsTarget(world) {
  return monthlyUpkeep(world) * 3;
}

export function povertyLine(world) {
  return monthlyUpkeep(world);
}

export function financialPressure(world) {
  const target = savingsTarget(world);
  const shortfall = target - householdMoney(world);
  if (shortfall <= 0) return 0;
  return Math.min(2, shortfall / target);
}

export function canAfford(world, amount) {
  return householdMoney(world) >= amount;
}

/**
 * Spend from the pool. The acting sim pays out of their own money first, then
 * the household reserve, then their relatives.
 *
 * That order is the point of "per person, pooled by the household": ownership
 * is individual, so inheritance and dowry in Phase 5 have something real to
 * move, but nobody goes without a doctor because the money was in the wrong
 * pocket.
 */
export function spend(world, sim, amount) {
  let owing = amount;

  if (sim) {
    const fromSelf = Math.min(sim.money, owing);
    sim.money -= fromSelf;
    owing -= fromSelf;
  }

  const fromReserve = Math.min(world.household.reserve, owing);
  world.household.reserve -= fromReserve;
  owing -= fromReserve;

  for (const other of world.sims) {
    if (owing <= 0) break;
    if (other === sim) continue;
    const fromOther = Math.min(other.money, owing);
    other.money -= fromOther;
    owing -= fromOther;
  }

  // Anything still owing goes on the reserve as a negative balance. This is
  // how a household ends up below zero, which is what opens the debt threat.
  if (owing > 0) world.household.reserve -= owing;

  return amount - Math.max(0, owing);
}

/** Wages are earned by a person and stay theirs until the household needs it. */
export function earn(world, sim, amount) {
  sim.money += amount;
  world.household.lifetimeEarned += amount;
  return amount;
}

export function createHousehold({ money = 12480 } = {}) {
  return {
    // The opening figure is the one literal number the brief supplies, taken
    // from the HUD string in section 8.
    reserve: money,
    lifetimeEarned: 0,
    lifetimeRentPaid: 0,
    rentMissed: 0,
    // Integrated, not counted: the clock runs while the household is below the
    // poverty line, so it is exact under any dt.
    povertyTicks: 0,
    nextRentTick: MONTH_TICKS,
    // Debt is edge triggered, not state triggered. Without this latch the
    // threat re-opened every slice the household was in the red, which over 14
    // years of one adult supporting six children produced 523 warnings and 88
    // separate foreclosures. A house can only be taken once until it is kept
    // again.
    debtLatched: false,
  };
}

/**
 * Has the household just crossed INTO the red? True once per crossing, and not
 * again until it has climbed back out.
 */
export function debtJustOpened(world) {
  const money = householdMoney(world);

  // Released on genuine recovery, not on brushing zero. Clearing the latch at
  // zero was not enough: a wage landing lifts the balance positive for an hour
  // before the next bill, so the latch flickered and 44 separate foreclosures
  // still landed in 14 years. A household is out of debt when it can pay its
  // upkeep again.
  if (money >= povertyLine(world)) {
    world.household.debtLatched = false;
    return false;
  }
  if (money >= 0 || world.household.debtLatched) return false;

  world.household.debtLatched = true;
  return true;
}

/** The brief's householdPovertyYears, for the propagation rules in section 2.4. */
export function householdPovertyYears(world) {
  return world.household.povertyTicks / TICKS_PER_YEAR;
}

/**
 * Accrue poverty time across a slice. Continuous, so it integrates over dt and
 * cannot drift between the two clocks.
 */
export function accruePoverty(world, slice) {
  if (householdMoney(world) < povertyLine(world)) world.household.povertyTicks += slice;
}

/** Ticks until rent is next due. A scheduled boundary, so no dt can skip it. */
export function nextRentBoundary(world) {
  return world.household.nextRentTick - world.tick;
}

/**
 * Charge rent if it has come due. Missing it does not fail immediately: it
 * pushes the household into the red, and the debt threat's three seasons of
 * warnings do the rest. That is the brief's foreseeability rule doing its job
 * rather than an instant loss.
 */
export function chargeRentIfDue(world) {
  if (world.tick < world.household.nextRentTick - 1e-9) return false;

  const due = monthlyUpkeep(world);
  const before = householdMoney(world);
  spend(world, null, due);
  world.household.lifetimeRentPaid += due;
  world.household.nextRentTick += MONTH_TICKS;

  const short = before < due;
  if (short) world.household.rentMissed += 1;

  world.emit({
    type: "rent_due",
    tick: world.tick,
    amount: due,
    balanceAfter: householdMoney(world),
    covered: !short,
  });

  return true;
}

/** The HUD money string, BRIEF section 8: "kr 12,480". */
export function formatMoney(amount) {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? "-" : "";
  const digits = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}kr ${digits}`;
}
