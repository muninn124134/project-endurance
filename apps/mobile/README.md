# Endurance Project Mobile

Expo (React Native + TypeScript) application for Android and iOS. It talks to the same API as
the web app and reuses the validation schemas from `@endurance/shared`.

<p>
  <img src="../../docs/screenshots/mobile-calendar.jpg" width="200" alt="Mobile calendar: the week strip and the workouts of the selected day" />
  <img src="../../docs/screenshots/mobile-workout.jpg" width="200" alt="Mobile workout detail: steps, a loop and the coach message" />
  <img src="../../docs/screenshots/mobile-ai-plan.jpg" width="200" alt="Mobile AI plan review with the month calendar" />
  <img src="../../docs/screenshots/mobile-metrics.jpg" width="200" alt="Mobile metrics: time per zone, proposed versus done" />
</p>

Captured in the browser preview at phone size, not on a device.

## What exists today

| Area             | Status                                                                          |
| ---------------- | ------------------------------------------------------------------------------- |
| Sign in          | Done                                                                            |
| Create account   | Done (athlete, coach or both)                                                   |
| Onboarding       | Done for both roles                                                             |
| Calendar         | Done: week strip, workouts of the selected day, today's workouts, overdue state |
| Workout detail   | Done: steps and nested loops, coach message, completion summary                 |
| Complete workout | Done: date, RPE 0-10, note to the coach                                         |
| Workout editor   | Done: create, edit and delete; steps and nested loops, minutes or kilometres    |
| AI training plan | Done: form, review with a month calendar, active plan, next block, delete       |
| Metrics          | Done: weekly time per zone, proposed versus done; a coach picks an athlete      |
| Coach: athletes  | Done: list, coach code, remove, an athlete's calendar, coach message            |
| Coach: templates | Done: list, create, edit, delete; "Start from a template", "Save as template"   |
| Settings         | Profile, my coaches (link by code, remove), change password, sign out           |

Every screen of the web application now has a mobile counterpart.

It has been run in the browser preview only (`w` in the Expo dev server). **It has not been
tested on a real device or an emulator yet.** Not exercised even in the preview: generating a
plan and the next-block form, deleting a plan, saving a template, linking or removing a coach,
changing the password, and the coach's athlete picker in Metrics.

## Running it

```bash
pnpm dev:api      # the API, from the repository root
pnpm dev:mobile   # the Expo dev server; press w for the browser, or scan the QR code with Expo Go
```

The app finds the API through `EXPO_PUBLIC_API_URL` (see `.env.example`). On a phone,
`localhost` is the phone itself: use your computer's LAN address, and keep both on the same
network. For the browser preview, add `http://localhost:8081` to `CORS_ALLOWED_ORIGINS` in the
root `.env`.

## Structure

| Directory         | Responsibility                                               |
| ----------------- | ------------------------------------------------------------ |
| `src/auth/`       | Session state: restore at start, sign in, register, sign out |
| `src/navigation/` | Navigators; which screens exist depends on the session       |
| `src/screens/`    | Full-screen views                                            |
| `src/components/` | Reusable UI                                                  |
| `src/services/`   | API client and secure token storage                          |
| `src/lib/`        | Date and form helpers                                        |

## Session security

- The mobile client sends `X-Client-Type: mobile`, so the API returns the refresh token in
  the response body instead of a cookie.
- The **refresh token** is stored with Expo SecureStore (Keychain / Android Keystore). The
  **access token** is kept in memory only.
- In the browser preview there is no keystore, and a refresh token is never written to
  `localStorage`: it stays in memory, so reloading the page signs you out.
- An expired access token is renewed once and the request retried. Refreshes are serialized,
  because refresh tokens rotate and a parallel refresh would look like token reuse.
- Signing out revokes the session on the server and clears the cached data.
