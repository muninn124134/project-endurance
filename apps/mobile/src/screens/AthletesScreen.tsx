import type { LinkedPerson } from '@endurance/shared';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { ConfirmSheet } from '../components/Sheet';
import { Card, styles as ui } from '../components/ui';
import { errorMessage } from '../lib/form';
import type { AppStackParams, TabParams } from '../navigation/RootNavigator';
import { coachingApi } from '../services/coaching';
import { colors } from '../theme';

type Props = CompositeScreenProps<
  BottomTabScreenProps<TabParams, 'Athletes'>,
  NativeStackScreenProps<AppStackParams>
>;

/** The coach's home: their athletes, their shareable code and their workout templates. */
export function AthletesScreen({ navigation }: Props) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [removing, setRemoving] = useState<LinkedPerson | null>(null);
  const athletes = useQuery({
    queryKey: ['coaching', 'athletes'],
    queryFn: coachingApi.listAthletes,
  });
  const remove = useMutation({
    mutationFn: (athleteId: string) => coachingApi.removeAthlete(athleteId),
    onSuccess: () => {
      setRemoving(null);
      return queryClient.invalidateQueries({ queryKey: ['coaching'] });
    },
  });

  return (
    <SafeAreaView style={ui.screen} edges={['top']}>
      <ScrollView contentContainerStyle={ui.content}>
        <Text style={ui.title}>Your athletes</Text>
        <Text style={ui.subtitle}>Open an athlete to plan their training.</Text>

        {athletes.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
        {athletes.isError ? (
          <Text style={{ color: colors.danger }}>Could not load your athletes.</Text>
        ) : null}
        {athletes.data?.length === 0 ? (
          <Text style={[ui.muted, { marginBottom: 12 }]}>
            No athletes yet. Share your code below: an athlete enters it to link to you.
          </Text>
        ) : null}
        {athletes.data?.map((athlete) => (
          <View key={athlete.id} style={[ui.card, { flexDirection: 'row', alignItems: 'center' }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${athlete.name}'s calendar`}
              onPress={() => navigation.navigate('AthleteCalendar', { athlete })}
              style={{ flex: 1 }}
            >
              <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text }}>
                {athlete.name}
              </Text>
              <Text style={ui.muted}>{athlete.email}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${athlete.name}`}
              onPress={() => setRemoving(athlete)}
              style={{ padding: 8 }}
            >
              <Text style={{ color: colors.danger, fontWeight: '600' }}>Remove</Text>
            </Pressable>
          </View>
        ))}

        {user?.coachCode ? (
          <Card>
            <Text style={ui.muted}>Your coach code</Text>
            <Text
              selectable
              style={{ fontSize: 24, fontWeight: '700', letterSpacing: 3, color: colors.text }}
            >
              {user.coachCode}
            </Text>
            <Text style={[ui.muted, { marginTop: 4 }]}>
              Share it with your athletes so they can link to you.
            </Text>
          </Card>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('Templates')}
          style={[ui.card, { flexDirection: 'row', alignItems: 'center' }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text }}>
              Workout templates
            </Text>
            <Text style={ui.muted}>Reusable workouts for any athlete.</Text>
          </View>
          <Text style={{ fontSize: 20, color: colors.textMuted }}>›</Text>
        </Pressable>
      </ScrollView>

      {removing && (
        <ConfirmSheet
          title={`Remove ${removing.name}?`}
          message="You will no longer see or plan this athlete's training. Their workouts stay in their calendar."
          confirmLabel="Remove athlete"
          loading={remove.isPending}
          error={remove.error ? errorMessage(remove.error) : null}
          onConfirm={() => remove.mutate(removing.id)}
          onClose={() => setRemoving(null)}
        />
      )}
    </SafeAreaView>
  );
}
