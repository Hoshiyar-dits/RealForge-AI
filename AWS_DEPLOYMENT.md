# ServiceDesk AWS deployment

## Runtime design

```text
Browser -> Route 53 / ACM -> Application Load Balancer
                              | /api/* -> ECS API service
                              | /*     -> ECS frontend service

ECS API and workers -> private RDS MySQL
                    -> private S3 product manuals
                    -> SQS mail and document-ingestion queues
                    -> Multi-AZ ElastiCache Redis (shared API rate limits)
                    -> Chroma service with encrypted EFS persistence

GitHub Actions (OIDC) -> ECR images -> ECS task-definition rollout
```

The API, frontend, and workers run as ECS tasks on an EC2 Auto Scaling Group through an ECS capacity provider. ECS scales the web services by CPU and queue workers from visible SQS backlog; the capacity provider adds EC2 hosts when tasks cannot fit on the current hosts. Instances run in private subnets using the ECS-optimized Amazon Linux 2023 AMI and are managed through Systems Manager. RDS is private, encrypted, backed up, and uses its managed master secret. S3 blocks public access and encrypts uploaded manuals. SQS has long polling and dead-letter queues. Multi-AZ ElastiCache Redis shares rate-limit state across API tasks. CloudWatch keeps service logs.

Chroma is currently a single ECS task backed by EFS so API and worker replicas share persistent embeddings. It is a scaling limit and single-writer dependency; for higher availability and independent vector scaling, move to a managed vector service such as OpenSearch Serverless or another supported vector database. Document ingestion worker max defaults to one to respect Gemini embedding quotas. Set the maximum only after confirming the provider quota supports concurrent requests.

The Terraform creates one NAT gateway for private subnet egress. This lowers initial network cost, but makes internet egress dependent on one AZ. Production HA can use one NAT gateway per AZ or VPC endpoints where available. EC2 instances and ECS tasks have no public IPs. RDS, ElastiCache, the EC2 instances, and NAT gateways are recurring costs; adjust their sizes and minimum counts to match the demo environment and budget.

## Prepare AWS once

1. Create a versioned, encrypted S3 bucket for Terraform state and a DynamoDB lock table (or use S3 lockfile support with a recent Terraform CLI). Keep this bootstrap state bucket outside this stack.
2. Create a Secrets Manager JSON secret with these keys: `JWT_SECRET_KEY`, `GEMINI_API_KEY`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. The SMTP values must be valid for the selected provider; if using SES SMTP, verify the sender/domain and request production sending access.
3. Create a GitHub Actions OIDC role. Limit its trust policy to this repository and the `main` branch/environment. Grant ECR authorization and image upload actions; ECS `DescribeTaskDefinition`, `RegisterTaskDefinition`, `RunTask`, `DescribeTasks`, `DescribeServices`, and `UpdateService`; and `iam:PassRole` for the ECS task execution and application task roles. Scope these permissions to the created repositories, cluster, services, and roles.
4. Set GitHub repository variables: `AWS_REGION`, `ECS_CLUSTER`, `ECS_CAPACITY_PROVIDER`, `ECR_API_REPOSITORY`, `ECR_FRONTEND_REPOSITORY`, `ECS_PRIVATE_SUBNETS` (comma-separated IDs), and `ECS_TASK_SECURITY_GROUP`. Use the ECR repository **names** from the Terraform `*_repository_name` outputs (not the full registry URL). Add `AWS_DEPLOY_ROLE_ARN` as a GitHub Actions secret.

Do not commit secret values, Terraform state, or `terraform.tfvars` containing secrets.

## Terraform bootstrap

From `infra/terraform`, configure the backend (replace the example bucket/table names):

```sh
terraform init \
  -backend-config="bucket=YOUR_TERRAFORM_STATE_BUCKET" \
  -backend-config="key=servicedesk/production.tfstate" \
  -backend-config="region=ap-south-1" \
  -backend-config="encrypt=true" \
  -backend-config="use_lockfile=true"
```

Create a local `terraform.tfvars` (do not commit it):

```hcl
app_secret_arn = "arn:aws:secretsmanager:ap-south-1:ACCOUNT_ID:secret:servicedesk/production-..."
# Optional HTTPS and DNS automation:
# domain_name    = "service.example.com"
# route53_zone_id = "Z..."
```

First apply the base resources with `create_services = false`. This creates the VPC, RDS, S3, SQS, ECR, IAM, ALB, and task definitions without starting tasks. Build and push bootstrap images to the ECR repository URLs in Terraform outputs, tagged `bootstrap`:

```sh
aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com
docker build -f Dockerfile.api -t ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/servicedesk-production-api:bootstrap .
docker push ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/servicedesk-production-api:bootstrap
docker build -f front-end/Dockerfile --build-arg NEXT_PUBLIC_API_URL=/api -t ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/servicedesk-production-frontend:bootstrap front-end
docker push ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/servicedesk-production-frontend:bootstrap
```

Then set `create_services = true` and apply again. ECS starts the API, frontend, mail worker, document worker, and Chroma on the EC2 capacity provider. Check the ALB output and CloudWatch log groups. Configure the GitHub variables from Terraform outputs, and merge/push to `main` to deploy future commits.

The first GitHub deployment builds immutable SHA-tagged images, registers task definitions, runs `alembic upgrade head` as a one-off EC2-backed ECS task, runs the idempotent role/admin seeder, then updates the four application services and waits for them to become stable. The initial admin credentials come from Secrets Manager environment values and should be changed after first sign-in.

## Existing local uploads and vector data

The AWS stack starts with an empty RDS database, S3 bucket, and Chroma collection. Back up the current database and upload directory before migration. Existing local file paths are not automatically copied into S3; sync the upload directory to the S3 `product-documents/` prefix and migrate the database to the matching `s3://bucket/product-documents/...` paths before switching production traffic. Existing local Chroma embeddings also need a deliberate export/re-ingestion strategy; they are not copied by this deployment setup.

## Local development

Keep using `docker compose up --build` for the local MySQL/Redis/API/frontend stack. Local file storage and the current local vector store remain the default unless S3/SQS settings are provided. The Compose file runs separate Redis-backed mail and document workers.
