import { RPE_MAX, RPE_MIN, completeWorkoutSchema } from '@endurance/shared';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, ErrorBanner, Field, styles as ui } from '../components/ui';
import { addDays, formatDay, fromDayKey, toDayKey } from '../lib/dates';
import { errorMessage } from '../lib/form';
import type { AppStackParams } from '../navigation/RootNavigator';
import { workoutsApi } from '../services/workouts';
import { colors } from '../theme';

const RPE_VALUES = Array.from({ length: RPE_MAX - RPE_MIN + 1 }, (_, i) => RPE_MIN + i);

export function CompleteWorkoutScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStackParams, 'CompleteWorkout'>) {
  const { workout } = route.params;
  const queryClient = useQueryClient();
  const today = toDayKey(new Date());
  const [date, setDate] = useState(today);
  const [rpe, setRpe] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const complete = useMutation({
    mutationFn: (input: Parameters<typeof workoutsApi.complete>[1]) =>
      workoutsApi.complete(workout.id, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['workouts'] });
      navigation.pop(2); // closes the detail screen too: it would show the stale status
    },
  });

  const submit = () => {
    const parsed = completeWorkoutSchema.safeParse({
      completedDate: date,
      rpe,
      athleteNote: note.trim() || undefined,
    });
    if (!parsed.success) {
      setFormError('Choose your effort (RPE) from 0 to 10.');
      return;
    }
    setFormError(null);
    complete.mutate(parsed.data);
  };

  const moveDate = (delta: number) => {
    const next = toDayKey(addDays(fromDayKey(date), delta));
    // A workout cannot be completed in the future.
    if (next <= today) setDate(next);
  };

  return (
    <ScrollView
      style={ui.screen}
      contentContainerStyle={ui.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={ui.subtitle}>{workout.title}</Text>
      <ErrorBanner message={formError ?? (complete.error ? errorMessage(complete.error) : null)} />

      <Text style={ui.sectionLabel}>Workout date</Text>
      <View style={styles.dateRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous day"
          onPress={() => moveDate(-1)}
          style={styles.step}
        >
          <Text style={styles.stepText}>‹</Text>
        </Pressable>
        <Text style={styles.date}>
          {formatDay(fromDayKey(date), {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next day"
          accessibilityState={{ disabled: date === today }}
          onPress={() => moveDate(1)}
          style={[styles.step, date === today && { opacity: 0.4 }]}
        >
          <Text style={styles.stepText}>›</Text>
        </Pressable>
      </View>

      <Text style={ui.sectionLabel}>
        Effort (RPE {RPE_MIN}–{RPE_MAX})
      </Text>
      <View style={styles.rpeGrid}>
        {RPE_VALUES.map((value) => {
          const active = rpe === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityLabel={`RPE ${value}`}
              accessibilityState={{ selected: active }}
              onPress={() => setRpe(value)}
              style={[styles.rpe, active && styles.rpeActive]}
            >
              <Text style={[styles.rpeText, active && { color: colors.primaryText }]}>{value}</Text>
            </Pressable>
          );
        })}
      </View>

      <Field
        label="Note to your coach (optional)"
        value={note}
        onChangeText={setNote}
        multiline
        placeholder="How did it go?"
        style={[ui.input, { minHeight: 90, paddingTop: 10, textAlignVertical: 'top' }]}
      />
      <Button label="Save" onPress={submit} loading={complete.isPending} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 },
  step: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  stepText: { fontSize: 20, color: colors.textMuted },
  date: { flex: 1, textAlign: 'center', fontSize: 15, fontWeight: '600', color: colors.text },
  rpeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  rpe: {
    width: 48,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  rpeActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  rpeText: { fontSize: 16, fontWeight: '600', color: colors.text },
});
