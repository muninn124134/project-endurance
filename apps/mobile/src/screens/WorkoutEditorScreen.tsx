import {
  PRIMARY_SPORTS,
  createWorkoutSchema,
  totalWorkoutMinutes,
  type PrimarySport,
  type WorkoutItem,
} from '@endurance/shared';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { DateField } from '../components/DateField';
import { ConfirmSheet } from '../components/Sheet';
import { StructureEditor } from '../components/StructureEditor';
import { Button, Choice, ErrorBanner, Field, styles as ui } from '../components/ui';
import { formatDay, fromDayKey } from '../lib/dates';
import { errorMessage } from '../lib/form';
import type { AppStackParams } from '../navigation/RootNavigator';
import { workoutsApi } from '../services/workouts';
import { SPORT_LABELS } from '../theme';

/** Creates a workout (params: date) or edits one (params: workout). */
export function WorkoutEditorScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStackParams, 'WorkoutEditor'>) {
  const initial = route.params.workout;
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [sport, setSport] = useState<PrimarySport>(initial?.sport ?? 'RUNNING');
  const [date, setDate] = useState(initial?.date ?? route.params.date ?? null);
  const [structure, setStructure] = useState<WorkoutItem[]>(initial?.structure ?? []);
  const [duration, setDuration] = useState(
    initial && !initial.structure && initial.durationMinutes ? String(initial.durationMinutes) : '',
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const done = async () => {
    await queryClient.invalidateQueries({ queryKey: ['workouts'] });
    navigation.popToTop();
  };
  const save = useMutation({
    mutationFn: (input: Parameters<typeof workoutsApi.create>[0]) =>
      initial ? workoutsApi.update(initial.id, input) : workoutsApi.create(input),
    onSuccess: done,
  });
  const remove = useMutation({
    mutationFn: () => workoutsApi.remove(initial!.id),
    onSuccess: done,
  });

  const submit = () => {
    const parsed = createWorkoutSchema.safeParse({
      date,
      sport,
      title,
      // Completion is its own flow; editing keeps whatever status the workout has.
      status: initial?.status ?? 'PLANNED',
      ...(structure.length
        ? { structure }
        : duration
          ? { durationMinutes: Math.round(Number(duration)) }
          : {}),
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setFormError(
        issue?.path[0] === 'date' ? 'Choose a date.' : (issue?.message ?? 'Check the form.'),
      );
      return;
    }
    setFormError(null);
    save.mutate(parsed.data);
  };

  const total = totalWorkoutMinutes(structure);

  return (
    <ScrollView
      style={ui.screen}
      contentContainerStyle={ui.content}
      keyboardShouldPersistTaps="handled"
    >
      <ErrorBanner message={formError ?? (save.error ? errorMessage(save.error) : null)} />
      <Field label="Title" value={title} onChangeText={setTitle} placeholder="Tempo run" />

      <Text style={ui.sectionLabel}>Sport</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {PRIMARY_SPORTS.map((option) => (
          <Choice
            key={option}
            label={SPORT_LABELS[option]}
            selected={sport === option}
            onPress={() => setSport(option)}
          />
        ))}
      </View>

      {initial ? (
        <Text style={[ui.muted, { marginBottom: 14 }]}>
          {formatDay(fromDayKey(initial.date), {
            weekday: 'long',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
        </Text>
      ) : (
        <DateField label="Date" value={date} onChange={setDate} />
      )}

      <Text style={ui.sectionLabel}>
        Steps{structure.length > 0 && total > 0 ? ` · ${total} min in total` : ''}
      </Text>
      <StructureEditor items={structure} onChange={setStructure} />

      {structure.length === 0 && (
        <View style={{ marginTop: 14 }}>
          <Field
            label="Duration in minutes (optional)"
            value={duration}
            onChangeText={setDuration}
            keyboardType="number-pad"
            placeholder="60"
          />
        </View>
      )}

      <View style={{ marginTop: 20, gap: 10 }}>
        <Button label="Save" onPress={submit} loading={save.isPending} />
        {initial && (
          <Button label="Delete workout" variant="danger" onPress={() => setConfirmDelete(true)} />
        )}
      </View>

      {confirmDelete && (
        <ConfirmSheet
          title="Delete this workout?"
          message="It is removed from the calendar. This cannot be undone."
          confirmLabel="Delete workout"
          loading={remove.isPending}
          error={remove.error ? errorMessage(remove.error) : null}
          onConfirm={() => remove.mutate()}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </ScrollView>
  );
}
