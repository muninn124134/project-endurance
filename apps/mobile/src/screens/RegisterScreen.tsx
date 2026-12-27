import { registerSchema, type Role } from '@endurance/shared';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { Button, Choice, ErrorBanner, Field, styles } from '../components/ui';
import { errorMessage, fieldErrors } from '../lib/form';

const ROLE_OPTIONS: { role: Role; label: string }[] = [
  { role: 'ATHLETE', label: 'Athlete' },
  { role: 'COACH', label: 'Coach' },
];

export function RegisterScreen() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roles, setRoles] = useState<Role[]>(['ATHLETE']);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const toggle = (role: Role) =>
    setRoles((current) =>
      current.includes(role) ? current.filter((r) => r !== role) : [...current, role],
    );

  const submit = async () => {
    const parsed = registerSchema.safeParse({ name, email, password, roles });
    setErrors(parsed.success ? {} : fieldErrors(parsed.error));
    setFailure(null);
    if (!parsed.success) return;
    setLoading(true);
    try {
      await register(parsed.data);
    } catch (error) {
      setFailure(errorMessage(error));
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.subtitle}>You can be an athlete, a coach, or both.</Text>
        <ErrorBanner message={failure} />
        <Field
          label="Name"
          value={name}
          onChangeText={setName}
          error={errors.name}
          autoComplete="name"
        />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          secureTextEntry
          autoComplete="new-password"
          placeholder="At least 10 characters"
        />
        <Text style={styles.sectionLabel}>I am</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: errors.roles ? 4 : 20 }}>
          {ROLE_OPTIONS.map(({ role, label }) => (
            <View key={role} style={{ flex: 1 }}>
              <Choice label={label} selected={roles.includes(role)} onPress={() => toggle(role)} />
            </View>
          ))}
        </View>
        {errors.roles ? (
          <Text style={[styles.error, { marginBottom: 16 }]}>{errors.roles}</Text>
        ) : null}
        <Button label="Create account" onPress={submit} loading={loading} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
