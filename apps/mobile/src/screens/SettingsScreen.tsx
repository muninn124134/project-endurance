import { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { Button, Card, styles as ui } from '../components/ui';
import { colors, SPORT_LABELS } from '../theme';

export function SettingsScreen() {
  const { user, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  if (!user) return null;
  const athlete = user.athleteProfile;

  return (
    <SafeAreaView style={ui.screen} edges={['top']}>
      <ScrollView contentContainerStyle={ui.content}>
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
        {user.coachCode ? (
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
