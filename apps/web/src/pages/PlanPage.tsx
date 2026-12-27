import {
  PLAN_BLOCK_WEEKS,
  RUN_DISTANCES,
  TRIATHLON_DISTANCES,
  WEEKDAYS,
  planRequestSchema,
  type PlanCycleSummary,
  type PlanDraftSummary,
  type PlanRace,
  type Weekday,
} from '@endurance/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { PlanMonthCalendar } from '../components/PlanMonthCalendar';
import { TextField } from '../components/TextField';
import { ApiError } from '../services/api-client';
import { plansService } from '../services/plans.service';

const DAY_LABELS: Record<Weekday, string> = {
  MON: 'Mon',
  TUE: 'Tue',
  WED: 'Wed',
  THU: 'Thu',
  FRI: 'Fri',
  SAT: 'Sat',
  SUN: 'Sun',
};
const RACE_TYPES = [
  { value: 'RUNNING', label: 'Running' },
  { value: 'ROAD_CYCLING', label: 'Road cycling' },
  { value: 'MTB', label: 'MTB' },
  { value: 'TRIATHLON', label: 'Triathlon' },
] as const;
const DISTANCE_LABELS = {
  '5K': '5 km',
  '10K': '10 km',
  HALF_MARATHON: 'Half marathon',
  MARATHON: 'Marathon',
  SPRINT: 'Sprint',
  OLYMPIC: 'Olympic',
  HALF: 'Half (70.3)',
  FULL: 'Full',
} as const;

const selectClass =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-xs outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20';
const cardClass = 'rounded-2xl border border-slate-200 bg-white p-6';
const dangerLink = 'text-sm font-medium text-red-600 hover:text-red-700';

const formatDate = (day: string) =>
  new Date(`${day}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
const errorText = (error: unknown) =>
  error instanceof ApiError ? error.message : error ? 'Something went wrong. Try again.' : null;

function raceLabel(race: PlanRace): string {
  switch (race.type) {
    case 'RUNNING':
      return `Running · ${DISTANCE_LABELS[race.distance]}`;
    case 'ROAD_CYCLING':
      return `Road cycling · ${race.distanceKm} km`;
    case 'MTB':
      return `MTB · ${race.distanceKm} km`;
    case 'TRIATHLON':
      return `Triathlon · ${DISTANCE_LABELS[race.distance]}`;
  }
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}

function DayPicker({ value, onChange }: { value: Weekday[]; onChange: (days: Weekday[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {WEEKDAYS.map((day) => {
        const on = value.includes(day);
        return (
          <button
            key={day}
            type="button"
            aria-pressed={on}
            onClick={() =>
              // Kept in week order so the answers read naturally.
              onChange(WEEKDAYS.filter((d) => (d === day ? !on : value.includes(d))))
            }
            className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
              on
                ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {DAY_LABELS[day]}
          </button>
        );
      })}
    </div>
  );
}

/** While the AI writes a whole block in one request. */
const generatingHint = (
  <p className="text-sm text-slate-500">
    Writing your plan… this can take a minute or two. Keep this page open.
  </p>
);

function PlanForm({ limitedUntil }: { limitedUntil: string | null }) {
  const queryClient = useQueryClient();
  const [raceType, setRaceType] = useState<PlanRace['type']>('RUNNING');
  const [runDistance, setRunDistance] = useState<(typeof RUN_DISTANCES)[number]>('10K');
  const [triDistance, setTriDistance] = useState<(typeof TRIATHLON_DISTANCES)[number]>('OLYMPIC');
  const [distanceKm, setDistanceKm] = useState('');
  const [goal, setGoal] = useState<'FINISH' | 'TARGET_TIME'>('FINISH');
  const [targetTime, setTargetTime] = useState('');
  const [raceDate, setRaceDate] = useState('');
  const [hours, setHours] = useState('5');
  const [days, setDays] = useState<Weekday[]>([]);
  const [longDay, setLongDay] = useState<Weekday>('SAT');
  const [gym, setGym] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);

  const generate = useMutation({
    mutationFn: plansService.generate,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['plan'] }),
  });

  const longDayOptions = days.length > 0 ? days : WEEKDAYS;
  const effectiveLongDay = longDayOptions.includes(longDay) ? longDay : longDayOptions[0]!;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const race =
      raceType === 'RUNNING'
        ? { type: raceType, distance: runDistance }
        : raceType === 'TRIATHLON'
          ? { type: raceType, distance: triDistance }
          : { type: raceType, distanceKm: Number(distanceKm) };
    const parsed = planRequestSchema.safeParse({
      race,
      goal: goal === 'FINISH' ? { type: goal } : { type: goal, targetTime },
      raceDate,
      hoursPerWeek: Number(hours),
      trainingDays: days,
      longDay: effectiveLongDay,
      gymSessionsPerWeek: gym,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Check the form');
      return;
    }
    setFormError(null);
    generate.mutate(parsed.data);
  };

  const error = formError ?? errorText(generate.error);

  return (
    <form onSubmit={submit} className={`${cardClass} space-y-5`}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Race">
          <select
            className={selectClass}
            value={raceType}
            onChange={(e) => setRaceType(e.target.value as PlanRace['type'])}
          >
            {RACE_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </Field>
        {raceType === 'RUNNING' && (
          <Field label="Distance">
            <select
              className={selectClass}
              value={runDistance}
              onChange={(e) => setRunDistance(e.target.value as typeof runDistance)}
            >
              {RUN_DISTANCES.map((d) => (
                <option key={d} value={d}>
                  {DISTANCE_LABELS[d]}
                </option>
              ))}
            </select>
          </Field>
        )}
        {raceType === 'TRIATHLON' && (
          <Field label="Distance">
            <select
              className={selectClass}
              value={triDistance}
              onChange={(e) => setTriDistance(e.target.value as typeof triDistance)}
            >
              {TRIATHLON_DISTANCES.map((d) => (
                <option key={d} value={d}>
                  {DISTANCE_LABELS[d]}
                </option>
              ))}
            </select>
          </Field>
        )}
        {(raceType === 'ROAD_CYCLING' || raceType === 'MTB') && (
          <TextField
            label="Distance (km)"
            type="number"
            min="1"
            max="1000"
            step="1"
            required
            value={distanceKm}
            onChange={(e) => setDistanceKm(e.target.value)}
          />
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Goal">
          <select
            className={selectClass}
            value={goal}
            onChange={(e) => setGoal(e.target.value as typeof goal)}
          >
            <option value="FINISH">Just finish</option>
            <option value="TARGET_TIME">Finish in a target time</option>
          </select>
        </Field>
        {goal === 'TARGET_TIME' && (
          <TextField
            label="Target time"
            placeholder="1:45"
            hint="Hours and minutes, for example 1:45"
            inputMode="numeric"
            pattern="\d{1,2}:[0-5]\d"
            required
            value={targetTime}
            onChange={(e) => setTargetTime(e.target.value)}
          />
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Race date"
          type="date"
          required
          value={raceDate}
          onChange={(e) => setRaceDate(e.target.value)}
        />
        <TextField
          label="Training hours per week"
          type="number"
          min="1"
          max="40"
          step="1"
          required
          value={hours}
          onChange={(e) => setHours(e.target.value)}
        />
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-700">
          Training days <span className="font-normal text-slate-500">(optional)</span>
        </span>
        <DayPicker value={days} onChange={setDays} />
        <p className="mt-1.5 text-xs text-slate-500">
          Leave all unselected to let the AI choose the days.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Long workout day">
          <select
            className={selectClass}
            value={effectiveLongDay}
            onChange={(e) => setLongDay(e.target.value as Weekday)}
          >
            {longDayOptions.map((day) => (
              <option key={day} value={day}>
                {DAY_LABELS[day]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Gym sessions per week (1 h each)">
          <select
            className={selectClass}
            value={gym}
            onChange={(e) => setGym(Number(e.target.value))}
          >
            <option value={0}>None</option>
            <option value={1}>1</option>
            <option value={2}>2</option>
            <option value={3}>3</option>
          </select>
        </Field>
      </div>

      <p className="text-xs text-slate-500">
        Your training level comes from your profile (
        <Link to="/settings" className="underline">
          Settings
        </Link>
        ). Plans longer than {PLAN_BLOCK_WEEKS} weeks are generated one {PLAN_BLOCK_WEEKS}-week
        block at a time. Only these answers are sent to the AI — never your name or email.
      </p>

      {error && <Alert>{error}</Alert>}
      {limitedUntil && (
        <Alert tone="info">
          You can generate one plan every 24 hours. Next generation available{' '}
          {formatDateTime(limitedUntil)}.
        </Alert>
      )}
      <div className="flex items-center gap-4">
        <Button type="submit" loading={generate.isPending} disabled={Boolean(limitedUntil)}>
          Generate plan
        </Button>
        {generate.isPending && generatingHint}
      </div>
    </form>
  );
}

function DraftReview({ draft }: { draft: PlanDraftSummary }) {
  const queryClient = useQueryClient();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['workouts'] });
    return queryClient.invalidateQueries({ queryKey: ['plan'] });
  };
  const save = useMutation({ mutationFn: plansService.saveDraft, onSuccess: refresh });
  const discard = useMutation({ mutationFn: plansService.discardDraft, onSuccess: refresh });
  const error = errorText(save.error ?? discard.error);

  return (
    <div className={`${cardClass} space-y-5`}>
      <div>
        <h2 className="text-lg font-semibold">Your plan is ready</h2>
        <p className="mt-1 text-sm text-slate-600">
          {formatDate(draft.startDate)} – {formatDate(draft.endDate)}. Review the summary, then add
          it to your calendar.
        </p>
      </div>
      <dl className="grid grid-cols-3 gap-3 text-center">
        {[
          ['Weeks', draft.weeks],
          ['Workouts', draft.workouts],
          ['Avg hours / week', draft.averageHoursPerWeek],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-slate-50 px-3 py-4">
            <dd className="text-2xl font-semibold text-slate-900">{value}</dd>
            <dt className="mt-1 text-xs text-slate-500">{label}</dt>
          </div>
        ))}
      </dl>
      <PlanMonthCalendar workouts={draft.schedule} />
      {draft.totalBlocks > 1 && (
        <Alert tone="info">
          This is block {draft.blockIndex} of {draft.totalBlocks}.
          {draft.blockIndex < draft.totalBlocks &&
            ' The next block is generated later, during the last week of this one.'}
        </Alert>
      )}
      <p className="text-xs text-slate-500">
        Adding only creates new workouts: nothing already in your calendar is changed or removed.
        This summary is available until {formatDateTime(draft.expiresAt)}.
      </p>
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-3">
        <Button loading={save.isPending} onClick={() => save.mutate(draft.id)}>
          Add to calendar
        </Button>
        <Button variant="secondary" onClick={() => setConfirmDiscard(true)}>
          Discard
        </Button>
      </div>

      {confirmDiscard && (
        <ConfirmModal
          title="Discard this plan?"
          confirmLabel="Discard plan"
          loading={discard.isPending}
          onConfirm={() => discard.mutate(draft.id)}
          onClose={() => setConfirmDiscard(false)}
        >
          The generated plan will be lost and it still counts as your generation: the next one is
          available in 24 hours ({formatDateTime(draft.expiresAt)}).
        </ConfirmModal>
      )}
    </div>
  );
}

function ConfirmModal({
  title,
  confirmLabel,
  loading,
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  confirmLabel: string;
  loading: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal onClose={onClose}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{children}</p>
      <div className="mt-5 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          loading={loading}
          onClick={onConfirm}
          className="bg-red-600 hover:bg-red-700 focus-visible:outline-red-600"
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

function NextBlock({
  cycle,
  limitedUntil,
  configured,
}: {
  cycle: PlanCycleSummary;
  limitedUntil: string | null;
  configured: boolean;
}) {
  const queryClient = useQueryClient();
  const [hours, setHours] = useState(String(cycle.hoursPerWeek));
  const [days, setDays] = useState<Weekday[]>(cycle.trainingDays);
  const generate = useMutation({
    mutationFn: () =>
      plansService.generateNextBlock(cycle.id, {
        hoursPerWeek: Number(hours),
        trainingDays: days,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['plan'] }),
  });
  const next = cycle.nextBlock;

  if (!next) {
    return (
      <p className="text-sm text-slate-600">
        Your plan is complete: it reaches the race on {formatDate(cycle.raceDate)}.
      </p>
    );
  }
  if (!next.available) {
    return (
      <Alert tone="info">
        The next block can be generated from {formatDate(next.availableFrom)}, during the last week
        of the current block.
      </Alert>
    );
  }
  const longDayMissing = days.length > 0 && !days.includes(cycle.longDay);
  const hoursValid = Number.isInteger(Number(hours)) && Number(hours) >= 1 && Number(hours) <= 40;

  return (
    <form
      className="space-y-4 rounded-xl bg-slate-50 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        generate.mutate();
      }}
    >
      <div>
        <h3 className="text-sm font-semibold">Generate next block</h3>
        <p className="mt-1 text-xs text-slate-500">
          Starts {formatDate(next.startDate)}. You can adjust your weekly hours and training days;
          the rest of the plan stays the same. The AI also receives how many workouts of the
          previous block you completed and your average RPE.
        </p>
      </div>
      <div className="max-w-48">
        <TextField
          label="Training hours per week"
          type="number"
          min="1"
          max="40"
          step="1"
          required
          value={hours}
          onChange={(e) => setHours(e.target.value)}
        />
      </div>
      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-700">Training days</span>
        <DayPicker value={days} onChange={setDays} />
        <p className="mt-1.5 text-xs text-slate-500">
          Your long workout day is {DAY_LABELS[cycle.longDay]}. Leave all unselected to let the AI
          choose.
        </p>
      </div>
      {longDayMissing && (
        <Alert>Keep {DAY_LABELS[cycle.longDay]} selected: it is your long workout day.</Alert>
      )}
      {generate.error && <Alert>{errorText(generate.error)}</Alert>}
      {limitedUntil && (
        <Alert tone="info">
          You can generate one plan every 24 hours. Next generation available{' '}
          {formatDateTime(limitedUntil)}.
        </Alert>
      )}
      <div className="flex items-center gap-4">
        <Button
          type="submit"
          loading={generate.isPending}
          disabled={!configured || Boolean(limitedUntil) || longDayMissing || !hoursValid}
        >
          Generate next block
        </Button>
        {generate.isPending && generatingHint}
      </div>
    </form>
  );
}

function CycleView({
  cycle,
  hasDraft,
  limitedUntil,
  configured,
}: {
  cycle: PlanCycleSummary;
  hasDraft: boolean;
  limitedUntil: string | null;
  configured: boolean;
}) {
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState<{ kind: 'cycle' } | { kind: 'block'; id: string } | null>(
    null,
  );
  const remove = useMutation({
    mutationFn: (target: NonNullable<typeof confirm>) =>
      target.kind === 'cycle'
        ? plansService.deleteCycle(cycle.id)
        : plansService.deleteBlock(target.id),
    onSuccess: () => {
      setConfirm(null);
      void queryClient.invalidateQueries({ queryKey: ['workouts'] });
      return queryClient.invalidateQueries({ queryKey: ['plan'] });
    },
  });

  return (
    <div className={`${cardClass} space-y-5`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">{raceLabel(cycle.race)}</h2>
          <p className="mt-1 text-sm text-slate-600">
            Race on {formatDate(cycle.raceDate)} ·{' '}
            {cycle.goal.type === 'FINISH' ? 'Just finish' : `Target ${cycle.goal.targetTime}`} ·{' '}
            {cycle.hoursPerWeek} h / week
          </p>
        </div>
        <button type="button" className={dangerLink} onClick={() => setConfirm({ kind: 'cycle' })}>
          Delete plan
        </button>
      </div>

      <ul className="space-y-2">
        {cycle.blocks.map((block) => (
          <li
            key={block.id}
            className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3"
          >
            <div>
              <div className="text-sm font-medium">
                Block {block.index} of {cycle.totalBlocks}
              </div>
              <div className="text-xs text-slate-500">
                {formatDate(block.startDate)} – {formatDate(block.endDate)} · {block.completed} of{' '}
                {block.workouts} workouts completed
              </div>
            </div>
            <button
              type="button"
              className={dangerLink}
              onClick={() => setConfirm({ kind: 'block', id: block.id })}
            >
              Delete block
            </button>
          </li>
        ))}
      </ul>

      {!hasDraft && <NextBlock cycle={cycle} limitedUntil={limitedUntil} configured={configured} />}

      {confirm && (
        <ConfirmModal
          title={confirm.kind === 'cycle' ? 'Delete this training plan?' : 'Delete this block?'}
          confirmLabel={confirm.kind === 'cycle' ? 'Delete plan' : 'Delete block'}
          loading={remove.isPending}
          onConfirm={() => remove.mutate(confirm)}
          onClose={() => setConfirm(null)}
        >
          {confirm.kind === 'cycle'
            ? 'Every workout of this plan that is not completed is removed from your calendar.'
            : 'Every workout of this block that is not completed is removed from your calendar.'}{' '}
          Completed workouts stay. This cannot be undone, and it does not give back your daily
          generation.
          {remove.error && (
            <span className="mt-2 block text-red-600">{errorText(remove.error)}</span>
          )}
        </ConfirmModal>
      )}
    </div>
  );
}

export function PlanPage() {
  const plan = useQuery({ queryKey: ['plan'], queryFn: plansService.state });
  const state = plan.data;

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">AI training plan</h1>
        <p className="mt-1 text-sm text-slate-600">
          Answer a few questions and get structured workouts up to your race day.
        </p>
      </div>

      {plan.isError && <Alert>Could not load your training plan. Try again.</Alert>}
      {state && !state.configured && (
        <Alert tone="info">
          AI training plans are not configured on this server, so new plans cannot be generated.
        </Alert>
      )}
      {state?.draft && <DraftReview draft={state.draft} />}
      {state?.cycle && (
        <CycleView
          cycle={state.cycle}
          hasDraft={Boolean(state.draft)}
          limitedUntil={state.nextGenerationAt}
          configured={state.configured}
        />
      )}
      {state && state.configured && !state.cycle && !state.draft && (
        <PlanForm limitedUntil={state.nextGenerationAt} />
      )}
    </section>
  );
}
