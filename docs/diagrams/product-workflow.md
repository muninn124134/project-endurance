# Product workflow

> **Status:** this is the _target_ workflow. Today only the first step (registration/login and
> role identification) is implemented. Everything from "Coach dashboard / Athlete dashboard"
> onwards is planned.

```mermaid
flowchart TD
    start([Start]) --> auth[User registers or logs in]
    auth --> roles{Identify user roles}
    roles -->|COACH| coachDash[Coach dashboard]
    roles -->|ATHLETE| athleteDash[Athlete dashboard]

    subgraph relationship["Coach-athlete relationship"]
        invite[Coach invites an athlete]
        request[Athlete requests a coach]
        approve{Receiving party approves?}
        active[Relationship active]
        declined([Request declined])
        invite --> approve
        request --> approve
        approve -->|Yes| active
        approve -->|No| declined
    end

    coachDash --> invite
    athleteDash --> request
    active --> create[Coach creates a training plan or workout]
    create --> assign[Coach assigns the workout to the athlete]
    assign --> receive[Athlete receives the workout]
    receive --> view[Athlete views the instructions]
    view --> execute[Athlete executes the training]
    execute --> status[Athlete registers the status: completed, partially completed or missed]
    status --> feedback[Athlete submits feedback]
    feedback --> review[Coach receives the feedback]
    review --> analyze[Coach analyzes the execution]
    analyze --> adjust{Does the plan need adjustment?}
    adjust -->|Yes| create
    adjust -->|No, continue the plan| assign
```

## Relationship rules

- The coach-athlete relationship is **many-to-many**: a coach has many athletes and an athlete
  can have many coaches.
- One account can hold both roles (`COACH` and `ATHLETE`) and therefore sees both dashboards.
- A coach can **invite** an athlete; an athlete can **request** a coach.
- The **receiving party must approve** before the relationship becomes active.
- An active relationship is what will **authorize access** to shared resources: a coach will only
  see workouts and feedback of athletes they have an active relationship with, and vice versa.
  This check will always run on the backend.
