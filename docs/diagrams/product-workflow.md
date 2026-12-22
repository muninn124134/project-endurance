# Product workflow

> **Status:** implemented today, except the mobile client and email flows. The coach-athlete
> link is created by **code** (not invitation/approval); completion is planned/done with an RPE
> (no "partially completed/missed" status yet).

```mermaid
flowchart TD
    start([Start]) --> auth[User registers or logs in]
    auth --> onboard[Onboarding: athlete and/or coach profile]
    onboard --> roles{Roles}
    roles -->|COACH| coachArea[Athletes list]
    roles -->|ATHLETE| athleteArea[Training calendar]

    subgraph relationship["Coach-athlete link (by code)"]
        share[Coach shares their code]
        enter[Athlete enters the code]
        linked[Link active - many-to-many]
        share --> enter --> linked
    end

    coachArea --> share
    athleteArea --> enter
    linked --> create[Coach or athlete creates a workout<br/>steps and nested loops, on a day]
    create --> view[Athlete opens it: sees the structure<br/>and the coach message]
    view --> execute[Athlete trains]
    execute --> complete[Athlete completes it:<br/>date, RPE 0-10, note to the coach]
    complete --> review[Coach sees the completion and feedback]
    review --> adjust{Adjust the plan?}
    adjust -->|Yes| create
    adjust -->|No| view
```

## Link and authorization rules

- The coach-athlete link is **many-to-many**: a coach has many athletes and an athlete can have
  many coaches. One account can hold both roles (`COACH` and `ATHLETE`).
- The link is created by **code**: a coach shares their code, an athlete enters it, and the link
  becomes active immediately. Either side can remove it.
- An active link **authorizes access** on the backend: an athlete and each of their linked
  coaches can create, edit and delete that athlete's workouts; a coach reaches only their own
  athletes. **Only the athlete** completes a workout; **only a coach** writes the coach message.
