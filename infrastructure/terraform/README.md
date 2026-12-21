# Infrastructure (planned)

**Nothing is provisioned yet.** This directory is reserved for the Terraform configuration
of the future AWS deployment. No `.tf` files exist on purpose: infrastructure will be added
in its own phase, after the core product features.

Planned target (see [`docs/diagrams/system-architecture.md`](../../docs/diagrams/system-architecture.md)):

| Component           | Purpose                                             |
| ------------------- | --------------------------------------------------- |
| AWS ECS Fargate     | Runs the containerized API                          |
| AWS RDS PostgreSQL  | Managed database                                    |
| AWS S3              | Static web hosting and future file uploads          |
| AWS Secrets Manager | JWT secret and database credentials                 |
| AWS CloudWatch      | Logs, metrics and alarms                            |
| GitHub Actions      | Builds, tests and (later) deploys through Terraform |
