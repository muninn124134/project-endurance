import {
  PRIMARY_SPORTS,
  totalWorkoutMinutes,
  workoutTemplateSchema,
  type PrimarySport,
  type WorkoutItem,
} from '@endurance/shared';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { ConfirmSheet } from '../components/Sheet';
import { StructureEditor } from '../components/StructureEditor';
import { Button, Choice, ErrorBanner, Field, Pill, styles as ui } from '../components/ui';
import { errorMessage } from '../lib/form';
import type { AppStackParams } from '../navigation/RootNavigator';
import { templatesApi } from '../services/coaching';
import { colors, SPORT_COLORS, SPORT_LABELS } from '../theme';

/** A coach's reusable workouts. */
export function TemplatesScreen({
  navigation,
}: NativeStackScreenProps<AppStackParams, 'Templates'>) {
  const templates = useQuery({ queryKey: ['templates'], queryFn: templatesApi.list });
  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Text style={ui.subtitle}>Reusable workouts you can drop onto any athlete's calendar.</Text>
      {templates.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {templates.isError ? (
        <Text style={{ color: colors.danger }}>Could not load your templates.</Text>
      ) : null}
      {templates.data?.length === 0 ? (
        <Text style={[ui.muted, { marginBottom: 12 }]}>
          No templates yet. Create one, or use "Save as template" while building a workout.
        </Text>
      ) : null}
      {templates.data?.map((template) => (
        <Pressable
          key={template.id}
          accessibilityRole="button"
          onPress={() => navigation.navigate('TemplateEditor', { template })}
          style={ui.card}
        >
          <Pill label={SPORT_LABELS[template.sport]} {...SPORT_COLORS[template.sport]} />
          <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text, marginTop: 6 }}>
            {template.title}
          </Text>
          <Text style={ui.muted}>
            {[
              template.durationMinutes != null ? `${template.durationMinutes} min` : null,
              template.structure?.length ? `${template.structure.length} blocks` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </Pressable>
      ))}
      <Button label="+ New template" onPress={() => navigation.navigate('TemplateEditor', {})} />
    </ScrollView>
  );
}

export function TemplateEditorScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStackParams, 'TemplateEditor'>) {
  const initial = route.params.template;
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [sport, setSport] = useState<PrimarySport>(initial?.sport ?? 'RUNNING');
  const [structure, setStructure] = useState<WorkoutItem[]>(initial?.structure ?? []);
  const [duration, setDuration] = useState(
    initial && !initial.structure && initial.durationMinutes ? String(initial.durationMinutes) : '',
  );
  const [message, setMessage] = useState(initial?.coachMessage ?? '');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const done = async () => {
    await queryClient.invalidateQueries({ queryKey: ['templates'] });
    navigation.goBack();
  };
  const save = useMutation({
    mutationFn: (input: Parameters<typeof templatesApi.create>[0]) =>
      initial ? templatesApi.update(initial.id, input) : templatesApi.create(input),
    onSuccess: done,
  });
  const remove = useMutation({
    mutationFn: () => templatesApi.remove(initial!.id),
    onSuccess: done,
  });

  const submit = () => {
    const parsed = workoutTemplateSchema.safeParse({
      title,
      sport,
      ...(structure.length
        ? { structure }
        : duration
          ? { durationMinutes: Math.round(Number(duration)) }
          : {}),
      ...(message.trim() ? { coachMessage: message.trim() } : {}),
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Check the form.');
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
      <Field label="Title" value={title} onChangeText={setTitle} placeholder="Easy ride" />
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
      <Text style={ui.sectionLabel}>
        Steps{structure.length > 0 && total > 0 ? ` · ${total} min in total` : ''}
      </Text>
      <StructureEditor items={structure} onChange={setStructure} />
      <View style={{ marginTop: 14 }}>
        {structure.length === 0 && (
          <Field
            label="Duration in minutes (optional)"
            value={duration}
            onChangeText={setDuration}
            keyboardType="number-pad"
            placeholder="60"
          />
        )}
        <Field
          label="Message to the athlete (optional)"
          value={message}
          onChangeText={setMessage}
          multiline
          style={[ui.input, { minHeight: 80, paddingTop: 10, textAlignVertical: 'top' }]}
        />
      </View>
      <View style={{ gap: 10 }}>
        <Button label="Save" onPress={submit} loading={save.isPending} />
        {initial && (
          <Button label="Delete template" variant="danger" onPress={() => setConfirmDelete(true)} />
        )}
      </View>
      {confirmDelete && (
        <ConfirmSheet
          title="Delete this template?"
          message="Workouts already created from it are not affected. This cannot be undone."
          confirmLabel="Delete template"
          loading={remove.isPending}
          error={remove.error ? errorMessage(remove.error) : null}
          onConfirm={() => remove.mutate()}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </ScrollView>
  );
}
