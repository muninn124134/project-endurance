import { loginSchema } from '@endurance/shared';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { Button, ErrorBanner, Field, styles } from '../components/ui';
import { errorMessage, fieldErrors } from '../lib/form';
import type { AuthStackParams } from '../navigation/RootNavigator';
import { colors } from '../theme';

export function LoginScreen({ navigation }: NativeStackScreenProps<AuthStackParams, 'Login'>) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const parsed = loginSchema.safeParse({ email, password });
    setErrors(parsed.success ? {} : fieldErrors(parsed.error));
    setFailure(null);
    if (!parsed.success) return;
    setLoading(true);
    try {
      await signIn(parsed.data.email, parsed.data.password);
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
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: 80 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.title, { textAlign: 'center', marginBottom: 32 }]}>
          Endurance Project
        </Text>
        <Text style={styles.title}>Sign in</Text>
        <Text style={styles.subtitle}>Welcome back. Enter your details to continue.</Text>
        <ErrorBanner message={failure} />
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
          autoComplete="current-password"
          onSubmitEditing={submit}
        />
        <Button label="Sign in" onPress={submit} loading={loading} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 20 }}>
          <Text style={styles.muted}>New to Endurance Project? </Text>
          <Text
            accessibilityRole="link"
            onPress={() => navigation.navigate('Register')}
            style={{ color: colors.primaryText, fontWeight: '600', fontSize: 13 }}
          >
            Create an account
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
