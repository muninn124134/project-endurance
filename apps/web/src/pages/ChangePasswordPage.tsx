import {
  changePasswordSchema,
  PASSWORD_MIN_LENGTH,
  type ChangePasswordInput,
} from '@endurance/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { useFormSubmit } from '../hooks/useFormSubmit';
import { authService } from '../services/auth.service';

export function ChangePasswordPage() {
  const [changed, setChanged] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput>({ resolver: zodResolver(changePasswordSchema) });

  const { formError, onSubmit } = useFormSubmit(async (values: ChangePasswordInput) => {
    setChanged(false);
    await authService.changePassword(values);
    reset();
    setChanged(true);
  }, setError);

  return (
    <section className="mx-auto max-w-md">
      <h1 className="text-2xl font-semibold tracking-tight">Change password</h1>
      <p className="mt-1 text-sm text-slate-600">
        You will stay signed in here. Every other device will be signed out.
      </p>

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        {changed && <Alert tone="success">Your password has been changed.</Alert>}
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label="Current password"
          type="password"
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN_LENGTH} characters, with uppercase, lowercase and a digit.`}
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <Button type="submit" loading={isSubmitting} className="w-full">
          Change password
        </Button>
      </form>
    </section>
  );
}
