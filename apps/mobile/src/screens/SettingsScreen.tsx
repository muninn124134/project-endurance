import { linkCoachSchema, type LinkedPerson } from '@endurance/shared';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { ConfirmSheet } from '../components/Sheet';
import { Button, Card, ErrorBanner, Field, styles as ui } from '../components/ui';
import { errorMessage } from '../lib/form';
import type { AppStackParams, TabParams } from '../navigation/RootNavigator';
import { coachingApi } from '../services/coaching';
import { colors, SPORT_LABELS } from '../theme';

type Props = CompositeScreenProps<
  BottomTabScreenProps<TabParams, 'Settings'>,
  NativeStackScreenProps<AppStackParams>
>;

/** An athlete's coaches: list, link by code, unlink. */
function MyCoaches() {
  const queryClient = useQueryClient();
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<LinkedPerson | null>(null);
  const coaches = useQuery({ queryKey: ['coaching', 'coaches'], queryFn: coachingApi.listCoaches });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['coaching'] });
  const link = useMutation({
    mutationFn: coachingApi.linkCoach,
    onSuccess: () => {
      setCode('');
      return refresh();
    },
  });
  const unlink = useMutation({
    mutationFn: (coachId: string) => coachingApi.unlinkCoach(coachId),
    onSuccess: () => {
      setRemoving(null);
      return refresh();
    },
  });

  const submit = () => {
    const parsed = linkCoachSchema.safeParse({ code });
    setCodeError(
      parsed.success ? null : (parsed.error.issues[0]?.message ?? 'Enter a coach code.'),
    );
    if (parsed.success) link.mutate(parsed.data.code);
  };

  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={ui.sectionLabel}>My coaches</Text>
      {coaches.data?.length === 0 ? (
        <Text style={[ui.muted, { marginBottom: 10 }]}>No coach linked yet.</Text>
      ) : null}
      {coaches.data?.map((coach) => (
        <View key={coach.id} style={[ui.card, { flexDirection: 'row', alignItems: 'center' }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
              {coach.name}
            </Text>
            <Text style={ui.muted}>{coach.email}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${coach.name}`}
            onPress={() => setRemoving(coach)}
            style={{ padding: 8 }}
          >
            <Text style={{ color: colors.danger, fontWeight: '600' }}>Remove</Text>
          </Pressable>
        </View>
      ))}
      <ErrorBanner message={link.error ? errorMessage(link.error) : null} />
      <Field
        label="Add a coach by code"
        value={code}
        onChangeText={setCode}
        error={codeError ?? undefined}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder="Coach code"
      />
      <Button label="Add coach" variant="secondary" onPress={submit} loading={link.isPending} />
      {removing && (
        <ConfirmSheet
          title={`Remove ${removing.name}?`}
          message="This coach will no longer see or plan your training."
          confirmLabel="Remove coach"
          loading={unlink.isPending}
          error={unlink.error ? errorMessage(unlink.error) : null}
          onConfirm={() => unlink.mutate(removing.id)}
          onClose={() => setRemoving(null)}
        />
      )}
    </View>
  );
}

export function SettingsScreen({ navigation }: Props) {
  const { user, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  if (!user) return null;
  const athlete = user.athleteProfile;

  return (
    <SafeAreaView style={ui.screen} edges={['top']}>
      <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
        <Text style={[ui.title, { marginBottom: 16 }]}>Settings</Text>
        <Card>
          <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text }}>{user.name}</Text>
          <Text style={ui.muted}>{user.email}</Text>
          {athlete ? (
            <Text style={[ui.muted, { marginTop: 4 }]}>
              {athlete.experience.charAt(0) + athlete.experience.slice(1).toLowerCase()} ·{' '}
              {athlete.primarySport === 'OTHER' && athlete.otherSport
                ? athlete.otherSport
                : SPORT_LABELS[athlete.primarySport]}
            </Text>
          ) : null}
        </Card>

        {user.roles.includes('ATHLETE') ? <MyCoaches /> : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('ChangePassword')}
          style={[ui.card, { flexDirection: 'row', alignItems: 'center' }]}
        >
          <Text style={{ flex: 1, fontSize: 15, color: colors.text }}>Change password</Text>
          <Text style={{ fontSize: 20, color: colors.textMuted }}>›</Text>
        </Pressable>
        <Button
          label="Sign out"
          variant="danger"
          loading={signingOut}
          onPress={() => {
            setSigningOut(true);
            void signOut();
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
