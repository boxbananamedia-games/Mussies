// The object set. BRIEF section 2.2 for the schema, section 12 for the cap.
//
// Twenty objects is a hard ceiling and exceeding it is a stop-and-ask under
// RUNBOOK section 6. Phase 1 declares the seven that cover the six needs, which
// is all a headless run needs to keep a sim alive. Phase 3 fills the set out.
//
// Positions are grid tiles in a single household. Phase 1 uses them only for
// path cost and travel time; Phase 2 replaces the straight-line distance with
// real grid pathfinding behind the same function, and nothing else changes.

import { defineInteraction } from "./interactions.js";
import { TICKS_PER_HOUR } from "./time.js";

export const MAX_OBJECTS = 20;

const H = TICKS_PER_HOUR;

function defineObject(decl) {
  return Object.freeze({
    id: decl.id,
    label: decl.label,
    room: decl.room,
    pos: Object.freeze({ ...decl.pos }),
    interactions: Object.freeze(decl.interactions.map(defineInteraction)),
  });
}

export const OBJECTS = [
  defineObject({
    id: "fridge",
    label: "Fridge",
    room: "kitchen",
    pos: { x: 2, y: 1 },
    interactions: [
      {
        // The brief's own worked example, with the Phase 0 correction:
        // duration_ticks 180 -> 45, because a tick is one in-game minute.
        id: "fridge.cook_meal",
        label: "Cook a meal",
        slot: "stand_use_low",
        duration_ticks: 45,
        requires: { skill: null, item: null },
        advertises: { motives: { hunger: +45 }, marks: [], relationship: null },
        blocks: true,
        capacity: 1,
        tags: ["chore", "food"],
      },
      {
        id: "fridge.cold_snack",
        label: "Eat something cold",
        slot: "stand_use_low",
        duration_ticks: 8,
        advertises: { motives: { hunger: +18 } },
        tags: ["food"],
      },
    ],
  }),

  defineObject({
    id: "dining_table",
    label: "Dining table",
    room: "kitchen",
    pos: { x: 5, y: 2 },
    interactions: [
      {
        id: "dining_table.sit_and_eat",
        label: "Sit and eat",
        slot: "eat_seated",
        duration_ticks: 30,
        advertises: { motives: { hunger: +28, comfort: +10, social: +6 } },
        capacity: 4,
        tags: ["food", "social_light"],
      },
    ],
  }),

  defineObject({
    id: "bed",
    label: "Bed",
    room: "bedroom",
    pos: { x: 10, y: 8 },
    interactions: [
      {
        id: "bed.sleep",
        label: "Sleep",
        slot: "sleep",
        duration_ticks: 8 * H,
        advertises: { motives: { energy: +75, comfort: +20, hygiene: -6 } },
        tags: ["rest"],
      },
      {
        id: "bed.nap",
        label: "Nap",
        slot: "sleep",
        duration_ticks: 2 * H,
        advertises: { motives: { energy: +28, comfort: +8 } },
        tags: ["rest"],
      },
    ],
  }),

  defineObject({
    id: "shower",
    label: "Shower",
    room: "bathroom",
    pos: { x: 8, y: 1 },
    interactions: [
      {
        id: "shower.wash",
        label: "Take a shower",
        slot: "groom",
        duration_ticks: 22,
        advertises: { motives: { hygiene: +70, comfort: +6 } },
        tags: ["hygiene"],
      },
    ],
  }),

  defineObject({
    id: "toilet",
    label: "Toilet",
    room: "bathroom",
    pos: { x: 9, y: 1 },
    interactions: [
      {
        id: "toilet.use",
        label: "Use the toilet",
        slot: "relieve_seated",
        duration_ticks: 6,
        advertises: { motives: { bladder: +90, hygiene: -4 } },
        tags: ["hygiene"],
      },
    ],
  }),

  defineObject({
    id: "sofa",
    label: "Sofa",
    room: "living_room",
    pos: { x: 4, y: 6 },
    interactions: [
      {
        id: "sofa.relax",
        label: "Sit and do nothing",
        slot: "sit_idle_f",
        duration_ticks: 45,
        advertises: { motives: { comfort: +45, energy: +6 } },
        capacity: 3,
        tags: ["rest"],
      },
      {
        id: "sofa.doze",
        label: "Doze off",
        slot: "doze_seated",
        duration_ticks: 90,
        advertises: { motives: { energy: +22, comfort: +25 } },
        capacity: 3,
        tags: ["rest"],
      },
    ],
  }),

  defineObject({
    id: "phone",
    label: "Phone",
    room: "living_room",
    pos: { x: 6, y: 5 },
    interactions: [
      {
        id: "phone.call_someone",
        label: "Call someone",
        slot: "phone",
        duration_ticks: 20,
        advertises: { motives: { social: +40 } },
        // The Mark seam: an emotionally_distant Mark biases against this via
        // tags, not via the object id.
        tags: ["social", "social_positive"],
      },
      {
        // The feud defuse. Nothing opens a feud until Phase 5, when a second
        // family exists, so this is currently unreachable by design.
        id: "phone.make_amends",
        label: "Make amends",
        slot: "phone",
        duration_ticks: 35,
        advertises: { motives: { social: +20, comfort: +10 } },
        tags: ["social", "social_positive", "defuse"],
      },
    ],
  }),

  defineObject({
    // Income. Decided with the user 2026-08-20: a work interaction, not a
    // career. One object, one shift, no progression tree, no titles, no
    // promotion ladder, which keeps it inside BRIEF section 12's exclusion of
    // "careers with progression trees" while giving money somewhere to come
    // from. A shift costs energy and social and pays a flat wage, so working
    // too much is its own problem and working too little is another one.
    id: "workplace",
    label: "Work",
    room: "town",
    pos: { x: 28, y: 10 },
    interactions: [
      {
        id: "workplace.day_shift",
        label: "Go to work",
        slot: "desk_work",
        duration_ticks: 8 * H,
        advertises: { motives: { energy: -22, social: -8, comfort: -10, hygiene: -8 } },
        pays: 450,
        minAge: 18,
        // Tagged "chore" as well as "work" so a frugal Mark makes a sim work
        // more and a resentful one makes them work less, with no code that
        // knows this object exists.
        tags: ["work", "chore", "errand"],
      },
    ],
  }),

  defineObject({
    id: "clinic",
    label: "Clinic",
    room: "town",
    pos: { x: 24, y: 14 },
    interactions: [
      {
        // "Illness runs a symptom season (visible moodlet, a doctor
        // interaction available, costs money)." BRIEF section 2.3.
        id: "clinic.see_doctor",
        label: "See a doctor",
        slot: "desk_work",
        duration_ticks: 90,
        advertises: { motives: { comfort: +12, energy: -8 } },
        cost: 800,
        tags: ["health", "defuse", "errand"],
      },
    ],
  }),

  defineObject({
    id: "desk",
    label: "Desk",
    room: "living_room",
    pos: { x: 3, y: 5 },
    interactions: [
      {
        id: "desk.paperwork",
        label: "Do the paperwork",
        slot: "desk_work",
        duration_ticks: 60,
        advertises: { motives: { comfort: -6, energy: -10, social: -4 } },
        tags: ["chore", "errand"],
      },
      {
        // The debt defuse. Note it needs money the sim in debt does not have,
        // which is deliberate: BRIEF section 2.3 distinguishes random
        // punishment from "foreseeable catastrophe you could not afford to
        // prevent". There is no income until property and jobs arrive in Phase
        // 5, so at present debt is a one way road once it opens. The three
        // warnings still fire, which is what this step exists to prove.
        id: "desk.settle_debts",
        label: "Settle what you owe",
        slot: "desk_work",
        duration_ticks: 45,
        advertises: { motives: { comfort: +25 } },
        cost: 500,
        tags: ["chore", "defuse", "errand"],
      },
    ],
  }),

  defineObject({
    id: "drinks_cabinet",
    label: "Drinks cabinet",
    room: "living_room",
    pos: { x: 5, y: 7 },
    interactions: [
      {
        // BRIEF section 2.3 names this literally, as the unlock a
        // grief_unresolved Mark grants. Locked until a Mark opens it.
        id: "drinks_cabinet.drink_alone",
        label: "Drink alone",
        slot: "drink_standing",
        duration_ticks: 40,
        advertises: { motives: { comfort: +30, social: -10, hygiene: -4 } },
        locked: true,
        tags: ["vice", "solitary"],
      },
    ],
  }),
];

if (OBJECTS.length > MAX_OBJECTS) {
  throw new Error(
    `objects: ${OBJECTS.length} declared, cap is ${MAX_OBJECTS} (BRIEF section 12). Exceeding it is a stop-and-ask.`
  );
}

const BY_ID = new Map(OBJECTS.map((o) => [o.id, o]));

export function getObject(id) {
  const obj = BY_ID.get(id);
  if (!obj) throw new Error(`getObject: unknown object "${id}"`);
  return obj;
}

export function findInteraction(interactionId) {
  for (const obj of OBJECTS) {
    for (const interaction of obj.interactions) {
      if (interaction.id === interactionId) return { object: obj, interaction };
    }
  }
  throw new Error(`findInteraction: unknown interaction "${interactionId}"`);
}

/** Every (object, interaction) pair in the household, for scoring. */
export function allAdvertisements(objects = OBJECTS) {
  const out = [];
  for (const object of objects) {
    for (const interaction of object.interactions) {
      out.push({ object, interaction });
    }
  }
  return out;
}

/**
 * Runtime state for the objects, kept separate from the frozen declarations so
 * that the declarations stay static the way the brief intends.
 */
export function createObjectState(objects = OBJECTS) {
  const state = new Map();
  for (const object of objects) {
    state.set(object.id, { occupants: [] });
  }
  return state;
}
