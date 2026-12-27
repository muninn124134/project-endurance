import {
  PRIMARY_SPORTS,
  createWorkoutSchema,
  totalWorkoutMinutes,
  type PrimarySport,
  type WorkoutItem,
} from '@endurance/shared';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { DateField } from '../components/DateField';
import { ConfirmSheet, Sheet } from '../components/Sheet';
import { StructureEditor } from '../components/StructureEditor';
import { Button, Choice, ErrorBanner, Field, styles as ui } from '../components/ui';
import { formatDay, fromDayKey } from '../lib/dates';
import { errorMessage } from '../lib/form';
import type { AppStackParams } from '../navigation/RootNavigator';
import { templatesApi } from '../services/coaching';
import { workoutsApi } from '../services/workouts';
import { colors, SPORT_LABELS } from '../theme';

/** Creates a workout (params: date) or edits one (params: workout). */
export function WorkoutEditorScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStackParams, 'WorkoutEditor'>) {
  const initial = route.params.workout;
  // Set when a coach edits one of their athletes' calendars.
  const athleteId = route.params.athleteId;
  const { user } = useAuth();
  const isCoach = user?.roles.includes('COACH') ?? false;
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [sport, setSport] = useState<PrimarySport>(initial?.sport ?? 'RUNNING');
  const [date, setDate] = useState(initial?.date ?? route.params.date ?? null);
  const [structure, setStructure] = useState<WorkoutItem[]>(initial?.structure ?? []);
  const [duration, setDuration] = useState(
    initial && !initial.structure && initial.durationMinutes ? String(initial.durationMinutes) : '',
  );
  const [coachMessage, setCoachMessage] = useState(initial?.coachMessage ?? '');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pickingTemplate, setPickingTemplate] = useState(false);
  const [templateSaved, setTemplateSaved] = useState(false);

  const templates = useQuery({
    queryKey: ['templates'],
    queryFn: templatesApi.list,
    enabled: isCoach,
  });
  const fields = () => ({
    sport,
    title,
    ...(structure.length
      ? { structure }
      : duration
        ? { durationMinutes: Math.round(Number(duration)) }
        : {}),
    // The API honours the message only from a coach of the athlete.
    ...(athleteId && coachMessage.trim() ? { coachMessage: coachMessage.trim() } : {}),
  });
  const saveTemplate = useMutation({
    mutationFn: () => templatesApi.create({ ...fields(), title: title.trim() }),
    onSuccess: () => {
      setTemplateSaved(true);
      return queryClient.invalidateQueries({ queryKey: ['templates'] });
    },
  });

  const done = async () => {
    await queryClient.invalidateQueries({ queryKey: ['workouts'] });
    // Back to the calendar it was opened from: an edit also closes the detail screen behind it.
    navigation.pop(initial ? 2 : 1);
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
      // Completion is its own flow; editing keeps whatever status the workout has.
      status: initial?.status ?? 'PLANNED',
      ...fields(),
      ...(athleteId ? { athleteId } : {}),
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
      <ErrorBanner
        message={
          formError ??
          (save.error ? errorMessage(save.error) : null) ??
          (saveTemplate.error ? errorMessage(saveTemplate.error) : null)
        }
      />
      {isCoach && !initial && templates.data && templates.data.length > 0 ? (
        <View style={{ marginBottom: 14 }}>
          <Button
            label="Start from a template"
            variant="secondary"
            onPress={() => setPickingTemplate(true)}
          />
        </View>
      ) : null}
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

      {athleteId ? (
        <View style={{ marginTop: 14 }}>
          <Field
            label="Message to the athlete (optional)"
            value={coachMessage}
            onChangeText={setCoachMessage}
            multiline
            style={[ui.input, { minHeight: 80, paddingTop: 10, textAlignVertical: 'top' }]}
          />
        </View>
      ) : null}

      <View style={{ marginTop: 20, gap: 10 }}>
        <Button label="Save" onPress={submit} loading={save.isPending} />
        {isCoach ? (
          <Button
            label={templateSaved ? 'Saved as template' : 'Save as template'}
            variant="secondary"
            disabled={templateSaved || !title.trim()}
            loading={saveTemplate.isPending}
            onPress={() => saveTemplate.mutate()}
          />
        ) : null}
        {initial && (
          <Button label="Delete workout" variant="danger" onPress={() => setConfirmDelete(true)} />
        )}
      </View>

      {pickingTemplate && (
        <Sheet onClose={() => setPickingTemplate(false)}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 12 }}>
            Start from a template
          </Text>
          {templates.data?.map((template) => (
            <Pressable
              key={template.id}
              accessibilityRole="button"
              // Only fills in the form: nothing is saved until the coach presses Save.
              onPress={() => {
                setTitle(template.title);
                setSport(template.sport);
                setStructure(template.structure ?? []);
                setDuration(
                  template.structure
                    ? ''
                    : template.durationMinutes
                      ? String(template.durationMinutes)
                      : '',
                );
                setCoachMessage(template.coachMessage ?? '');
                setPickingTemplate(false);
              }}
              style={ui.card}
            >
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
                {template.title}
              </Text>
              <Text style={ui.muted}>
                {SPORT_LABELS[template.sport]}
                {template.durationMinutes ? ` · ${template.durationMinutes} min` : ''}
              </Text>
            </Pressable>
          ))}
        </Sheet>
      )}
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
