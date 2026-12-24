import { Navigate, Route, Routes } from 'react-router';
import { AppLayout } from '../layouts/AppLayout';
import { AuthLayout } from '../layouts/AuthLayout';
import { AthleteCalendarPage } from '../pages/AthleteCalendarPage';
import { AthletesPage } from '../pages/AthletesPage';
import { CalendarPage } from '../pages/CalendarPage';
import { ChangePasswordPage } from '../pages/ChangePasswordPage';
import { LoginPage } from '../pages/LoginPage';
import { MetricsPage } from '../pages/MetricsPage';
import { OnboardingPage } from '../pages/OnboardingPage';
import { PlanPage } from '../pages/PlanPage';
import { RegisterPage } from '../pages/RegisterPage';
import { SettingsPage } from '../pages/SettingsPage';
import { WorkoutTemplatesPage } from '../pages/WorkoutTemplatesPage';
import {
  ProtectedRoute,
  PublicOnlyRoute,
  RequireAthlete,
  RequireCoach,
  RequireOnboarding,
} from './guards';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route element={<RequireOnboarding />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<CalendarPage />} />
            <Route element={<RequireCoach />}>
              <Route path="/athletes" element={<AthletesPage />} />
              <Route path="/athletes/:athleteId" element={<AthleteCalendarPage />} />
              <Route path="/templates" element={<WorkoutTemplatesPage />} />
            </Route>
            <Route element={<RequireAthlete />}>
              <Route path="/plan" element={<PlanPage />} />
            </Route>
            <Route path="/metrics" element={<MetricsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/account/password" element={<ChangePasswordPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
