export interface Coordinates {
  lat: number;
  lng: number;
}

export interface PrepBlock {
  id: string;
  label: string;
  mins: number;
}

export interface SleepCyclePrefs {
  enabled: boolean;
  cycleLengthMins: number;
  maxEarlySnapMins: number;
}

export type TransportMode = 'DRIVE' | 'TRANSIT' | 'WALK' | 'BICYCLE';

export interface AlarmRule {
  id: string;
  userId: string;
  label: string;
  isActive: boolean;
  daysOfWeek: number[];
  destination: {
    address: string;
    lat: number;
    lng: number;
  };
  transportMode: TransportMode;
  targetArrivalMs: number;
  earliestWakeMs: number;
  latestWakeMs: number;
  plannedPrepMins: number;
  learnedPrepOffsetMins: number;
  learnedCommuteOffsetMins: number;
  maxLearnedPrepOffsetMins: number;
  weatherBufferEnabled: boolean;
}

export interface WakeCalculationInput {
  rule: AlarmRule;
  commuteDurationMins: number;
  weatherBufferMins: number;
  aiAdjustmentMins?: number;
  sleepCyclePrefs?: SleepCyclePrefs;
}

export interface WakeCalculationResult {
  rawWakeMs: number;
  finalWakeMs: number;
  clampedTo: 'earliest' | 'latest' | null;
  totalPrepMins: number;
  totalCommuteMins: number;
  snappedForSleepCycleMins: number;
}

export interface MorningOutcome {
  targetArrivalMs: number;
  actualWakeMs: number;
  actualDepartureMs: number;
  actualArrivalMs: number;
  plannedPrepMins: number;
  predictedCommuteMins: number;
  currentPrepOffsetMins: number;
  currentCommuteOffsetMins: number;
  maxPrepOffsetMins?: number;
}

export interface LearnedOffsetsUpdate {
  ignoredAsOutlier: boolean;
  reason?: string;
  arrivalDeltaMins: number;
  prepErrorMins: number;
  commuteErrorMins: number;
  nextPrepOffsetMins: number;
  nextCommuteOffsetMins: number;
}
