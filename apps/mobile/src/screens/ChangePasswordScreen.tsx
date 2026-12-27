import { changePasswordSchema } from '@endurance/shared';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { Button, ErrorBanner, Field, styles as ui } from '../components/ui';
import { errorMessage, fieldErrors } from '../lib/form';
import type { AppStackParams } from '../navigation/RootNavigator';
import { authApi } from '../services/api';

export function ChangePasswordScreen({
  navigation,
}: NativeStackScreenProps<AppStackParams, 'ChangePassword'>) {
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const parsed = changePasswordSchema.safeParse({ currentPassword, newPassword });
    setErrors(parsed.success ? {} : fieldErrors(parsed.error));
    setFailure(null);
    if (!parsed.success) return;
    setLoading(true);
    try {
      await authApi.changePassword(parsed.data);
      navigation.goBack();
    } catch (error) {
      setFailure(errorMessage(error));
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={ui.screen}
      contentContainerStyle={ui.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={ui.subtitle}>
        Changing your password signs you out of every other device. This one stays signed in.
      </Text>
      <ErrorBanner message={failure} />
      <Field
        label="Current password"
        value={currentPassword}
        onChangeText={setCurrent}
        error={errors.currentPassword}
        secureTextEntry
        autoComplete="current-password"
      />
      <Field
        label="New password"
        value={newPassword}
        onChangeText={setNew}
        error={errors.newPassword}
        secureTextEntry
        autoComplete="new-password"
        placeholder="At least 10 characters"
      />
      <Button label="Change password" onPress={submit} loading={loading} />
    </ScrollView>
  );
}
