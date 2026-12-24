import type { PrimarySport, WorkoutIntensity, WorkoutTarget } from '@endurance/shared';

export const SPORT_LABELS: Record<PrimarySport, string> = {
  RUNNING: 'Running',
  CYCLING: 'Cycling',
  SWIMMING: 'Swimming',
  GYM: 'Gym',
  OTHER: 'Other',
};

export const SPORT_PILL: Record<PrimarySport, string> = {
  RUNNING: 'bg-orange-50 text-orange-800',
  CYCLING: 'bg-blue-50 text-blue-800',
  SWIMMING: 'bg-teal-50 text-teal-800',
  GYM: 'bg-purple-50 text-purple-800',
  OTHER: 'bg-slate-100 text-slate-700',
};

export const INTENSITY_LABELS: Record<WorkoutIntensity, string> = {
  EASY: 'Easy',
  MODERATE: 'Moderate',
  HARD: 'Hard',
};

export const INTENSITY_BADGE: Record<WorkoutIntensity, string> = {
  EASY: 'bg-emerald-50 text-emerald-700',
  MODERATE: 'bg-amber-50 text-amber-700',
  HARD: 'bg-red-50 text-red-700',
};

const formatMinutes = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h}h ${m}min` : `${h}h`;
};

export const formatTarget = (target: WorkoutTarget): string =>
  target.type === 'DURATION'
    ? formatMinutes(target.minutes)
    : target.meters >= 1000
      ? `${target.meters / 1000} km`
      : `${target.meters} m`;
