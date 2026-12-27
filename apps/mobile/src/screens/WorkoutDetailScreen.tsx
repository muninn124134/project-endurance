import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ScrollView, Text, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { Button, Card, Pill, styles as ui } from '../components/ui';
import { WorkoutStructure } from '../components/WorkoutStructure';
import { formatDay, fromDayKey } from '../lib/dates';
import type { AppStackParams } from '../navigation/RootNavigator';
import { colors, SPORT_COLORS, SPORT_LABELS } from '../theme';

export function WorkoutDetailScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStackParams, 'WorkoutDetail'>) {
  const { workout, athleteId } = route.params;
  const { user } = useAuth();
  const done = workout.status === 'DONE';

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Pill label={SPORT_LABELS[workout.sport]} {...SPORT_COLORS[workout.sport]} />
      <Text style={[ui.title, { marginTop: 8 }]}>{workout.title}</Text>
      <Text style={ui.subtitle}>
        {formatDay(fromDayKey(workout.date), { weekday: 'long', month: 'short', day: 'numeric' })}
        {workout.durationMinutes != null ? ` · ${workout.durationMinutes} min` : ''}
      </Text>

      {workout.structure && workout.structure.length > 0 ? (
        <WorkoutStructure items={workout.structure} />
      ) : (
        <Text style={ui.muted}>No step-by-step structure.</Text>
      )}

      {workout.coachMessage ? (
        <View style={{ marginTop: 20 }}>
          <Text style={ui.sectionLabel}>
            {athleteId ? 'Your message to the athlete' : 'Message from your coach'}
          </Text>
          <Card>
            <Text style={{ color: colors.text, fontSize: 15 }}>{workout.coachMessage}</Text>
          </Card>
        </View>
      ) : null}

      {done ? (
        <View style={{ marginTop: 20 }}>
          <Text style={ui.sectionLabel}>Completed</Text>
          <Card>
            <Text style={{ color: colors.text, fontSize: 15 }}>
              {workout.completedDate
                ? formatDay(fromDayKey(workout.completedDate), {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : ''}
              {workout.rpe != null ? ` · RPE ${workout.rpe}` : ''}
            </Text>
            {workout.athleteNote ? (
              <Text style={[ui.muted, { marginTop: 4 }]}>{workout.athleteNote}</Text>
            ) : null}
          </Card>
        </View>
      ) : !athleteId && user?.roles.includes('ATHLETE') ? (
        <View style={{ marginTop: 24 }}>
          <Button
            label="Complete workout"
            onPress={() => navigation.navigate('CompleteWorkout', { workout })}
          />
        </View>
      ) : null}

      <View style={{ marginTop: 10 }}>
        <Button
          label="Edit"
          variant="secondary"
          onPress={() => navigation.navigate('WorkoutEditor', { workout, athleteId })}
        />
      </View>
    </ScrollView>
  );
}
