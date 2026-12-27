import {
  COACH_ATHLETE_COUNTS,
  PRIMARY_SPORTS,
  TRAINING_EXPERIENCES,
  onboardingSchema,
  type CoachAthleteCount,
  type PrimarySport,
  type TrainingExperience,
} from '@endurance/shared';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { Button, Choice, ErrorBanner, Field, styles } from '../components/ui';
import { errorMessage } from '../lib/form';
import { SPORT_LABELS } from '../theme';

const EXPERIENCE_LABELS: Record<TrainingExperience, string> = {
  BEGINNER: 'Beginner / never trained',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
};
const COUNT_LABELS: Record<CoachAthleteCount, string> = {
  NONE: 'No athletes yet',
  FEW: 'A few athletes',
  MANY: 'Many athletes',
};

function SportGrid({
  selected,
  onPress,
}: {
  selected: PrimarySport[];
  onPress: (sport: PrimarySport) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
      {PRIMARY_SPORTS.map((sport) => (
        <View key={sport} style={{ width: '48%' }}>
          <Choice
            label={sport === 'OTHER' ? 'Other sport' : SPORT_LABELS[sport]}
            selected={selected.includes(sport)}
            onPress={() => onPress(sport)}
          />
        </View>
      ))}
    </View>
  );
}

/** Asks only for the roles the account has: athlete answers, coach answers, or both. */
export function OnboardingScreen() {
  const { user, completeOnboarding, signOut } = useAuth();
  const isAthlete = user?.roles.includes('ATHLETE') ?? false;
  const isCoach = user?.roles.includes('COACH') ?? false;

  const [name, setName] = useState(user?.name ?? '');
  const [experience, setExperience] = useState<TrainingExperience | null>(null);
  const [sport, setSport] = useState<PrimarySport | null>(null);
  const [otherSport, setOtherSport] = useState('');
  const [athleteCount, setAthleteCount] = useState<CoachAthleteCount | null>(null);
  const [sportsCoached, setSportsCoached] = useState<PrimarySport[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const parsed = onboardingSchema.safeParse({
      name,
      athlete: isAthlete
        ? {
            experience,
            primarySport: sport,
            otherSport: sport === 'OTHER' ? otherSport : undefined,
          }
        : undefined,
      coach: isCoach ? { athleteCount, sportsCoached } : undefined,
    });
    if (!parsed.success) {
      setFailure('Answer every question to continue.');
      return;
    }
    setFailure(null);
    setLoading(true);
    try {
      await completeOnboarding(parsed.data);
    } catch (error) {
      setFailure(errorMessage(error));
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Tell us about you</Text>
        <Text style={styles.subtitle}>A few questions to set up your account.</Text>
        <ErrorBanner message={failure} />
        <Field label="Name" value={name} onChangeText={setName} />

        {isAthlete && (
          <>
            <Text style={styles.sectionLabel}>Your training experience</Text>
            <View style={{ gap: 8, marginBottom: 16 }}>
              {TRAINING_EXPERIENCES.map((level) => (
                <Choice
                  key={level}
                  label={EXPERIENCE_LABELS[level]}
                  selected={experience === level}
                  onPress={() => setExperience(level)}
                />
              ))}
            </View>
            <Text style={styles.sectionLabel}>Your main sport</Text>
            <SportGrid selected={sport ? [sport] : []} onPress={setSport} />
            {sport === 'OTHER' && (
              <Field label="Which sport?" value={otherSport} onChangeText={setOtherSport} />
            )}
          </>
        )}

        {isCoach && (
          <>
            <Text style={styles.sectionLabel}>How many athletes do you coach?</Text>
            <View style={{ gap: 8, marginBottom: 16 }}>
              {COACH_ATHLETE_COUNTS.map((count) => (
                <Choice
                  key={count}
                  label={COUNT_LABELS[count]}
                  selected={athleteCount === count}
                  onPress={() => setAthleteCount(count)}
                />
              ))}
            </View>
            <Text style={styles.sectionLabel}>Sports you coach</Text>
            <SportGrid
              selected={sportsCoached}
              onPress={(picked) =>
                setSportsCoached((current) =>
                  current.includes(picked)
                    ? current.filter((s) => s !== picked)
                    : [...current, picked],
                )
              }
            />
          </>
        )}

        <Button label="Continue" onPress={submit} loading={loading} />
        <View style={{ height: 10 }} />
        <Button label="Sign out" variant="secondary" onPress={() => void signOut()} />
      </ScrollView>
    </SafeAreaView>
  );
}
