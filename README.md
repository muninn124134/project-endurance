# Endurance Project

**English** | [Português (Brasil)](README.pt-BR.md)

Endurance Project is a full-stack web application that connects endurance coaches and athletes: coaches plan structured workouts on each athlete's calendar, athletes complete them and report back, and both track progress week by week. I designed and built it end to end in TypeScript, with a React front end, a Node.js (Express) REST API and PostgreSQL. Highlights include secure authentication (JWT access tokens, rotating refresh tokens with reuse detection), role-based authorization enforced on the server, and an AI feature that generates race training plans with Google Gemini, where every AI response is validated before anything is saved. The code is covered by 100+ automated integration tests that run on every push through GitHub Actions, and the API ships as a Docker image.

![Training calendar: the week, today's workout with its steps and the coach's message](docs/screenshots/calendar.jpg)

## Documentation

| Document                                                   | What it covers                                                                        |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| [Technical documentation](docs/technical.md)               | Implementation status, stack, architecture, project structure, setup, API, security   |
| [AI training plans](docs/ai-training-plans.md)             | The plan generator: rules, request flow, validation of the AI answer, limits, privacy |
| [Architecture decisions](docs/architecture/overview.md)    | Data model and the reasoning behind the main decisions                                |
| [Authentication security](docs/security/authentication.md) | Threat model and known limitations                                                    |

## Objectives

- **Connect coaches and athletes.** The relationship is many-to-many: a coach manages several
  athletes, an athlete can work with several coaches, and one account can be both.
- **Centralize training management.** Plans, assigned workouts, execution status and feedback
  in a single system instead of scattered tools.
- **One backend, several clients.** A web application and a mobile application (Android and
  iOS) consume the same API.
- **Engineering quality.** The project is also a demonstration of professional practice:
  clean architecture, security by default, automated tests and honest documentation.

## What it does today

- **Accounts for athletes and coaches.** One account can be both. Onboarding collects the
  profile for each role.
- **Coach-athlete links by code.** A coach shares a code, the athlete enters it; the
  relationship is many-to-many and either side can end it.
- **Training calendar.** A week view with a "today" panel. Workouts are built from steps and
  nested loops, each step with an intensity and a duration or distance.
- **Completion and feedback.** The athlete completes a workout with the date, RPE 0-10 and a
  note; the coach leaves a message on each workout.
- **Coach tools.** A coach sees and edits the calendars of their own athletes, and keeps
  reusable workout templates.
- **Metrics.** Weekly time per intensity zone, proposed versus done.
- **AI training plans.** An athlete answers a closed form and Google Gemini writes a plan
  toward race day, in blocks of up to 12 weeks. Every AI answer is validated before anything
  is saved. See [AI training plans](docs/ai-training-plans.md).

### Screenshots

The AI plan form (closed questions, no free text) and the summary the athlete reviews before
anything is added to the calendar:

![AI training plan form](docs/screenshots/ai-plan-form.jpg)

![Summary of a generated plan: 11 weeks, 54 workouts, 6.2 hours per week](docs/screenshots/ai-plan-review.jpg)

Weekly time per intensity zone, proposed versus done:

![Metrics: time per zone, proposed versus done](docs/screenshots/metrics.jpg)

The mobile application (React Native), captured in a browser preview at phone size: the
calendar, a workout, the AI plan review and the metrics.

<p>
  <img src="docs/screenshots/mobile-calendar.jpg" width="200" alt="Mobile calendar: the week strip and the workouts of the selected day" />
  <img src="docs/screenshots/mobile-workout.jpg" width="200" alt="Mobile workout detail: steps, a loop and the coach message" />
  <img src="docs/screenshots/mobile-ai-plan.jpg" width="200" alt="Mobile AI plan review with the month calendar" />
  <img src="docs/screenshots/mobile-metrics.jpg" width="200" alt="Mobile metrics: time per zone, proposed versus done" />
</p>

The mobile application has every screen of the web one, but it has only been run in a browser
preview, not on a device (see [apps/mobile](apps/mobile/README.md)). Not built yet: email verification and password
reset, and cloud deployment. The full list is in the
[implementation status](docs/technical.md#current-implementation-status).

## Engineering highlights

- **Security by default.** Argon2id password hashing, 15-minute JWT access tokens, rotating
  refresh tokens with reuse detection, CSRF protection, rate limiting stored in PostgreSQL.
- **Authorization on the server.** Roles are read from the database on every request; a coach
  reaches only their own athletes.
- **One source of validation.** The same Zod schemas validate forms in the browser, requests
  in the API and the workouts returned by the AI.
- **Modular monolith.** Every feature has the same layers: routes, controller, service,
  repository.
- **Tested against a real database.** 100+ integration tests run on every push through GitHub
  Actions; the AI provider is mocked, so tests never call the real API.

## Technology stack

- **Backend:** Node.js, TypeScript, Express 5, PostgreSQL 17, Prisma 7, Zod.
- **Web:** React 19, Vite, React Router, TanStack Query, Tailwind CSS 4.
- **AI:** Google Gemini through the `@google/genai` SDK, behind a swappable provider interface.
- **Tooling:** pnpm workspaces, Vitest and Supertest, ESLint, Prettier, Docker, GitHub Actions.

## Running it

It needs Node.js 22.12 or newer, pnpm and Docker (for PostgreSQL). The step-by-step guide,
with the environment variables, is in
[Getting started](docs/technical.md#getting-started).

## Roadmap

1. **Foundation and authentication** — **done**.
2. **Onboarding and coach-athlete links** — **done**.
3. **Training management** (calendar, structured workouts, coach-authored workouts) — **done**.
4. **Execution and feedback** (completion with RPE and a note, coach message) — **done**.
5. **Coach tools and AI** (workout templates, weekly zone metrics, AI training plans) —
   **done**.
6. **Account hardening:** email verification, password reset by email, per-account throttling,
   session management.
7. **More training:** richer completion statuses, link by invitation.
8. **Mobile application:** authentication with secure storage, athlete schedule and feedback.
9. **Infrastructure:** Terraform, AWS, deployment pipeline.
10. **Later:** push notifications, more performance metrics, integrations such as Garmin and
    Strava.

## Contributing

See [Contributing](docs/technical.md#contributing).
