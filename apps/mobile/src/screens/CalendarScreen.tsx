import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles as ui } from '../components/ui';
import { WeekCalendar } from '../components/WeekCalendar';
import type { AppStackParams, TabParams } from '../navigation/RootNavigator';

type Props = CompositeScreenProps<
  BottomTabScreenProps<TabParams, 'Calendar'>,
  NativeStackScreenProps<AppStackParams>
>;

/** The signed-in user's own calendar (the home tab). */
export function CalendarScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={ui.screen} edges={['top']}>
      <WeekCalendar
        onOpen={(workout) => navigation.navigate('WorkoutDetail', { workout })}
        onAdd={(date) => navigation.navigate('WorkoutEditor', { date })}
      />
    </SafeAreaView>
  );
}

/** A coach looking at one of their athletes' calendars. */
export function AthleteCalendarScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStackParams, 'AthleteCalendar'>) {
  const athleteId = route.params.athlete.id;
  return (
    <WeekCalendar
      athleteId={athleteId}
      onOpen={(workout) => navigation.navigate('WorkoutDetail', { workout, athleteId })}
      onAdd={(date) => navigation.navigate('WorkoutEditor', { date, athleteId })}
    />
  );
}
