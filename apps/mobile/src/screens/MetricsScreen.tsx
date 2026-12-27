import {
  WORKOUT_INTENSITIES,
  addZones,
  emptyZones,
  hasUncountedTime,
  zoneMinutes,
} from '@endurance/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { Card, Choice, styles as ui } from '../components/ui';
import { addDays, formatDay, mondayOf, toDayKey } from '../lib/dates';
import { coachingApi } from '../services/coaching';
import { workoutsApi } from '../services/workouts';
import { colors, INTENSITY_COLORS, INTENSITY_LABELS } from '../theme';

const CHART_HEIGHT = 150;
const PROPOSED_COLOR = '#94a3b8';

/** Weekly time per intensity zone, proposed versus done. A coach picks whose week to see. */
export function MetricsScreen() {
  const { user } = useAuth();
  const isAthlete = user?.roles.includes('ATHLETE') ?? false;
  const isCoach = user?.roles.includes('COACH') ?? false;
  const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));
  // null = the signed-in athlete; a coach-only account has to pick an athlete first.
  const [athleteId, setAthleteId] = useState<string | null>(null);

  const athletes = useQuery({
    queryKey: ['coaching', 'athletes'],
    queryFn: coachingApi.listAthletes,
    enabled: isCoach,
  });
  const from = toDayKey(weekStart);
  const to = toDayKey(addDays(weekStart, 6));
  const ready = isAthlete || athleteId !== null;
  const workouts = useQuery({
    queryKey: ['workouts', athleteId ?? 'me', from, to],
    queryFn: () => workoutsApi.list(from, to, athleteId ?? undefined),
    enabled: ready,
  });

  const { proposed, done, uncounted, max } = useMemo(() => {
    const prop = emptyZones();
    const dn = emptyZones();
    let unc = 0;
    for (const workout of workouts.data ?? []) {
      const zones = zoneMinutes(workout);
      addZones(prop, zones);
      if (workout.status === 'DONE') addZones(dn, zones);
      if (hasUncountedTime(workout)) unc += 1;
    }
    const m = Math.max(0, ...WORKOUT_INTENSITIES.flatMap((z) => [prop[z], dn[z]]));
    return { proposed: prop, done: dn, uncounted: unc, max: m };
  }, [workouts.data]);
  const barHeight = (value: number) => (max > 0 ? Math.round((value / max) * CHART_HEIGHT) : 0);

  return (
    <SafeAreaView style={ui.screen} edges={['top']}>
      <ScrollView contentContainerStyle={ui.content}>
        <View style={styles.header}>
          <View>
            <Text style={ui.title}>Metrics</Text>
            <Text style={ui.muted}>
              {formatDay(weekStart, { month: 'short', day: 'numeric' })} –{' '}
              {formatDay(addDays(weekStart, 6), {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous week"
              onPress={() => setWeekStart(addDays(weekStart, -7))}
              style={styles.nav}
            >
              <Text style={styles.navText}>‹</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next week"
              onPress={() => setWeekStart(addDays(weekStart, 7))}
              style={styles.nav}
            >
              <Text style={styles.navText}>›</Text>
            </Pressable>
          </View>
        </View>

        {isCoach && athletes.data && athletes.data.length > 0 ? (
          <View style={styles.people}>
            {isAthlete ? (
              <Choice label="Me" selected={athleteId === null} onPress={() => setAthleteId(null)} />
            ) : null}
            {athletes.data.map((athlete) => (
              <Choice
                key={athlete.id}
                label={athlete.name}
                selected={athleteId === athlete.id}
                onPress={() => setAthleteId(athlete.id)}
              />
            ))}
          </View>
        ) : null}

        {!ready ? (
          <Text style={ui.muted}>
            {athletes.data?.length === 0
              ? 'Link an athlete to see their metrics.'
              : 'Choose an athlete to see their week.'}
          </Text>
        ) : (
          <Card>
            <View style={styles.legendRow}>
              <Text style={{ fontWeight: '600', color: colors.text }}>Time per zone (minutes)</Text>
            </View>
            <View style={styles.legendRow}>
              <View style={[styles.swatch, { backgroundColor: PROPOSED_COLOR }]} />
              <Text style={ui.muted}>Proposed</Text>
              <View style={[styles.swatch, { backgroundColor: colors.primary, marginLeft: 12 }]} />
              <Text style={ui.muted}>Done</Text>
            </View>
            {workouts.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
            {workouts.isError ? (
              <Text style={{ color: colors.danger }}>Could not load the workouts.</Text>
            ) : null}
            <View style={styles.chart}>
              {WORKOUT_INTENSITIES.map((zone) => (
                <View
                  key={zone}
                  style={styles.zone}
                  accessible
                  accessibilityLabel={`${INTENSITY_LABELS[zone]}: ${proposed[zone]} minutes proposed, ${done[zone]} done`}
                >
                  <View style={styles.bars}>
                    <View style={styles.barColumn}>
                      <Text style={styles.value}>{proposed[zone]}</Text>
                      <View
                        style={[
                          styles.bar,
                          { height: barHeight(proposed[zone]), backgroundColor: PROPOSED_COLOR },
                        ]}
                      />
                    </View>
                    <View style={styles.barColumn}>
                      <Text style={styles.value}>{done[zone]}</Text>
                      <View
                        style={[
                          styles.bar,
                          { height: barHeight(done[zone]), backgroundColor: colors.primary },
                        ]}
                      />
                    </View>
                  </View>
                  <View style={[styles.zoneLabel, { backgroundColor: INTENSITY_COLORS[zone].bg }]}>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '500',
                        color: INTENSITY_COLORS[zone].text,
                      }}
                    >
                      {INTENSITY_LABELS[zone]}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
            {uncounted > 0 ? (
              <Text style={[ui.muted, { marginTop: 10 }]}>
                {uncounted} workout{uncounted > 1 ? 's' : ''} not counted here (distance-based or
                without steps).
              </Text>
            ) : null}
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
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
  people: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 8 },
  zone: { flex: 1, alignItems: 'center' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: CHART_HEIGHT + 20 },
  barColumn: { alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: 22, minHeight: 2, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  value: { fontSize: 12, color: colors.textMuted, marginBottom: 2 },
  zoneLabel: { marginTop: 8, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
});
