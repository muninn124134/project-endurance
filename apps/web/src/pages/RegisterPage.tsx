import { PASSWORD_MIN_LENGTH, registerSchema, type RegisterInput } from '@athletehub/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { useAuth } from '../hooks/useAuth';
import { useFormSubmit } from '../hooks/useFormSubmit';

const ROLE_OPTIONS = [
  { value: 'COACH', label: 'Coach', description: 'I plan and assign training.' },
  { value: 'ATHLETE', label: 'Athlete', description: 'I follow a training plan.' },
] as const;

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { roles: [] },
  });
  const { formError, onSubmit } = useFormSubmit(registerAccount, setError);

  return (
    <>
      <h1 className="text-xl font-semibold">Create your account</h1>
      <p className="mt-1 text-sm text-slate-600">Join as a coach, an athlete, or both.</p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label="Full name"
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN_LENGTH} characters, with uppercase, lowercase and a digit.`}
          error={errors.password?.message}
          {...register('password')}
        />

        <fieldset aria-describedby={errors.roles ? 'roles-error' : undefined}>
          <legend className="mb-1.5 text-sm font-medium text-slate-700">I am a…</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {ROLE_OPTIONS.map((role) => (
              <label
                key={role.value}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-300 p-3 transition has-checked:border-emerald-600 has-checked:bg-emerald-50 has-focus-visible:ring-2 has-focus-visible:ring-emerald-600/30"
              >
                <input
                  type="checkbox"
                  value={role.value}
                  aria-label={role.label}
                  className="mt-0.5 size-4 accent-emerald-600"
                  {...register('roles')}
                />
                <span>
                  <span className="block text-sm font-medium">{role.label}</span>
                  <span className="block text-xs text-slate-500">{role.description}</span>
                </span>
              </label>
            ))}
          </div>
          {errors.roles && (
            <p id="roles-error" role="alert" className="mt-1.5 text-sm text-red-600">
              {errors.roles.message}
            </p>
          )}
        </fieldset>

        <Button type="submit" loading={isSubmitting} className="w-full">
          Create account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-emerald-700 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
