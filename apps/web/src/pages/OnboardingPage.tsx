import { onboardingSchema, type OnboardingInput } from '@endurance/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Navigate, useNavigate } from 'react-router';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';
import { TextField } from '../components/TextField';
import { useAuth } from '../hooks/useAuth';
import { useFormSubmit } from '../hooks/useFormSubmit';

const EXPERIENCE_OPTIONS = [
  { value: 'BEGINNER', label: 'Beginner', description: "I've never trained in a structured way." },
  { value: 'INTERMEDIATE', label: 'Intermediate', description: 'I train regularly.' },
  { value: 'ADVANCED', label: 'Advanced', description: 'I train and compete seriously.' },
] as const;

const SPORT_OPTIONS = [
  { value: 'RUNNING', label: 'Running' },
  { value: 'CYCLING', label: 'Cycling' },
  { value: 'SWIMMING', label: 'Swimming' },
  { value: 'OTHER', label: 'Other sport' },
] as const;

export function OnboardingPage() {
  const { user, completeOnboarding } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingInput>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: { name: user?.name ?? '' },
  });
  const { formError, onSubmit } = useFormSubmit<OnboardingInput>(async (values) => {
    await completeOnboarding(values);
    navigate('/dashboard', { replace: true });
  }, setError);

  // Athletes who already answered (and every non-athlete) have nothing to do here.
  if (user && user.onboardingComplete) return <Navigate to="/dashboard" replace />;

  const showOtherSport = watch('primarySport') === 'OTHER';

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="mb-8">
        <Logo />
      </div>
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-semibold">Let's set up your training</h1>
        <p className="mt-1 text-sm text-slate-600">
          A few quick questions so we can tailor Endurance Project to you.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-6">
          {formError && <Alert>{formError}</Alert>}

          <TextField
            label="Your name"
            autoComplete="name"
            error={errors.name?.message}
            {...register('name')}
          />

          <fieldset aria-describedby={errors.experience ? 'experience-error' : undefined}>
            <legend className="mb-1.5 text-sm font-medium text-slate-700">
              Your training experience
            </legend>
            <div className="space-y-3">
              {EXPERIENCE_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-300 p-3 transition has-checked:border-emerald-600 has-checked:bg-emerald-50 has-focus-visible:ring-2 has-focus-visible:ring-emerald-600/30"
                >
                  <input
                    type="radio"
                    value={option.value}
                    className="mt-0.5 size-4 accent-emerald-600"
                    {...register('experience')}
                  />
                  <span>
                    <span className="block text-sm font-medium">{option.label}</span>
                    <span className="block text-xs text-slate-500">{option.description}</span>
                  </span>
                </label>
              ))}
            </div>
            {errors.experience && (
              <p id="experience-error" role="alert" className="mt-1.5 text-sm text-red-600">
                Choose your experience level
              </p>
            )}
          </fieldset>

          <fieldset aria-describedby={errors.primarySport ? 'sport-error' : undefined}>
            <legend className="mb-1.5 text-sm font-medium text-slate-700">Main sport</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {SPORT_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-300 p-3 transition has-checked:border-emerald-600 has-checked:bg-emerald-50 has-focus-visible:ring-2 has-focus-visible:ring-emerald-600/30"
                >
                  <input
                    type="radio"
                    value={option.value}
                    className="size-4 accent-emerald-600"
                    {...register('primarySport')}
                  />
                  <span className="text-sm font-medium">{option.label}</span>
                </label>
              ))}
            </div>
            {errors.primarySport && (
              <p id="sport-error" role="alert" className="mt-1.5 text-sm text-red-600">
                Choose your main sport
              </p>
            )}
          </fieldset>

          {showOtherSport && (
            <TextField
              label="Which sport?"
              autoComplete="off"
              error={errors.otherSport?.message}
              {...register('otherSport')}
            />
          )}

          <Button type="submit" loading={isSubmitting} className="w-full">
            Continue
          </Button>
        </form>
      </div>
    </main>
  );
}
