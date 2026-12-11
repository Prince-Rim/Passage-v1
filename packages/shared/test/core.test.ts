import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateWakeTime, updateLearnedOffsets } from '../src/index.ts';
import type { AlarmRule } from '../src/index.ts';

const MIN = 60_000;
const BASE_DAY = Date.UTC(2026, 11, 12, 0, 0, 0);
const atTime = (hours: number, mins = 0) => BASE_DAY + (hours * 60 + mins) * MIN;

function makeRule(overrides: Partial<AlarmRule> = {}): AlarmRule {
  return {
    id: 'rule-1',
    userId: 'user-1',
    label: 'Work',
    isActive: true,
    daysOfWeek: [1, 2, 3, 4, 5],
    destination: { address: 'HQ', lat: 37.422, lng: -122.084 },
    transportMode: 'DRIVE',
    targetArrivalMs: atTime(9, 0),
    earliestWakeMs: atTime(6, 0),
    latestWakeMs: atTime(7, 30),
    plannedPrepMins: 40,
    learnedPrepOffsetMins: 0,
    learnedCommuteOffsetMins: 0,
    maxLearnedPrepOffsetMins: 25,
    weatherBufferEnabled: true,
    ...overrides,
  };
}

describe('calculateWakeTime', () => {
  it('computes deterministic wake time backward from target arrival', () => {
    const result = calculateWakeTime({
      rule: makeRule(),
      commuteDurationMins: 35,
      weatherBufferMins: 5,
    });
    // 09:00 - (40 prep + 35 commute + 5 weather = 80m) = 07:40 -> clamped to 07:30 latest
    assert.equal(result.rawWakeMs, atTime(7, 40));
    assert.equal(result.finalWakeMs, atTime(7, 30));
    assert.equal(result.clampedTo, 'latest');
  });

  it('clamps to earliestWakeMs when traffic is extreme', () => {
    const result = calculateWakeTime({
      rule: makeRule(),
      commuteDurationMins: 180,
      weatherBufferMins: 15,
    });
    assert.equal(result.finalWakeMs, atTime(6, 0));
    assert.equal(result.clampedTo, 'earliest');
  });

  it('caps learned prep offset at maxLearnedPrepOffsetMins', () => {
    const result = calculateWakeTime({
      rule: makeRule({ learnedPrepOffsetMins: 60, maxLearnedPrepOffsetMins: 20 }),
      commuteDurationMins: 60,
      weatherBufferMins: 0,
    });
    // 40 + 20 (capped) = 60 prep + 60 commute = 120m -> 07:00
    assert.equal(result.totalPrepMins, 60);
    assert.equal(result.finalWakeMs, atTime(7, 0));
    assert.equal(result.clampedTo, null);
  });
});

describe('updateLearnedOffsets', () => {
  it('shifts offsets aggressively when user arrives late due to doom-scrolling', () => {
    const update = updateLearnedOffsets({
      targetArrivalMs: atTime(9, 0),
      actualWakeMs: atTime(7, 0),
      actualDepartureMs: atTime(8, 0), // took 60m instead of 40m planned (+20m error)
      actualArrivalMs: atTime(9, 20), // 20m late
      plannedPrepMins: 40,
      predictedCommuteMins: 80,
      currentPrepOffsetMins: 0,
      currentCommuteOffsetMins: 0,
    });

    assert.equal(update.ignoredAsOutlier, false);
    assert.equal(update.prepErrorMins, 20);
    assert.equal(update.nextPrepOffsetMins, 10); // 50% of +20m late error
    assert.equal(update.nextCommuteOffsetMins, 0);
  });

  it('ignores extreme outliers (>30 mins off)', () => {
    const update = updateLearnedOffsets({
      targetArrivalMs: atTime(9, 0),
      actualWakeMs: atTime(7, 0),
      actualDepartureMs: atTime(8, 30),
      actualArrivalMs: atTime(9, 45), // 45m late
      plannedPrepMins: 40,
      predictedCommuteMins: 40,
      currentPrepOffsetMins: 5,
      currentCommuteOffsetMins: 2,
    });

    assert.equal(update.ignoredAsOutlier, true);
    assert.equal(update.nextPrepOffsetMins, 5);
    assert.equal(update.nextCommuteOffsetMins, 2);
  });
});
