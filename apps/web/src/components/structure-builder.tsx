import {
  WORKOUT_MAX_DEPTH,
  type PrimarySport,
  type WorkoutIntensity,
  type WorkoutItem,
  type WorkoutLoop,
  type WorkoutStep,
} from '@endurance/shared';
import { useState } from 'react';

export const SPORTS: { value: PrimarySport; label: string }[] = [
  { value: 'RUNNING', label: 'Running' },
  { value: 'CYCLING', label: 'Cycling' },
  { value: 'SWIMMING', label: 'Swimming' },
  { value: 'GYM', label: 'Gym' },
  { value: 'OTHER', label: 'Other' },
];

const INTENSITIES: { value: WorkoutIntensity; label: string }[] = [
  { value: 'EASY', label: 'Easy' },
  { value: 'MODERATE', label: 'Moderate' },
  { value: 'HARD', label: 'Hard' },
];

const smallInput =
  'rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600/30 outline-none';

const defaultStep = (): WorkoutStep => ({
  kind: 'STEP',
  intensity: 'EASY',
  target: { type: 'DURATION', minutes: 10 },
});
const defaultLoop = (): WorkoutLoop => ({ kind: 'LOOP', repeat: 4, items: [defaultStep()] });

function Controls({
  onUp,
  onDown,
  onRemove,
}: {
  onUp: () => void;
  onDown: () => void;
  onRemove?: () => void;
}) {
  const btn = 'px-1 text-slate-400 hover:text-slate-700 disabled:opacity-30';
  return (
    <div className="flex shrink-0 items-center">
      <button type="button" aria-label="Move up" className={btn} onClick={onUp}>
        ↑
      </button>
      <button type="button" aria-label="Move down" className={btn} onClick={onDown}>
        ↓
      </button>
      <button
        type="button"
        aria-label="Remove"
        className="px-1 text-slate-300 hover:text-red-600 disabled:opacity-30"
        onClick={onRemove}
        disabled={!onRemove}
      >
        ✕
      </button>
    </div>
  );
}

function StepRow({ step, onChange }: { step: WorkoutStep; onChange: (s: WorkoutStep) => void }) {
  const isDistance = step.target.type === 'DISTANCE';
  const meters = step.target.type === 'DISTANCE' ? step.target.meters : 0;
  const minutes = step.target.type === 'DURATION' ? step.target.minutes : 0;
  // Distance is stored in metres; the unit is only a display/entry choice (default km).
  const [unit, setUnit] = useState<'km' | 'm'>(meters % 1000 === 0 ? 'km' : 'm');

  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const setDuration = (h: number, m: number) =>
    onChange({
      ...step,
      target: { type: 'DURATION', minutes: Math.min(1440, Math.max(1, h * 60 + m)) },
    });

  const distanceValue = unit === 'km' ? meters / 1000 : meters;
  const setDistance = (value: number, u: 'km' | 'm') =>
    onChange({
      ...step,
      target: {
        type: 'DISTANCE',
        meters: Math.max(1, Math.round(value * (u === 'km' ? 1000 : 1))),
      },
    });

  const num = (e: React.ChangeEvent<HTMLInputElement>) => Math.max(0, Number(e.target.value) || 0);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select
        aria-label="Intensity"
        value={step.intensity}
        onChange={(e) => onChange({ ...step, intensity: e.target.value as WorkoutIntensity })}
        className={smallInput}
      >
        {INTENSITIES.map((i) => (
          <option key={i.value} value={i.value}>
            {i.label}
          </option>
        ))}
      </select>
      <select
        aria-label="Target type"
        value={step.target.type}
        onChange={(e) => {
          if (e.target.value === 'DISTANCE') {
            setUnit('km');
            onChange({ ...step, target: { type: 'DISTANCE', meters: 1000 } });
          } else {
            onChange({ ...step, target: { type: 'DURATION', minutes: 10 } });
          }
        }}
        className={smallInput}
      >
        <option value="DURATION">Duration</option>
        <option value="DISTANCE">Distance</option>
      </select>

      {isDistance ? (
        <>
          <input
            aria-label="Distance"
            type="number"
            min="0"
            step={unit === 'km' ? '0.1' : '1'}
            value={distanceValue}
            onChange={(e) => setDistance(num(e), unit)}
            className={`${smallInput} w-20`}
          />
          <select
            aria-label="Distance unit"
            value={unit}
            onChange={(e) => setUnit(e.target.value as 'km' | 'm')}
            className={smallInput}
          >
            <option value="km">km</option>
            <option value="m">m</option>
          </select>
        </>
      ) : (
        <>
          <input
            aria-label="Hours"
            type="number"
            min="0"
            value={hrs}
            onChange={(e) => setDuration(num(e), mins)}
            className={`${smallInput} w-14`}
          />
          <span className="text-xs text-slate-500">h</span>
          <input
            aria-label="Minutes"
            type="number"
            min="0"
            value={mins}
            onChange={(e) => setDuration(hrs, num(e))}
            className={`${smallInput} w-14`}
          />
          <span className="text-xs text-slate-500">min</span>
        </>
      )}

      <input
        aria-label="Step label"
        value={step.label ?? ''}
        onChange={(e) => onChange({ ...step, label: e.target.value || undefined })}
        placeholder="Label (optional)"
        className={`${smallInput} flex-1`}
      />
    </div>
  );
}

/** Recursive editor for an ordered list of steps and nested loops. Used for workouts and templates. */
export function StructureEditor({
  items,
  depth,
  allowEmpty,
  onChange,
}: {
  items: WorkoutItem[];
  depth: number;
  allowEmpty: boolean;
  onChange: (items: WorkoutItem[]) => void;
}) {
  const set = (i: number, item: WorkoutItem) =>
    onChange(items.map((it, idx) => (idx === i ? item : it)));
  const remove = (i: number) => onChange(items.filter((_, idx) => idx !== i));
  const move = (i: number, dir: number) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };
  const canRemove = allowEmpty || items.length > 1;

  return (
    <div className="space-y-2">
      {items.map((item, i) => {
        const controls = (
          <Controls
            onUp={() => move(i, -1)}
            onDown={() => move(i, 1)}
            onRemove={canRemove ? () => remove(i) : undefined}
          />
        );
        if (item.kind === 'STEP') {
          return (
            <div key={i} className="flex items-start gap-2 rounded-lg border border-slate-200 p-2">
              <div className="flex-1">
                <StepRow step={item} onChange={(s) => set(i, s)} />
              </div>
              {controls}
            </div>
          );
        }
        return (
          <div key={i} className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-2">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-xs font-medium text-emerald-800">Loop</span>
              <span className="text-xs text-slate-500">×</span>
              <input
                aria-label="Repeat count"
                type="number"
                min="2"
                value={item.repeat}
                onChange={(e) =>
                  set(i, { ...item, repeat: Math.max(2, Math.round(Number(e.target.value) || 2)) })
                }
                className={`${smallInput} w-16`}
              />
              <input
                aria-label="Loop label"
                value={item.label ?? ''}
                onChange={(e) => set(i, { ...item, label: e.target.value || undefined })}
                placeholder="Label (optional)"
                className={`${smallInput} flex-1`}
              />
              {controls}
            </div>
            <div className="pl-3">
              <StructureEditor
                items={item.items}
                depth={depth + 1}
                allowEmpty={false}
                onChange={(its) => set(i, { ...item, items: its })}
              />
            </div>
          </div>
        );
      })}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onChange([...items, defaultStep()])}
          className="rounded-md border border-dashed border-slate-300 px-2 py-1 text-xs text-slate-600 hover:border-emerald-500 hover:text-emerald-700"
        >
          + Step
        </button>
        {depth < WORKOUT_MAX_DEPTH && (
          <button
            type="button"
            onClick={() => onChange([...items, defaultLoop()])}
            className="rounded-md border border-dashed border-slate-300 px-2 py-1 text-xs text-slate-600 hover:border-emerald-500 hover:text-emerald-700"
          >
            + Loop
          </button>
        )}
      </div>
    </div>
  );
}
