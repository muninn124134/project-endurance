# Initial system architecture

Solid boxes and arrows exist today. **Dashed boxes and arrows are planned** and not implemented.

```mermaid
flowchart LR
    subgraph clients["Clients"]
        web["React Web<br/>(implemented: auth screens)"]
        mobile["React Native Mobile<br/>(project shell only)"]:::planned
    end

    subgraph local["Local development - implemented"]
        api["Node.js API<br/>Express modular monolith"]
        pg[("PostgreSQL<br/>Docker Compose")]
    end

    subgraph delivery["Delivery"]
        gha["GitHub Actions<br/>(implemented: lint, typecheck, test, build)"]
        tf["Terraform"]:::planned
    end

    subgraph aws["AWS - planned, nothing provisioned"]
        s3["S3<br/>web hosting, file uploads"]:::planned
        ecs["ECS Fargate<br/>runs the API container"]:::planned
        rds[("RDS PostgreSQL")]:::planned
        sm["Secrets Manager"]:::planned
        cw["CloudWatch<br/>logs and metrics"]:::planned
    end

    web -->|"HTTPS /api/v1"| api
    mobile -.->|"HTTPS /api/v1"| api
    api -->|Prisma| pg

    gha -->|verifies every push and PR| api
    gha -.->|deploys through| tf
    tf -.->|provisions| aws

    ecs -.->|Prisma| rds
    ecs -.->|reads secrets| sm
    ecs -.->|ships logs| cw
    s3 -.->|serves| web

    classDef planned stroke-dasharray: 5 5,fill:#f8fafc,color:#64748b
```

## What exists today

| Component                                               | Status                                                                |
| ------------------------------------------------------- | --------------------------------------------------------------------- |
| React Web                                               | Implemented: login, registration, protected dashboard, logout         |
| Node.js API                                             | Implemented: authentication module, security middleware               |
| PostgreSQL                                              | Implemented: local instance through Docker Compose, Prisma migrations |
| GitHub Actions                                          | Implemented: CI (format, lint, typecheck, tests, web build)           |
| React Native                                            | Project shell only: no screens, no API integration                    |
| AWS (RDS, ECS Fargate, S3, Secrets Manager, CloudWatch) | Planned: nothing is provisioned                                       |
| Terraform                                               | Planned: the directory holds only a README                            |

Both clients consume the **same** versioned REST API (`/api/v1`). In the planned deployment the
API container that runs locally is the one that runs on ECS Fargate, with RDS replacing the
Docker Compose database and Secrets Manager replacing the local `.env` file.
