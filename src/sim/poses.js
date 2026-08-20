// Pose archetypes. BRIEF section 4.3, as corrected by Phase 0 Findings 17 and 18.
//
// This file is the indirection layer, and it exists so that a wrong clip id is
// a one-line data fix rather than a change to gameplay code. Interactions name
// an archetype in their `slot` field. Nothing outside this file ever names a
// numeric animation id.
//
// Two Phase 0 facts drive the contents:
//
//   1. All 26 ids the brief listed are verified exact, but none of them are
//      `_inplace` variants. Movement is engine-driven on a grid, so locomotion
//      MUST use the _inplace clips or the character fights its own animation
//      for position.
//   2. The library has no eating, cooking, reading, washing, desk-work or
//      crying clip anywhere in its 678 actions. Three of the six needs have no
//      literal animation. The substitutions below are deliberate and are the
//      reason this indirection layer is worth having.
//
// `clip` is the catalog name, kept only so a human can cross-check. Match on
// `id`. Never match on name: id 42 uses a curly apostrophe in its filename.

export const POSES = {
  // Idle and locomotion.
  idle: { id: 0, clip: "Idle" },
  idle_alt: { id: 11, clip: "Idle_02" },
  idle_alt2: { id: 12, clip: "Idle_03" },
  walk: { id: 613, clip: "Casual_Walk_inplace", note: "root motion stripped" },
  run: { id: 673, clip: "Standard_Forward_Charge_inplace", note: "root motion stripped" },
  turn_left: { id: 576, clip: "Idle_Turn_Left" },
  turn_right: { id: 586, clip: "Idle_Turn_Right" },

  // Seating.
  sit_enter: { id: 60, clip: "Walk_to_Sit" },
  sit_idle_f: { id: 32, clip: "Chair_Sit_Idle_F" },
  sit_idle_m: { id: 33, clip: "Chair_Sit_Idle_M" },
  sit_exit_f: { id: 52, clip: "Sit_to_Stand_Transition_F" },
  sit_exit_m: { id: 53, clip: "Sit_to_Stand_Transition_M" },

  // Sleep.
  sleep: { id: 267, clip: "Sleep_Normally" },
  sleep_restless: { id: 270, clip: "Toss_and_Turn" },
  wake: { id: 271, clip: "Wake_Up_and_Look_Up" },
  doze_seated: { id: 268, clip: "Sit_and_Doze_Off" },
  sick_in_bed: { id: 264, clip: "Cough_While_Sleeping" },

  // Handling objects.
  pick_up_low: { id: 276, clip: "Male_Bend_Over_Pick_Up" },
  pick_up_crouch: { id: 274, clip: "Female_Crouch_Pick_Up_Place_Side" },
  push: { id: 261, clip: "Push_and_Walk_Forward" },

  // Social.
  talk_standing: { id: 56, clip: "Stand_and_Chat" },
  talk_walking: { id: 37, clip: "Discuss_While_Moving" },
  listen: { id: 47, clip: "Listening_Gesture" },
  agree: { id: 25, clip: "Agree_Gesture" },
  argue: { id: 26, clip: "Angry_Stomp" },
  greet: { id: 28, clip: "Big_Wave_Hello" },
  phone: { id: 50, clip: "Phone_Call_Gesture" },
  confused: { id: 36, clip: "Confused_Scratch" },
  elderly_doze: { id: 38, clip: "Dozing_Elderly" },

  // Substitutions for verbs the library does not contain. Finding 18.
  // The brief's own worked example, fridge.cook_meal, lands here.
  stand_use_low: { id: 284, clip: "Collect_Object", substitute_for: "cooking, preparing food" },
  eat_seated: { id: 343, clip: "Sit_and_Drink", substitute_for: "eating a meal" },
  drink_standing: { id: 342, clip: "Stand_and_Drink" },
  groom: { id: 48, clip: "Mirror_Viewing", substitute_for: "washing, bathing" },
  relieve_seated: { id: 32, clip: "Chair_Sit_Idle_F", substitute_for: "toilet, kept brief and seated" },
  desk_work: { id: 307, clip: "Sitting_Answering_Questions", substitute_for: "paperwork, bills" },
  distress: { id: 316, clip: "Headache_Relief", substitute_for: "grief, crying" },
  tantrum: { id: 368, clip: "Angry_To_Tantrum_Sit" },
  open_door: { id: 285, clip: "open_door" },
  carry: { id: 611, clip: "Carry_Heavy_Object_Walk_inplace", note: "root motion stripped" },
};

/** Every archetype an interaction may name in its `slot`. */
export const POSE_NAMES = Object.keys(POSES);

/**
 * Resolve an archetype to its animation clip id.
 * Throws rather than falling back, because a silent default here shows up
 * later as a character doing the wrong thing for no traceable reason.
 */
export function resolvePose(name) {
  const pose = POSES[name];
  if (!pose) {
    throw new Error(`resolvePose: unknown pose archetype "${name}"`);
  }
  return pose.id;
}

export function isPose(name) {
  return Object.prototype.hasOwnProperty.call(POSES, name);
}

/**
 * The distinct clips that actually have to be generated, deduplicated.
 * Several archetypes deliberately share a clip (relieve_seated reuses
 * sit_idle_f), so this is smaller than POSE_NAMES and is the real Phase 7
 * budget line at 8 credits per clip via 3d_rigging.
 */
export function requiredClipIds() {
  return [...new Set(Object.values(POSES).map((p) => p.id))].sort((a, b) => a - b);
}

/** The six clips Phase 2 needs, per BRIEF section 10. */
export const PHASE_2_POSES = ["idle", "walk", "sit_enter", "sit_idle_f", "sit_exit_f", "sleep"];
