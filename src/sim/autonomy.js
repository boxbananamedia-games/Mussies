// What a sim is doing, and how it gets to the next thing.
//
// The dt-agnostic contract lives here as much as in world.js. An interaction is
// a discrete event with a known end tick, so the world never asks "did this
// finish during my dt". It asks "when does the next thing finish", advances
// exactly that far, and resolves the boundary. One Passage step of a whole day
// therefore runs the same thirty-odd interactions, in the same order, that
// 1440 Live steps would run. That is the property the whole build rests on and
// it is why there is no "once per call" logic anywhere below.

import { applyMotiveDeltas } from "./needs.js";
import { allAdvertisements, findInteraction } from "./objects.js";
import { chooseAdvertisement, travelTicks } from "./scoring.js";
import { resolvePose } from "./poses.js";
import { tryDefuse } from "./threats.js";
import { spend, earn } from "./economy.js";
import { appendMark } from "./marks.js";

// Floating point slack. dt can be fractional, so boundaries are compared with
// tolerance rather than equality.
export const EPS = 1e-9;

/**
 * Player control overrides autonomy. BRIEF section 2.2: a player-queued
 * interaction goes to the front of the queue with infinite score, and autonomy
 * resumes when the queue empties.
 */
export function queueInteraction(sim, interactionId, { front = true } = {}) {
  findInteraction(interactionId); // throws early on a bad id
  if (front) sim.queue.unshift(interactionId);
  else sim.queue.push(interactionId);
  return sim.queue;
}

export function clearQueue(sim) {
  sim.queue.length = 0;
}

function occupy(world, sim, object, interaction) {
  if (!interaction.blocks) return;
  const state = world.objectState.get(object.id);
  if (!state.occupants.includes(sim.id)) state.occupants.push(sim.id);
}

function release(world, sim, object, interaction) {
  if (!interaction.blocks) return;
  const state = world.objectState.get(object.id);
  const at = state.occupants.indexOf(sim.id);
  if (at !== -1) state.occupants.splice(at, 1);
}

/**
 * Pick and start the next activity. Returns true if the sim now has something
 * to do.
 *
 * A sim with nothing to do is not an error. It means every advertisement was
 * occupied or unappealing, and the world will simply carry it forward.
 */
export function beginActivity(world, sim) {
  if (sim.activity) return true;

  let chosen = null;

  // The queue wins, unconditionally. That is what "infinite score" means.
  while (sim.queue.length > 0 && chosen === null) {
    const { object, interaction } = findInteraction(sim.queue[0]);
    sim.queue.shift();
    chosen = { object, interaction, score: Infinity, source: "player" };
  }

  if (chosen === null) {
    const best = chooseAdvertisement(world, sim, world.advertisements);
    if (best === null) {
      sim.pose = "idle";
      return false;
    }
    chosen = { ...best, source: "autonomy" };
  }

  const travel = travelTicks(sim, chosen.object);
  occupy(world, sim, chosen.object, chosen.interaction);

  sim.activity = {
    objectId: chosen.object.id,
    interactionId: chosen.interaction.id,
    object: chosen.object,
    interaction: chosen.interaction,
    source: chosen.source,
    score: chosen.score,
    startedAt: world.tick,
    phase: travel > EPS ? "travel" : "act",
    remaining: travel > EPS ? travel : chosen.interaction.duration_ticks,
  };
  sim.pose = sim.activity.phase === "travel" ? "walk" : chosen.interaction.slot;
  sim.poseClip = resolvePose(sim.pose);

  return true;
}

/** Ticks until this sim's next discrete event, or Infinity if it is idle. */
export function nextBoundary(sim) {
  return sim.activity ? sim.activity.remaining : Infinity;
}

/** Advance one sim's activity clock. Needs and age are handled by world.js. */
export function advanceActivity(sim, slice) {
  if (sim.activity) sim.activity.remaining -= slice;
}

/**
 * Resolve everything that has come due for this sim. Travel ends by arriving,
 * an interaction ends by applying its advertised deltas.
 *
 * Returns the number of interactions completed, so the caller can spot a
 * runaway without inspecting internals.
 */
export function resolveBoundaries(world, sim) {
  let completed = 0;

  while (sim.activity && sim.activity.remaining <= EPS) {
    const activity = sim.activity;

    if (activity.phase === "travel") {
      // Arrived at the object's slot.
      sim.pos = { ...activity.object.pos };
      activity.phase = "act";
      activity.remaining = activity.interaction.duration_ticks;
      sim.pose = activity.interaction.slot;
      sim.poseClip = resolvePose(sim.pose);
      continue;
    }

    applyMotiveDeltas(sim.needs, activity.interaction.advertises.motives);
    if (activity.interaction.cost > 0) spend(world, sim, activity.interaction.cost);
    if (activity.interaction.pays > 0) earn(world, sim, activity.interaction.pays);
    release(world, sim, activity.object, activity.interaction);
    sim.activity = null;
    sim.pose = "idle";
    sim.poseClip = resolvePose("idle");
    completed += 1;

    world.emit({
      type: "interaction_complete",
      tick: world.tick,
      simId: sim.id,
      simName: sim.name,
      objectId: activity.objectId,
      interactionId: activity.interactionId,
      label: activity.interaction.label,
      source: activity.source,
    });

    // The "actionable during": if this was a running threat's defuse, it
    // closes here rather than at some later check.
    tryDefuse(world, sim, activity.interactionId);

    // Interactions may also carry Marks directly. Most carry none.
    for (const markSpec of activity.interaction.advertises.marks) {
      appendMark(world, sim, markSpec);
    }
  }

  return completed;
}

/** Cancel whatever a sim is doing, releasing the object mutex. */
export function abandonActivity(world, sim) {
  if (!sim.activity) return;
  release(world, sim, sim.activity.object, sim.activity.interaction);
  sim.activity = null;
  sim.pose = "idle";
  sim.poseClip = resolvePose("idle");
}

export { allAdvertisements };
