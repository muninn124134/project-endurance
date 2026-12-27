# AI training plans

**English** | [Português (Brasil)](ai-training-plans.pt-BR.md)

An athlete answers a closed form, the server writes the prompt, Google Gemini returns workouts
as JSON, the athlete reviews a summary and confirms, and only then are the workouts added to
the calendar. This document explains the rules and the path of a request. For the rest of the
system see the [README](../README.md) and the [technical documentation](technical.md).

## Contents

- [What the athlete does](#what-the-athlete-does)
- [Cycles and blocks](#cycles-and-blocks)
- [Request flow](#request-flow)
- [Validating the AI answer](#validating-the-ai-answer)
- [Limits](#limits)
- [Privacy](#privacy)
- [API](#api)
- [Configuration and swapping the provider](#configuration-and-swapping-the-provider)
- [Tests](#tests)
- [Known limitations](#known-limitations)

## What the athlete does

The "AI Plan" page exists only for athletes; a coach cannot generate a plan for an athlete.
The form has no free-text field:

| Field                   | Options                                                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Race                    | Running (5 km, 10 km, half marathon, marathon), road cycling or MTB (distance in km), triathlon (Sprint, Olympic, Half 70.3, Full) |
| Goal                    | Just finish, or finish in a target time (`H:MM`)                                                                                   |
| Race date               | Between 1 and 104 weeks ahead                                                                                                      |
| Training hours per week | 1 to 40, gym sessions included                                                                                                     |
| Training days           | Optional; empty lets the AI choose                                                                                                 |
| Long workout day        | Must be one of the training days when days are chosen                                                                              |
| Gym sessions per week   | 0 to 3; each is a generic 1-hour "Gym" workout with no structure                                                                   |

The athlete's level is not asked: it comes from the athlete profile filled in at onboarding.

![AI training plan form](screenshots/ai-plan-form.jpg)

After generating, the page shows a summary (weeks, workouts, average hours per week), a month
calendar of the generated workouts (it opens on the current month; clicking a workout shows
its steps) and the **Add to calendar** and **Discard** buttons.

![Summary of a generated plan](screenshots/ai-plan-review.jpg)

## Cycles and blocks

- Generating a plan creates a **training cycle**, which stores the form answers and ends on
  the race date. Cycles of one athlete never overlap: a new one can only start after the
  existing one ends.
- Each generation writes one **block** of at most 12 weeks. When the race is further away, the
  first 12 weeks are generated and the page says "block 1 of N".
- An athlete with an active cycle sees **Generate next block** instead of the form. It unlocks
  during the last week of the current block, and the new block starts the day after the
  previous one ends.
- On a continuation only the weekly hours and the training days can change. The prompt says
  which weeks of the whole plan are being written and includes the previous block's adherence:
  workouts completed out of planned, and average RPE.
- Every generated workout records its cycle and block.
- The athlete can delete a block or the whole cycle, each behind a confirmation. Deleting
  removes only workouts that are not completed; completed workouts stay in the calendar.

## Request flow

There are two separate steps. Nothing reaches the calendar before the second one.

### Step 1: generate

```mermaid
flowchart TD
    form[Form in the browser<br/>closed form, no free text] --> route{API route<br/>auth, rate limit, CSRF, validation}
    route -->|Rejected| e1[401 or 400]
    route --> checks{Service checks<br/>athlete, AI key, dates, overlap}
    checks -->|Rejected| e2[403, 503, 400 or 409<br/>the AI was not called]
    checks --> reserve{Reserve a draft<br/>status GENERATING}
    reserve -->|Another generation in the last 24 h| e3[429 PLAN_LIMIT_REACHED]
    reserve --> prompt[Server builds the prompt<br/>form answers, level, dates]
    prompt --> ai{Gemini<br/>one request per block}
    ai -->|Provider error| fail[Reservation deleted<br/>the attempt is not counted]
    ai --> validate{Validate every workout<br/>shared workout schemas}
    validate -->|Any workout invalid| fail
    validate --> ready[Draft READY, stored on the server<br/>only the summary goes to the browser]
```

### Step 2: confirm

```mermaid
flowchart TD
    click[Add to calendar<br/>the browser sends only the draft id] --> find{Find the draft by id and owner<br/>READY, less than 24 h old}
    find -->|Not theirs or expired| e404[404 DRAFT_NOT_FOUND]
    find --> tx

    subgraph tx["One database transaction"]
        claim[Mark the draft SAVED] --> recheck[Re-check cycle overlap and block order]
        recheck --> create[Create the cycle, the block and every workout]
    end

    tx -->|Any failure| rollback[Rollback: nothing is saved]
    tx --> done[Workouts in the calendar]
```

The layers follow the rest of the API: `plans.routes.ts`, `plans.controller.ts`,
`plans.service.ts` and `plans.repository.ts` in `apps/api/src/modules/plans`, with the prompt
and the answer parser in `plan-prompt.ts`.

Points worth noting:

- **The plan never comes back from the browser.** The generated workouts stay in the draft row
  on the server; saving takes only the draft id, so a client cannot inject workouts.
- **The user id comes from the access token**, never from the request body. There is no
  "generate for another user" input.
- **Saving only adds workouts.** Existing workouts are never changed or removed.
- **All or nothing.** The cycle, the block and all workouts are written in one transaction.
  Marking the draft as saved first makes a double click or a replayed request a no-op.

## Validating the AI answer

- The request asks for structured JSON, with a schema narrowed to that athlete: only the
  chosen training days and the sports the race allows.
- Each returned workout is converted to the regular structure of steps and nested loops and
  validated with the same shared schema as a hand-made workout (intensities `EASY`,
  `MODERATE`, `HARD`).
- **One invalid workout rejects the whole answer** and nothing is saved. The model is not asked
  again.
- The only thing dropped instead of rejected is a valid workout placed on a day the block does
  not have (after its last day, or on race day).
- Gym entries are normalized to the title "Gym", 60 minutes and no structure.

## Limits

- **Per user:** one generation per rolling 24 hours, counting new plans and continuation
  blocks. A failed generation does not consume it. A discarded plan does (the Discard button
  warns about it), and deleting a plan does not give it back. A draft that is neither saved
  nor discarded expires after 24 hours.
- **Provider quota:** The Gemini free tier allows few requests per day and per minute, shared
  by the whole application. So a block costs a single request (it is split, into at most three,
  only when the answer is cut off by the output limit), nothing is retried automatically, and
  invalid output is not asked again. When the daily quota runs out the API answers
  `AI_QUOTA_EXHAUSTED`, which is different from the per-user limit (`PLAN_LIMIT_REACHED`).

## Privacy

The prompt is built on the server from the form answers, the athlete's level,
dates and, for a continuation block, the previous block's adherence (workouts completed out of
planned, average RPE). No name, email or other personal data is sent. On the Gemini **free
tier, Google may use the submitted content to improve its products**; use a paid key if that
is not acceptable. The provider lives behind one small interface
(`apps/api/src/modules/plans/ai`) and can be swapped by configuration.

## API

Athletes only (`403 ATHLETES_ONLY` otherwise), always for the signed-in account.

| Endpoint                            | Purpose                                                         | Success           |
| ----------------------------------- | --------------------------------------------------------------- | ----------------- |
| `GET /plans`                        | Active cycle and blocks, pending draft, next allowed generation | `200` `{ plan }`  |
| `POST /plans/generate`              | Generate the first block of a new cycle from the form           | `201` `{ draft }` |
| `POST /plans/cycles/:id/next-block` | Generate the next block: `{ hoursPerWeek, trainingDays? }`      | `201` `{ draft }` |
| `POST /plans/drafts/:id/save`       | Add the draft's workouts to the calendar (one transaction)      | `200` `{ plan }`  |
| `POST /plans/drafts/:id/discard`    | Discard the draft (still counts for the 24-hour limit)          | `204`             |
| `DELETE /plans/cycles/:id`          | Delete a cycle and its workouts that are not completed          | `204`             |
| `DELETE /plans/blocks/:id`          | Delete one block and its workouts that are not completed        | `204`             |

Errors: `409 CYCLE_OVERLAP`, `409 NEXT_BLOCK_LOCKED`, `429 PLAN_LIMIT_REACHED`,
`502 AI_INVALID_PLAN`, `502 AI_UNAVAILABLE`, `503 AI_RATE_LIMITED`, `503 AI_QUOTA_EXHAUSTED`, `503 AI_OVERLOADED`,
`503 AI_NOT_CONFIGURED`. A failed generation does not consume the daily limit.

## Configuration and swapping the provider

| Variable         | Purpose                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GEMINI_API_KEY` | Optional. A [Google AI Studio](https://aistudio.google.com/apikey) key. Without it the application starts normally and the plan endpoints answer `503 AI_NOT_CONFIGURED` |
| `GEMINI_MODEL`   | Model name; defaults to `gemini-3.5-flash-lite`                                                                                                                          |
| `AI_PROVIDER`    | Which provider to use; only `gemini` exists today                                                                                                                        |

The plan generator needs one thing from a vendor: text in, parsed JSON out. That is the
`PlanAiProvider` interface in `apps/api/src/modules/plans/ai/provider.ts`. To add a vendor,
implement it next to `gemini.provider.ts` and register it in `createPlanAiProvider`. One call
must cost one provider request: implementations do not retry.

## Tests

The integration tests run with a fake provider and never call the real API (the test
environment clears `GEMINI_API_KEY`). They cover the happy path, invalid model output saving
nothing, the 24-hour limit, failed generations not consuming it, an exhausted provider quota,
a coach being refused, overlapping cycles, the continuation block starting the day after the
previous one, splitting a truncated answer, and deleting a block or cycle while keeping
completed workouts.

## Known limitations

- "Tomorrow" (the first day of a new plan) is computed in UTC on the server, so late in the
  evening in a western time zone a plan starts one day later than expected.
- The weekly volume the model returns is not validated; a plan can come back with fewer hours
  than requested.
- A provider `429` is treated as the daily quota unless its text mentions a per-minute limit.
  This has not been observed against a real quota error.
