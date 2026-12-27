import type { PrimarySport, WorkoutIntensity } from '@endurance/shared';

/** The same palette as the web app (Tailwind slate + emerald). */
export const colors = {
  background: '#f8fafc',
  surface: '#ffffff',
  border: '#e2e8f0',
  borderStrong: '#cbd5e1',
  text: '#0f172a',
  textMuted: '#64748b',
  primary: '#059669',
  primarySoft: '#ecfdf5',
  primaryText: '#047857',
  danger: '#dc2626',
  dangerSoft: '#fef2f2',
};

export const SPORT_LABELS: Record<PrimarySport, string> = {
  RUNNING: 'Running',
  CYCLING: 'Cycling',
  SWIMMING: 'Swimming',
  GYM: 'Gym',
  OTHER: 'Other',
};

export const SPORT_COLORS: Record<PrimarySport, { bg: string; text: string }> = {
  RUNNING: { bg: '#ffedd5', text: '#9a3412' },
  CYCLING: { bg: '#dbeafe', text: '#1e40af' },
  SWIMMING: { bg: '#cffafe', text: '#155e75' },
  GYM: { bg: '#f3e8ff', text: '#6b21a8' },
  OTHER: { bg: '#f1f5f9', text: '#334155' },
};

export const INTENSITY_LABELS: Record<WorkoutIntensity, string> = {
  EASY: 'Easy',
  MODERATE: 'Moderate',
  HARD: 'Hard',
};

export const INTENSITY_COLORS: Record<WorkoutIntensity, { bg: string; text: string }> = {
  EASY: { bg: '#d1fae5', text: '#065f46' },
  MODERATE: { bg: '#fef3c7', text: '#92400e' },
  HARD: { bg: '#fee2e2', text: '#991b1b' },
};
