import type { LearnedOffsetsUpdate, MorningOutcome } from './types.ts';

const MS_PER_MIN = 60_000;
const OUTLIER_THRESHOLD_MINS = 30;
const LATE_ALPHA = 0.5;
const EARLY_ALPHA = 0.15;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function applyAsymmetricEma(current: number, errorMins: number): number {
  const alpha = errorMins > 0 ? LATE_ALPHA : EARLY_ALPHA;
  return Number((current + alpha * errorMins).toFixed(2));
}

/**
 * Closed-loop habit learner.
 * Splits arrival error into Prep Error (home/doom-scroll) and Commute Error
 * (last-mile parking/walking), using asymmetric EMA to bias toward punctuality.
 */
export function updateLearnedOffsets(outcome: MorningOutcome): LearnedOffsetsUpdate {
  const arrivalDeltaMins = (outcome.actualArrivalMs - outcome.targetArrivalMs) / MS_PER_MIN;
  const actualPrepMins = (outcome.actualDepartureMs - outcome.actualWakeMs) / MS_PER_MIN;
  const actualCommuteMins = (outcome.actualArrivalMs - outcome.actualDepartureMs) / MS_PER_MIN;

  const prepErrorMins = actualPrepMins - (outcome.plannedPrepMins + outcome.currentPrepOffsetMins);
  const commuteErrorMins =
    actualCommuteMins - (outcome.predictedCommuteMins + outcome.currentCommuteOffsetMins);

  if (Math.abs(arrivalDeltaMins) > OUTLIER_THRESHOLD_MINS) {
    return {
      ignoredAsOutlier: true,
      reason: `Arrival delta (${arrivalDeltaMins.toFixed(1)}m) exceeded ±${OUTLIER_THRESHOLD_MINS}m outlier threshold.`,
      arrivalDeltaMins,
      prepErrorMins,
      commuteErrorMins,
      nextPrepOffsetMins: outcome.currentPrepOffsetMins,
      nextCommuteOffsetMins: outcome.currentCommuteOffsetMins,
    };
  }

  const maxPrepCap = outcome.maxPrepOffsetMins ?? 25;
  const nextPrepOffsetMins = clamp(
    applyAsymmetricEma(outcome.currentPrepOffsetMins, prepErrorMins),
    -15,
    maxPrepCap
  );
  const nextCommuteOffsetMins = clamp(
    applyAsymmetricEma(outcome.currentCommuteOffsetMins, commuteErrorMins),
    -10,
    25
  );

  return {
    ignoredAsOutlier: false,
    arrivalDeltaMins,
    prepErrorMins,
    commuteErrorMins,
    nextPrepOffsetMins,
    nextCommuteOffsetMins,
  };
}
