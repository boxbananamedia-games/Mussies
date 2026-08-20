// The clock. One tick is one in-game minute (Phase 0 Finding 4).
//
// dt is always measured in ticks and is never assumed to be 1. Live mode passes
// a fine dt, Passage mode passes a coarse one, and the same tickWorld runs both.
// See BRIEF section 2.6 and the CORRECTIONS note on dt-agnostic ticking.

export const TICKS_PER_HOUR = 60;
export const HOURS_PER_DAY = 24;
export const TICKS_PER_DAY = TICKS_PER_HOUR * HOURS_PER_DAY; // 1440
export const DAYS_PER_YEAR = 365;
export const TICKS_PER_YEAR = TICKS_PER_DAY * DAYS_PER_YEAR; // 525600

// BRIEF section 2.6 fixes one in-game day at 6 real minutes in Live mode.
export const REAL_SECONDS_PER_DAY = 360;
export const LIVE_TICKS_PER_REAL_SECOND = TICKS_PER_DAY / REAL_SECONDS_PER_DAY; // 4

// The two dt sizes the two clocks actually use. Passage steps a day at a time,
// which is what brings acceptance criterion 5 into budget: 20 years is 7300
// steps rather than 10,512,000.
export const DT_LIVE = 1;
export const DT_PASSAGE = TICKS_PER_DAY;

// Seasons are a name label only. Anything more is out of demo scope, BRIEF
// section 12.
export const SEASONS = ["Spring", "Summer", "Autumn", "Winter"];
const DAYS_PER_SEASON = DAYS_PER_YEAR / SEASONS.length; // 91.25

export const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export function ticksToHours(ticks) {
  return ticks / TICKS_PER_HOUR;
}

export function ticksToDays(ticks) {
  return ticks / TICKS_PER_DAY;
}

export function ticksToYears(ticks) {
  return ticks / TICKS_PER_YEAR;
}

export function yearsToTicks(years) {
  return years * TICKS_PER_YEAR;
}

/**
 * Break an absolute tick count into a calendar reading.
 * Year 1 is the first year, not year 0, because the HUD prints it.
 */
export function calendar(tick) {
  const t = Math.floor(tick);
  const dayIndex = Math.floor(t / TICKS_PER_DAY);
  const intoDay = t - dayIndex * TICKS_PER_DAY;
  const dayOfYear = dayIndex % DAYS_PER_YEAR;

  return {
    year: Math.floor(dayIndex / DAYS_PER_YEAR) + 1,
    dayOfYear,
    season: SEASONS[Math.min(SEASONS.length - 1, Math.floor(dayOfYear / DAYS_PER_SEASON))],
    weekday: WEEKDAYS[dayIndex % WEEKDAYS.length],
    hour: Math.floor(intoDay / TICKS_PER_HOUR),
    minute: intoDay % TICKS_PER_HOUR,
  };
}

/** The HUD clock string from BRIEF section 8, e.g. "Spring, Year 3 - Tuesday 14:20". */
export function formatClock(tick) {
  const c = calendar(tick);
  const hh = String(c.hour).padStart(2, "0");
  const mm = String(c.minute).padStart(2, "0");
  return `${c.season}, Year ${c.year} - ${c.weekday} ${hh}:${mm}`;
}

/** The chronicle's coarser phrasing, e.g. "the autumn of Year 7". */
export function formatSeasonYear(tick) {
  const c = calendar(tick);
  return `the ${c.season.toLowerCase()} of Year ${c.year}`;
}
