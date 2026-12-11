import type { WakeCalculationInput, WakeCalculationResult } from './types.ts';

const MS_PER_MIN = 60_000;

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Deterministic wake-time calculator.
 * Computes wake time backward from target arrival, applies bounded AI/sleep-cycle
 * adjustments, and enforces hard [earliestWakeMs, latestWakeMs] guardrails.
 */
export function calculateWakeTime(input: WakeCalculationInput): WakeCalculationResult {
  const { rule, commuteDurationMins, weatherBufferMins } = input;

  if (rule.earliestWakeMs > rule.latestWakeMs) {
    throw new Error('earliestWakeMs cannot be greater than latestWakeMs');
  }

  const boundedPrepOffset = clampNumber(
    rule.learnedPrepOffsetMins,
    -15,
    rule.maxLearnedPrepOffsetMins
  );
  const totalPrepMins = Math.max(0, rule.plannedPrepMins + boundedPrepOffset);
  const totalCommuteMins = Math.max(
    0,
    commuteDurationMins + rule.learnedCommuteOffsetMins
  );
  const effectiveWeatherMins = rule.weatherBufferEnabled
    ? Math.max(0, weatherBufferMins)
    : 0;
  const boundedAiMins = clampNumber(input.aiAdjustmentMins ?? 0, -5, 10);

  const totalLeadMins =
    totalCommuteMins + totalPrepMins + effectiveWeatherMins + boundedAiMins;

  const rawWakeMs = rule.targetArrivalMs - totalLeadMins * MS_PER_MIN;
  let candidateWakeMs = rawWakeMs;
  let snappedForSleepCycleMins = 0;

  if (input.sleepCyclePrefs?.enabled && input.sleepCyclePrefs.maxEarlySnapMins > 0) {
    const cycleMs = input.sleepCyclePrefs.cycleLengthMins * MS_PER_MIN;
    const remainder = rawWakeMs % cycleMs;
    const snapMins = Math.round(remainder / MS_PER_MIN);
    if (snapMins > 0 && snapMins <= input.sleepCyclePrefs.maxEarlySnapMins) {
      candidateWakeMs = rawWakeMs - snapMins * MS_PER_MIN;
      snappedForSleepCycleMins = snapMins;
    }
  }

  let finalWakeMs = candidateWakeMs;
  let clampedTo: 'earliest' | 'latest' | null = null;

  if (candidateWakeMs < rule.earliestWakeMs) {
    finalWakeMs = rule.earliestWakeMs;
    clampedTo = 'earliest';
  } else if (candidateWakeMs > rule.latestWakeMs) {
    finalWakeMs = rule.latestWakeMs;
    clampedTo = 'latest';
  }

  return {
    rawWakeMs,
    finalWakeMs,
    clampedTo,
    totalPrepMins,
    totalCommuteMins,
    snappedForSleepCycleMins,
  };
}
