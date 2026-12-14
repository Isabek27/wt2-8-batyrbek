const CYCLE_MINUTES = 90;
const MINUTES_PER_DAY = 24 * 60;
const CYCLE_OPTIONS = [
  { cycles: 6, label: 'Extended recovery' },
  { cycles: 5, label: 'Optimal' },
  { cycles: 4, label: 'Minimum' },
];

/**
 * Formats minutes since midnight (0..1439) as "HH:MM".
 * @param {number} totalMinutes
 * @returns {string}
 */
function formatMinutesToTime(totalMinutes) {
  const normalized = ((totalMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Determines sleep onset latency category based on minutes to fall asleep.
 * @param {number} fallAsleepMin
 * @returns {{ category: string, categoryLabel: string }}
 */
function classifySleepLatency(fallAsleepMin) {
  if (fallAsleepMin <= 20) {
    return { category: 'optimal', categoryLabel: 'Optimal sleep latency' };
  }
  if (fallAsleepMin <= 45) {
    return { category: 'moderate', categoryLabel: 'Delayed sleep latency' };
  }
  return { category: 'high', categoryLabel: 'High sleep latency' };
}

/**
 * Pure function: calculates recommended bedtimes for 6, 5, and 4 sleep cycles (90 min each).
 * Performs no I/O and has no side effects.
 *
 * @param {{ wakeUpTime: string, fallAsleepMin: number }} input
 * @returns {{
 *   cycleMinutes: number,
 *   recommendedCycles: number,
 *   category: string,
 *   categoryLabel: string,
 *   options: Array<{ cycles: number, bedtime: string, sleepHours: number, label: string }>
 * }}
 */
export function calculateSleepCycles({ wakeUpTime, fallAsleepMin }) {
  const [hoursStr, minutesStr] = wakeUpTime.split(':');
  const wakeTotalMinutes = Number(hoursStr) * 60 + Number(minutesStr);

  const options = CYCLE_OPTIONS.map(({ cycles, label }) => {
    const sleepMinutes = cycles * CYCLE_MINUTES;
    const sleepHours = Number((sleepMinutes / 60).toFixed(1));
    const bedtimeMinutes = wakeTotalMinutes - sleepMinutes - fallAsleepMin;

    return {
      cycles,
      bedtime: formatMinutesToTime(bedtimeMinutes),
      sleepHours,
      label,
    };
  });

  const { category, categoryLabel } = classifySleepLatency(fallAsleepMin);

  return {
    cycleMinutes: CYCLE_MINUTES,
    recommendedCycles: 5,
    category,
    categoryLabel,
    options,
  };
}
