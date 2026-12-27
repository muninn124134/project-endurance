import {
  RUN_DISTANCES,
  TRIATHLON_DISTANCES,
  WEEKDAYS,
  planRequestSchema,
  type PlanCycleSummary,
  type PlanDraftSummary,
  type PlanDraftWorkout,
  type PlanRace,
  type Weekday,
} from '@endurance/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DateField } from '../components/DateField';
import { firstOfMonth, MonthGrid } from '../components/MonthGrid';
import { ConfirmSheet, Sheet } from '../components/Sheet';
import { Button, Card, Choice, ErrorBanner, Field, Pill, styles as ui } from '../components/ui';
import { WorkoutStructure } from '../components/WorkoutStructure';
import { formatDay, fromDayKey, toDayKey } from '../lib/dates';
import { errorMessage } from '../lib/form';
import { plansApi } from '../services/plans';
import { colors, SPORT_COLORS, SPORT_LABELS } from '../theme';

const DAY_LABELS: Record<Weekday, string> = {
  MON: 'Mon',
  TUE: 'Tue',
  WED: 'Wed',
  THU: 'Thu',
  FRI: 'Fri',
  SAT: 'Sat',
  SUN: 'Sun',
};
const RACE_TYPES: { value: PlanRace['type']; label: string }[] = [
  { value: 'RUNNING', label: 'Running' },
  { value: 'ROAD_CYCLING', label: 'Road cycling' },
  { value: 'MTB', label: 'MTB' },
  { value: 'TRIATHLON', label: 'Triathlon' },
];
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

const shortDate = (day: string) =>
  formatDay(fromDayKey(day), { month: 'short', day: 'numeric', year: 'numeric' });
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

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

function Chips({ children }: { children: ReactNode }) {
  return <View style={styles.chips}>{children}</View>;
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <View style={styles.notice}>
      <Text style={{ color: '#78350f', fontSize: 14 }}>{children}</Text>
    </View>
  );
}

function DayPicker({ value, onChange }: { value: Weekday[]; onChange: (days: Weekday[]) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4, marginBottom: 6 }}>
      {WEEKDAYS.map((day) => {
        const on = value.includes(day);
        return (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityLabel={DAY_LABELS[day]}
            accessibilityState={{ selected: on }}
            // Kept in week order so the answers read naturally.
            onPress={() => onChange(WEEKDAYS.filter((d) => (d === day ? !on : value.includes(d))))}
            style={[styles.dayChip, on && styles.dayChipOn]}
          >
            <Text style={{ fontSize: 13, color: on ? colors.primaryText : colors.textMuted }}>
              {DAY_LABELS[day]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const limitText = (until: string) =>
  `You can generate one plan every 24 hours. Next generation available ${dateTime(until)}.`;

function PlanForm({ limitedUntil }: { limitedUntil: string | null }) {
  const queryClient = useQueryClient();
  const [raceType, setRaceType] = useState<PlanRace['type']>('RUNNING');
  const [runDistance, setRunDistance] = useState<(typeof RUN_DISTANCES)[number]>('10K');
  const [triDistance, setTriDistance] = useState<(typeof TRIATHLON_DISTANCES)[number]>('OLYMPIC');
  const [distanceKm, setDistanceKm] = useState('');
  const [goal, setGoal] = useState<'FINISH' | 'TARGET_TIME'>('FINISH');
  const [targetTime, setTargetTime] = useState('');
  const [raceDate, setRaceDate] = useState<string | null>(null);
  const [hours, setHours] = useState('5');
  const [days, setDays] = useState<Weekday[]>([]);
  const [longDay, setLongDay] = useState<Weekday>('SAT');
  const [gym, setGym] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);

  const generate = useMutation({
    mutationFn: plansApi.generate,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['plan'] }),
  });

  const longDayOptions = days.length > 0 ? days : WEEKDAYS;
  const effectiveLongDay = longDayOptions.includes(longDay) ? longDay : longDayOptions[0]!;

  const submit = () => {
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
      const issue = parsed.error.issues[0];
      const field = String(issue?.path[0] ?? '');
      setFormError(
        field === 'raceDate'
          ? 'Choose the race date.'
          : field === 'race'
            ? 'Enter the race distance in km (1 to 1000).'
            : field === 'hoursPerWeek'
              ? 'Training hours per week must be a whole number from 1 to 40.'
              : (issue?.message ?? 'Check the form.'),
      );
      return;
    }
    setFormError(null);
    generate.mutate(parsed.data);
  };

  return (
    <View>
      <Text style={ui.sectionLabel}>Race</Text>
      <Chips>
        {RACE_TYPES.map((type) => (
          <Choice
            key={type.value}
            label={type.label}
            selected={raceType === type.value}
            onPress={() => setRaceType(type.value)}
          />
        ))}
      </Chips>

      {raceType === 'RUNNING' && (
        <>
          <Text style={ui.sectionLabel}>Distance</Text>
          <Chips>
            {RUN_DISTANCES.map((d) => (
              <Choice
                key={d}
                label={DISTANCE_LABELS[d]}
                selected={runDistance === d}
                onPress={() => setRunDistance(d)}
              />
            ))}
          </Chips>
        </>
      )}
      {raceType === 'TRIATHLON' && (
        <>
          <Text style={ui.sectionLabel}>Distance</Text>
          <Chips>
            {TRIATHLON_DISTANCES.map((d) => (
              <Choice
                key={d}
                label={DISTANCE_LABELS[d]}
                selected={triDistance === d}
                onPress={() => setTriDistance(d)}
              />
            ))}
          </Chips>
        </>
      )}
      {(raceType === 'ROAD_CYCLING' || raceType === 'MTB') && (
        <Field
          label="Distance (km)"
          value={distanceKm}
          onChangeText={setDistanceKm}
          keyboardType="number-pad"
        />
      )}

      <Text style={ui.sectionLabel}>Goal</Text>
      <Chips>
        <Choice
          label="Just finish"
          selected={goal === 'FINISH'}
          onPress={() => setGoal('FINISH')}
        />
        <Choice
          label="Target time"
          selected={goal === 'TARGET_TIME'}
          onPress={() => setGoal('TARGET_TIME')}
        />
      </Chips>
      {goal === 'TARGET_TIME' && (
        <Field
          label="Target time (hours:minutes)"
          value={targetTime}
          onChangeText={setTargetTime}
          placeholder="1:45"
          keyboardType="numbers-and-punctuation"
        />
      )}

      <DateField
        label="Race date"
        value={raceDate}
        onChange={setRaceDate}
        minDate={toDayKey(new Date())}
      />
      <Field
        label="Training hours per week"
        value={hours}
        onChangeText={setHours}
        keyboardType="number-pad"
      />

      <Text style={ui.sectionLabel}>Training days (optional)</Text>
      <DayPicker value={days} onChange={setDays} />
      <Text style={[ui.muted, { marginBottom: 14 }]}>
        Leave all unselected to let the AI choose the days.
      </Text>

      <Text style={ui.sectionLabel}>Long workout day</Text>
      <Chips>
        {longDayOptions.map((day) => (
          <Choice
            key={day}
            label={DAY_LABELS[day]}
            selected={effectiveLongDay === day}
            onPress={() => setLongDay(day)}
          />
        ))}
      </Chips>

      <Text style={ui.sectionLabel}>Gym sessions per week (1 h each)</Text>
      <Chips>
        {[0, 1, 2, 3].map((n) => (
          <Choice
            key={n}
            label={n === 0 ? 'None' : String(n)}
            selected={gym === n}
            onPress={() => setGym(n)}
          />
        ))}
      </Chips>

      <Text style={[ui.muted, { marginBottom: 14 }]}>
        Your training level comes from your profile. Plans longer than 12 weeks are generated one
        12-week block at a time. Only these answers are sent to the AI — never your name or email.
      </Text>

      <ErrorBanner message={formError ?? (generate.error ? errorMessage(generate.error) : null)} />
      {limitedUntil ? <Notice>{limitText(limitedUntil)}</Notice> : null}
      <Button
        label="Generate plan"
        onPress={submit}
        loading={generate.isPending}
        disabled={Boolean(limitedUntil)}
      />
      {generate.isPending ? (
        <Text style={[ui.muted, { marginTop: 8, textAlign: 'center' }]}>
          Writing your plan… this can take a minute or two. Keep the app open.
        </Text>
      ) : null}
    </View>
  );
}

function DraftReview({ draft }: { draft: PlanDraftSummary }) {
  const queryClient = useQueryClient();
  const [month, setMonth] = useState(() => firstOfMonth(new Date()));
  const [selected, setSelected] = useState<string | null>(null);
  const [open, setOpen] = useState<PlanDraftWorkout | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['workouts'] });
    return queryClient.invalidateQueries({ queryKey: ['plan'] });
  };
  const save = useMutation({ mutationFn: plansApi.saveDraft, onSuccess: refresh });
  const discard = useMutation({ mutationFn: plansApi.discardDraft, onSuccess: refresh });

  const ofDay = (key: string) => draft.schedule.filter((w) => w.date === key);
  const selectedWorkouts = selected ? ofDay(selected) : [];

  return (
    <Card>
      <Text style={styles.cardTitle}>Your plan is ready</Text>
      <Text style={[ui.muted, { marginBottom: 12 }]}>
        {shortDate(draft.startDate)} – {shortDate(draft.endDate)}. Review it, then add it to your
        calendar.
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
        {[
          ['Weeks', draft.weeks],
          ['Workouts', draft.workouts],
          ['h / week', draft.averageHoursPerWeek],
        ].map(([label, value]) => (
          <View key={label} style={styles.stat}>
            <Text style={styles.statValue}>{value}</Text>
            <Text style={ui.muted}>{label}</Text>
          </View>
        ))}
      </View>

      <MonthGrid
        month={month}
        onMonthChange={setMonth}
        selected={selected}
        onSelect={setSelected}
        marks={(key) => ofDay(key).map((w) => SPORT_COLORS[w.sport].text)}
      />
      <View style={{ marginTop: 10, marginBottom: 14 }}>
        {selected === null ? (
          <Text style={ui.muted}>Tap a day to see its workouts.</Text>
        ) : (
          <>
            <Text style={ui.sectionLabel}>
              {formatDay(fromDayKey(selected), { weekday: 'long', month: 'short', day: 'numeric' })}
            </Text>
            {selectedWorkouts.length === 0 ? (
              <Text style={ui.muted}>No workout on this day.</Text>
            ) : null}
            {selectedWorkouts.map((workout, i) => (
              <Pressable
                key={i}
                accessibilityRole="button"
                onPress={() => setOpen(workout)}
                style={styles.dayWorkout}
              >
                <Pill label={SPORT_LABELS[workout.sport]} {...SPORT_COLORS[workout.sport]} />
                <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text, marginTop: 4 }}>
                  {workout.title}
                </Text>
                <Text style={ui.muted}>{workout.durationMinutes} min · tap for steps</Text>
              </Pressable>
            ))}
          </>
        )}
      </View>

      {draft.totalBlocks > 1 ? (
        <Notice>
          This is block {draft.blockIndex} of {draft.totalBlocks}.
          {draft.blockIndex < draft.totalBlocks
            ? ' The next block is generated later, during the last week of this one.'
            : ''}
        </Notice>
      ) : null}
      <Text style={[ui.muted, { marginBottom: 14 }]}>
        Adding only creates new workouts: nothing already in your calendar is changed or removed.
        Available until {dateTime(draft.expiresAt)}.
      </Text>
      <ErrorBanner message={save.error ? errorMessage(save.error) : null} />
      <View style={{ gap: 10 }}>
        <Button
          label="Add to calendar"
          loading={save.isPending}
          onPress={() => save.mutate(draft.id)}
        />
        <Button label="Discard" variant="secondary" onPress={() => setConfirmDiscard(true)} />
      </View>

      {open && (
        <Sheet onClose={() => setOpen(null)}>
          <Pill label={SPORT_LABELS[open.sport]} {...SPORT_COLORS[open.sport]} />
          <Text style={[styles.cardTitle, { marginTop: 8 }]}>{open.title}</Text>
          <Text style={[ui.muted, { marginBottom: 12 }]}>
            {formatDay(fromDayKey(open.date), { weekday: 'long', month: 'short', day: 'numeric' })}{' '}
            · {open.durationMinutes} min
          </Text>
          {open.structure && open.structure.length > 0 ? (
            <WorkoutStructure items={open.structure} />
          ) : (
            <Text style={ui.muted}>No step-by-step structure.</Text>
          )}
          <View style={{ marginTop: 16 }}>
            <Button label="Close" variant="secondary" onPress={() => setOpen(null)} />
          </View>
        </Sheet>
      )}
      {confirmDiscard && (
        <ConfirmSheet
          title="Discard this plan?"
          message={`The generated plan will be lost and it still counts as your generation: the next one is available in 24 hours (${dateTime(draft.expiresAt)}).`}
          confirmLabel="Discard plan"
          loading={discard.isPending}
          error={discard.error ? errorMessage(discard.error) : null}
          onConfirm={() => discard.mutate(draft.id)}
          onClose={() => setConfirmDiscard(false)}
        />
      )}
    </Card>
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
      plansApi.generateNextBlock(cycle.id, { hoursPerWeek: Number(hours), trainingDays: days }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['plan'] }),
  });
  const next = cycle.nextBlock;

  if (!next) {
    return (
      <Text style={ui.muted}>
        Your plan is complete: it reaches the race on {shortDate(cycle.raceDate)}.
      </Text>
    );
  }
  if (!next.available) {
    return (
      <Notice>
        The next block can be generated from {shortDate(next.availableFrom)}, during the last week
        of the current block.
      </Notice>
    );
  }
  const longDayMissing = days.length > 0 && !days.includes(cycle.longDay);
  const hoursValid = Number.isInteger(Number(hours)) && Number(hours) >= 1 && Number(hours) <= 40;

  return (
    <View style={styles.nextBlock}>
      <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
        Generate next block
      </Text>
      <Text style={[ui.muted, { marginBottom: 12 }]}>
        Starts {shortDate(next.startDate)}. You can adjust your weekly hours and training days; the
        rest of the plan stays the same. The AI also receives how many workouts of the previous
        block you completed and your average RPE.
      </Text>
      <Field
        label="Training hours per week"
        value={hours}
        onChangeText={setHours}
        keyboardType="number-pad"
      />
      <Text style={ui.sectionLabel}>Training days</Text>
      <DayPicker value={days} onChange={setDays} />
      <Text style={[ui.muted, { marginBottom: 12 }]}>
        Your long workout day is {DAY_LABELS[cycle.longDay]}. Leave all unselected to let the AI
        choose.
      </Text>
      <ErrorBanner
        message={
          longDayMissing
            ? `Keep ${DAY_LABELS[cycle.longDay]} selected: it is your long workout day.`
            : generate.error
              ? errorMessage(generate.error)
              : null
        }
      />
      {limitedUntil ? <Notice>{limitText(limitedUntil)}</Notice> : null}
      <Button
        label="Generate next block"
        loading={generate.isPending}
        disabled={!configured || Boolean(limitedUntil) || longDayMissing || !hoursValid}
        onPress={() => generate.mutate()}
      />
    </View>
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
      target.kind === 'cycle' ? plansApi.deleteCycle(cycle.id) : plansApi.deleteBlock(target.id),
    onSuccess: () => {
      setConfirm(null);
      void queryClient.invalidateQueries({ queryKey: ['workouts'] });
      return queryClient.invalidateQueries({ queryKey: ['plan'] });
    },
  });

  return (
    <Card>
      <Text style={styles.cardTitle}>{raceLabel(cycle.race)}</Text>
      <Text style={[ui.muted, { marginBottom: 12 }]}>
        Race on {shortDate(cycle.raceDate)} ·{' '}
        {cycle.goal.type === 'FINISH' ? 'Just finish' : `Target ${cycle.goal.targetTime}`} ·{' '}
        {cycle.hoursPerWeek} h / week
      </Text>

      {cycle.blocks.map((block) => (
        <View key={block.id} style={styles.block}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
              Block {block.index} of {cycle.totalBlocks}
            </Text>
            <Text style={ui.muted}>
              {shortDate(block.startDate)} – {shortDate(block.endDate)}
            </Text>
            <Text style={ui.muted}>
              {block.completed} of {block.workouts} workouts completed
            </Text>
          </View>
          <Text
            accessibilityRole="button"
            onPress={() => setConfirm({ kind: 'block', id: block.id })}
            style={styles.dangerLink}
          >
            Delete block
          </Text>
        </View>
      ))}

      {!hasDraft ? (
        <View style={{ marginTop: 6 }}>
          <NextBlock cycle={cycle} limitedUntil={limitedUntil} configured={configured} />
        </View>
      ) : null}

      <Text
        accessibilityRole="button"
        onPress={() => setConfirm({ kind: 'cycle' })}
        style={[styles.dangerLink, { textAlign: 'center', marginTop: 16 }]}
      >
        Delete plan
      </Text>

      {confirm && (
        <ConfirmSheet
          title={confirm.kind === 'cycle' ? 'Delete this training plan?' : 'Delete this block?'}
          message={`Every workout of this ${confirm.kind === 'cycle' ? 'plan' : 'block'} that is not completed is removed from your calendar. Completed workouts stay. This cannot be undone, and it does not give back your daily generation.`}
          confirmLabel={confirm.kind === 'cycle' ? 'Delete plan' : 'Delete block'}
          loading={remove.isPending}
          error={remove.error ? errorMessage(remove.error) : null}
          onConfirm={() => remove.mutate(confirm)}
          onClose={() => setConfirm(null)}
        />
      )}
    </Card>
  );
}

export function PlanScreen() {
  const plan = useQuery({ queryKey: ['plan'], queryFn: plansApi.state });
  const state = plan.data;

  return (
    <SafeAreaView style={ui.screen} edges={['top']}>
      <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
        <Text style={ui.title}>AI training plan</Text>
        <Text style={ui.subtitle}>
          Answer a few questions and get structured workouts up to your race day.
        </Text>
        {plan.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
        {plan.isError ? (
          <ErrorBanner message="Could not load your training plan. Try again." />
        ) : null}
        {state && !state.configured ? (
          <Notice>
            AI training plans are not configured on this server, so new plans cannot be generated.
          </Notice>
        ) : null}
        {state?.draft ? <DraftReview draft={state.draft} /> : null}
        {state?.cycle ? (
          <CycleView
            cycle={state.cycle}
            hasDraft={Boolean(state.draft)}
            limitedUntil={state.nextGenerationAt}
            configured={state.configured}
          />
        ) : null}
        {state && state.configured && !state.cycle && !state.draft ? (
          <PlanForm limitedUntil={state.nextGenerationAt} />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  notice: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  dayChip: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  dayChipOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  cardTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  stat: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statValue: { fontSize: 20, fontWeight: '700', color: colors.text },
  dayWorkout: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 10,
    marginBottom: 6,
  },
  nextBlock: { backgroundColor: colors.background, borderRadius: 10, padding: 12 },
  block: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  dangerLink: { color: colors.danger, fontWeight: '600', fontSize: 14 },
});
