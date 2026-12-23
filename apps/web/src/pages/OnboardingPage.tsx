import type {
  CoachAthleteCount,
  OnboardingInput,
  PrimarySport,
  TrainingExperience,
} from '@endurance/shared';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';
import { TextField } from '../components/TextField';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../services/api-client';

const EXPERIENCE_OPTIONS: { value: TrainingExperience; label: string; description: string }[] = [
  { value: 'BEGINNER', label: 'Beginner', description: "I've never trained in a structured way." },
  { value: 'INTERMEDIATE', label: 'Intermediate', description: 'I train regularly.' },
  { value: 'ADVANCED', label: 'Advanced', description: 'I train and compete seriously.' },
];

const SPORT_OPTIONS: { value: PrimarySport; label: string }[] = [
  { value: 'RUNNING', label: 'Running' },
  { value: 'CYCLING', label: 'Cycling' },
  { value: 'SWIMMING', label: 'Swimming' },
  { value: 'GYM', label: 'Gym' },
  { value: 'OTHER', label: 'Other sport' },
];

const ATHLETE_COUNT_OPTIONS: { value: CoachAthleteCount; label: string }[] = [
  { value: 'NONE', label: 'None yet' },
  { value: 'FEW', label: 'A few' },
  { value: 'MANY', label: 'Many' },
];

const cardLabel =
  'flex cursor-pointer items-start gap-3 rounded-lg border border-slate-300 p-3 transition has-checked:border-emerald-600 has-checked:bg-emerald-50 has-focus-visible:ring-2 has-focus-visible:ring-emerald-600/30';

export function OnboardingPage() {
  const { user, completeOnboarding } = useAuth();
  const navigate = useNavigate();

  const isAthlete = user?.roles.includes('ATHLETE') ?? false;
  const isCoach = user?.roles.includes('COACH') ?? false;

  const [name, setName] = useState(user?.name ?? '');
  const [experience, setExperience] = useState<TrainingExperience | ''>('');
  const [primarySport, setPrimarySport] = useState<PrimarySport | ''>('');
  const [otherSport, setOtherSport] = useState('');
  const [athleteCount, setAthleteCount] = useState<CoachAthleteCount | ''>('');
  const [sportsCoached, setSportsCoached] = useState<PrimarySport[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user && user.onboardingComplete) return <Navigate to="/" replace />;

  const toggleSport = (sport: PrimarySport) =>
    setSportsCoached((list) =>
      list.includes(sport) ? list.filter((s) => s !== sport) : [...list, sport],
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError('Enter your name');

    const input: OnboardingInput = { name: name.trim() };
    if (isAthlete) {
      if (!experience) return setError('Choose your training experience');
      if (!primarySport) return setError('Choose your main sport');
      if (primarySport === 'OTHER' && otherSport.trim().length < 2) {
        return setError('Tell us which sport');
      }
      input.athlete = {
        experience,
        primarySport,
        ...(primarySport === 'OTHER' ? { otherSport: otherSport.trim() } : {}),
      };
    }
    if (isCoach) {
      if (!athleteCount) return setError('Tell us how many athletes you coach');
      if (sportsCoached.length === 0) return setError('Pick at least one sport you coach');
      input.coach = { athleteCount, sportsCoached };
    }

    setSubmitting(true);
    try {
      await completeOnboarding(input);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.');
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="mb-8">
        <Logo />
      </div>
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-semibold">Welcome to Endurance Project</h1>
        <p className="mt-1 text-sm text-slate-600">A few quick questions to set you up.</p>

        <form onSubmit={submit} noValidate className="mt-6 space-y-6">
          {error && <Alert>{error}</Alert>}

          <TextField
            label="Your name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          {isAthlete && (
            <div className="border-t border-slate-100 pt-5">
              <span className="mb-2 inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                Athlete
              </span>
              <fieldset className="mt-2">
                <legend className="mb-1.5 text-sm font-medium text-slate-700">
                  Your training experience
                </legend>
                <div className="space-y-3">
                  {EXPERIENCE_OPTIONS.map((option) => (
                    <label key={option.value} className={cardLabel}>
                      <input
                        type="radio"
                        name="experience"
                        value={option.value}
                        checked={experience === option.value}
                        onChange={() => setExperience(option.value)}
                        className="mt-0.5 size-4 accent-emerald-600"
                      />
                      <span>
                        <span className="block text-sm font-medium">{option.label}</span>
                        <span className="block text-xs text-slate-500">{option.description}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="mt-4">
                <legend className="mb-1.5 text-sm font-medium text-slate-700">Main sport</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {SPORT_OPTIONS.map((option) => (
                    <label key={option.value} className={cardLabel}>
                      <input
                        type="radio"
                        name="primarySport"
                        value={option.value}
                        checked={primarySport === option.value}
                        onChange={() => setPrimarySport(option.value)}
                        className="size-4 accent-emerald-600"
                      />
                      <span className="text-sm font-medium">{option.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {primarySport === 'OTHER' && (
                <div className="mt-3">
                  <TextField
                    label="Which sport?"
                    value={otherSport}
                    onChange={(e) => setOtherSport(e.target.value)}
                  />
                </div>
              )}
            </div>
          )}

          {isCoach && (
            <div className="border-t border-slate-100 pt-5">
              <span className="mb-2 inline-block rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-800">
                Coach
              </span>
              <fieldset className="mt-2">
                <legend className="mb-1.5 text-sm font-medium text-slate-700">
                  How many athletes do you coach?
                </legend>
                <div className="grid grid-cols-3 gap-3">
                  {ATHLETE_COUNT_OPTIONS.map((option) => (
                    <label key={option.value} className={`${cardLabel} justify-center`}>
                      <input
                        type="radio"
                        name="athleteCount"
                        value={option.value}
                        checked={athleteCount === option.value}
                        onChange={() => setAthleteCount(option.value)}
                        className="sr-only"
                      />
                      <span className="text-sm font-medium">{option.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="mt-4">
                <legend className="mb-1.5 text-sm font-medium text-slate-700">
                  Sports you coach
                </legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {SPORT_OPTIONS.map((option) => (
                    <label key={option.value} className={cardLabel}>
                      <input
                        type="checkbox"
                        checked={sportsCoached.includes(option.value)}
                        onChange={() => toggleSport(option.value)}
                        className="size-4 accent-emerald-600"
                      />
                      <span className="text-sm font-medium">{option.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          )}

          <Button type="submit" loading={submitting} className="w-full">
            Continue
          </Button>
        </form>
      </div>
    </main>
  );
}
