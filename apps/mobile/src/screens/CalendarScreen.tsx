import type { Workout } from '@endurance/shared';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pill, styles as ui } from '../components/ui';
import { addDays, formatDay, fromDayKey, mondayOf, toDayKey } from '../lib/dates';
import type { AppStackParams, TabParams } from '../navigation/RootNavigator';
import { workoutsApi } from '../services/workouts';
import { colors, SPORT_COLORS, SPORT_LABELS } from '../theme';

type Props = CompositeScreenProps<
  BottomTabScreenProps<TabParams, 'Calendar'>,
  NativeStackScreenProps<AppStackParams>
>;

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function WorkoutCard({ workout, onPress }: { workout: Workout; onPress: () => void }) {
  const done = workout.status === 'DONE';
  // A planned workout whose day has passed is overdue, as on the web calendar.
  const overdue = !done && workout.date < toDayKey(new Date());
  const blocks = workout.structure?.length ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[ui.card, overdue && { backgroundColor: colors.dangerSoft, borderColor: '#fecaca' }]}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Pill label={SPORT_LABELS[workout.sport]} {...SPORT_COLORS[workout.sport]} />
        {done ? <Text style={{ color: colors.primaryText, fontWeight: '600' }}>Done</Text> : null}
        {overdue ? <Text style={{ color: colors.danger, fontWeight: '600' }}>Overdue</Text> : null}
      </View>
      <Text style={styles.workoutTitle}>{workout.title}</Text>
      <Text style={ui.muted}>
        {[
          workout.durationMinutes != null ? `${workout.durationMinutes} min` : null,
          blocks ? `${blocks} blocks` : null,
          workout.coachMessage ? 'message from coach' : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>
    </Pressable>
  );
}

export function CalendarScreen({ navigation }: Props) {
  const today = toDayKey(new Date());
  const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));
  const [selected, setSelected] = useState(today);

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const from = toDayKey(days[0]!);
  const to = toDayKey(days[6]!);
  const week = useQuery({
    queryKey: ['workouts', from, to],
    queryFn: () => workoutsApi.list(from, to),
  });
  const todayQuery = useQuery({
    queryKey: ['workouts', today, today],
    queryFn: () => workoutsApi.list(today, today),
  });

  const moveWeek = (delta: number) => {
    const next = addDays(weekStart, delta * 7);
    setWeekStart(next);
    // Keep the same weekday selected when changing week.
    setSelected(toDayKey(addDays(fromDayKey(selected), delta * 7)));
  };
  const open = (workout: Workout) => navigation.navigate('WorkoutDetail', { workout });
  const ofDay = (key: string) => week.data?.filter((w) => w.date === key) ?? [];
  const selectedWorkouts = ofDay(selected);

  return (
    <SafeAreaView style={ui.screen} edges={['top']}>
      <ScrollView contentContainerStyle={ui.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.heading}>Training week</Text>
            <Text style={ui.muted}>
              {formatDay(days[0]!, { month: 'short', day: 'numeric' })} –{' '}
              {formatDay(days[6]!, { month: 'short', day: 'numeric', year: 'numeric' })}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous week"
              onPress={() => moveWeek(-1)}
              style={styles.nav}
            >
              <Text style={styles.navText}>‹</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next week"
              onPress={() => moveWeek(1)}
              style={styles.nav}
            >
              <Text style={styles.navText}>›</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.strip}>
          {days.map((day, i) => {
            const key = toDayKey(day);
            const active = key === selected;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={formatDay(day, {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                })}
                accessibilityState={{ selected: active }}
                onPress={() => setSelected(key)}
                style={[styles.day, active && styles.dayActive]}
              >
                <Text style={[styles.dayLetter, active && { color: colors.primaryText }]}>
                  {WEEKDAY_LETTERS[i]}
                </Text>
                <Text style={[styles.dayNumber, active && { color: colors.primaryText }]}>
                  {day.getDate()}
                </Text>
                <View
                  style={[styles.dot, ofDay(key).length > 0 && { backgroundColor: colors.primary }]}
                />
              </Pressable>
            );
          })}
        </View>

        <Text style={ui.sectionLabel}>
          {formatDay(fromDayKey(selected), { weekday: 'long', month: 'short', day: 'numeric' })}
          {selected === today ? ' · Today' : ''}
        </Text>
        {week.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
        {week.isError ? (
          <Text style={{ color: colors.danger }}>Could not load your workouts.</Text>
        ) : null}
        {week.data && selectedWorkouts.length === 0 ? (
          <View style={styles.empty}>
            <Text style={ui.muted}>No workout planned for this day.</Text>
          </View>
        ) : null}
        {selectedWorkouts.map((workout) => (
          <WorkoutCard key={workout.id} workout={workout} onPress={() => open(workout)} />
        ))}

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('WorkoutEditor', { date: selected })}
          style={[styles.empty, { padding: 12, marginTop: 4 }]}
        >
          <Text style={{ color: colors.primaryText, fontWeight: '600' }}>+ Add workout</Text>
        </Pressable>

        {selected !== today && todayQuery.data && todayQuery.data.length > 0 ? (
          <>
            <Text style={[ui.sectionLabel, { marginTop: 16 }]}>Today</Text>
            {todayQuery.data.map((workout) => (
              <WorkoutCard key={workout.id} workout={workout} onPress={() => open(workout)} />
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heading: { fontSize: 20, fontWeight: '700', color: colors.text },
  nav: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  navText: { fontSize: 20, color: colors.textMuted },
  strip: { flexDirection: 'row', gap: 4, marginVertical: 16 },
  day: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10 },
  dayActive: { backgroundColor: colors.primarySoft },
  dayLetter: { fontSize: 12, color: colors.textMuted },
  dayNumber: { fontSize: 16, fontWeight: '600', color: colors.text },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 4 },
  workoutTitle: { fontSize: 16, fontWeight: '600', color: colors.text, marginTop: 6 },
  empty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
  },
});
