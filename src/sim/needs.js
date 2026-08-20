// The six needs. BRIEF section 2.1. Six and only six: more is out of demo scope
// per section 12, and the runbook calls exceeding six a stop-and-ask.
//
// Decay is integrated over dt rather than stepped, which is what lets one
// coarse Passage step land where many fine Live steps land. Rates in the brief
// are given per in-game hour, so the conversion is the only arithmetic here.

import { TICKS_PER_HOUR } from "./time.js";

export const NEEDS = ["hunger", "energy", "hygiene", "bladder", "social", "comfort"];

// Per in-game hour. BRIEF section 2.1 calls these starting points and expects
// them to change. They are mirrored in PROGRESS.md under tuning values, so
// change both together.
export const DECAY_PER_HOUR = {
  hunger: 4.2,
  energy: 3.4,
  hygiene: 2.8,
  bladder: 5.0,
  social: 2.0,
  comfort: 3.0,
};

// Thresholds the brief names explicitly.
export const HUNGRY_THRESHOLD = 20; // below this, the hungry moodlet applies
export const EXHAUSTED_THRESHOLD = 15; // below this, sleep-seeking is forced

export const NEED_MIN = 0;
export const NEED_MAX = 100;

/** The labels used on the HUD, BRIEF section 8. */
export const NEED_LABELS = {
  hunger: "Hunger",
  energy: "Energy",
  hygiene: "Hygiene",
  bladder: "Bladder",
  social: "Social",
  comfort: "Comfort",
};

export function clampNeed(value) {
  if (value < NEED_MIN) return NEED_MIN;
  if (value > NEED_MAX) return NEED_MAX;
  return value;
}

/** A fresh set of needs, all full unless overridden. */
export function createNeeds(initial = {}) {
  const needs = {};
  for (const need of NEEDS) {
    needs[need] = clampNeed(initial[need] ?? NEED_MAX);
  }
  return needs;
}

/**
 * Decay every need across dt ticks.
 *
 * @param {object} needs
 * @param {number} dt ticks, any positive size
 * @param {object|null} multipliers per-need rate multipliers, 1 being normal.
 *   This is the seam Marks act through: an emotionally_distant Mark slows
 *   Social decay (BRIEF section 2.1), so it passes { social: 0.6 } rather than
 *   special-casing anything in here.
 */
export function decayNeeds(needs, dt, multipliers = null) {
  const hours = dt / TICKS_PER_HOUR;
  for (const need of NEEDS) {
    const rate = DECAY_PER_HOUR[need] * (multipliers?.[need] ?? 1);
    needs[need] = clampNeed(needs[need] - rate * hours);
  }
  return needs;
}

/** Apply an interaction's advertised motive deltas on completion. */
export function applyMotiveDeltas(needs, deltas) {
  for (const need of Object.keys(deltas)) {
    if (!(need in needs)) continue;
    needs[need] = clampNeed(needs[need] + deltas[need]);
  }
  return needs;
}

/**
 * The nonlinear urgency weight from BRIEF section 2.2. The exponent matters:
 * the brief is explicit that linear weighting produces sims that wander
 * aimlessly instead of urgently fixing what is broken.
 */
export const NEED_DEFICIT_EXPONENT = 2.5;

export function needDeficitWeight(value) {
  return Math.pow((NEED_MAX - clampNeed(value)) / NEED_MAX, NEED_DEFICIT_EXPONENT);
}

export function isHungry(needs) {
  return needs.hunger < HUNGRY_THRESHOLD;
}

export function isExhausted(needs) {
  return needs.energy < EXHAUSTED_THRESHOLD;
}

/** The need in worst shape, for debugging and chronicle colour. */
export function mostUrgentNeed(needs) {
  let worst = NEEDS[0];
  for (const need of NEEDS) {
    if (needs[need] < needs[worst]) worst = need;
  }
  return worst;
}
