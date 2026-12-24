import type { Workout, WorkoutIntensity, WorkoutItem } from '@endurance/shared';

export type ZoneMinutes = Record<WorkoutIntensity, number>;

export const emptyZones = (): ZoneMinutes => ({ EASY: 0, MODERATE: 0, HARD: 0 });

function walk(items: WorkoutItem[], multiplier: number, acc: ZoneMinutes) {
  for (const item of items) {
    if (item.kind === 'STEP') {
      if (item.target.type === 'DURATION') acc[item.intensity] += item.target.minutes * multiplier;
    } else {
      walk(item.items, multiplier * item.repeat, acc);
    }
  }
}

/** Minutes per intensity from a workout's duration-based steps (loops multiplied). */
export function zoneMinutes(workout: Workout): ZoneMinutes {
  const acc = emptyZones();
  if (workout.structure) walk(workout.structure, 1, acc);
  return acc;
}

function hasDistance(items: WorkoutItem[]): boolean {
  return items.some((item) =>
    item.kind === 'STEP' ? item.target.type === 'DISTANCE' : hasDistance(item.items),
  );
}

/** True when some of the workout isn't reflected in the zone-time chart (distance or no steps). */
export function hasUncountedTime(workout: Workout): boolean {
  if (!workout.structure || workout.structure.length === 0) return true;
  return hasDistance(workout.structure);
}

export const addZones = (into: ZoneMinutes, from: ZoneMinutes) => {
  into.EASY += from.EASY;
  into.MODERATE += from.MODERATE;
  into.HARD += from.HARD;
};
