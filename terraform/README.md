# Trinet Terraform Infrastructure

This directory contains the Terraform infrastructure configuration for the Trinet project, organized with separate environments, reusable modules, and **AWS SSM Parameter Store** for secure environment configuration.

## ⚠️ BREAKING CHANGE: SSM Parameter Store Configuration

**Lambda environment variables have been replaced with AWS SSM Parameter Store** for improved security and configuration management. Environment variables are now loaded dynamically at runtime from encrypted SSM parameters.

## Multi-Environment Structure

This infrastructure supports both development and production environments with proper separation, SSM-based configuration, and full CI/CD integration.

## Structure

```
terraform/
├── environments/          # Environment-specific configurations
│   ├── dev/              # Development environment (dev- prefix)
│   │   ├── main.tf       # Dev environment configuration
│   │   ├── variables.tf  # Dev-specific variables
│   │   ├── outputs.tf    # Dev environment outputs
│   │   ├── backend.tf    # Dev backend configuration
│   │   └── terraform.tfvars.example
│   └── prod/             # Production environment (prod- prefix)
│       ├── main.tf       # Prod environment configuration
│       ├── variables.tf  # Prod-specific variables
│       ├── outputs.tf    # Prod environment outputs
│       ├── backend.tf    # Prod backend configuration
│       └── terraform.tfvars.example
├── modules/              # Reusable Terraform modules
│   └── lambda-deployment/
│       ├── main.tf       # Lambda deployment module
│       ├── variables.tf  # Module variables
│       └── outputs.tf    # Module outputs
├── main.tf              # Legacy configuration (prod- prefixed)
├── variables.tf         # Legacy variables
├── outputs.tf           # Legacy outputs
├── backend.tf           # Legacy backend
└── README.md           # This file
```

## CI/CD Workflow

### Development Workflow
- **PR to dev branch** → Triggers ESLint, unit tests, and build validation
- **Merge to dev branch** → Runs tests → Builds and deploys to `dev-trinet-processor` Lambda → Updates SSM parameter with TRINET_AWS_SLATE_DEV

### Production Workflow  
- **PR to master branch** → Triggers ESLint, unit tests, build validation, security vulnerability scanning, and container security analysis
- **Merge to master branch** → Runs all tests and security scans → Builds and deploys to `prod-trinet-processor` Lambda → Updates SSM parameter with TRINET_AWS_SLATE_PROD → Creates GitHub release

## Legacy Configuration (Backward Compatibility)

The root-level Terraform files in this directory represent the legacy production configuration with `prod-` prefixes.

## Architecture

- **Lambda Function**: Runs the containerized Trinet application with SSM configuration loading
- **SSM Parameter Store**: Encrypted storage for environment-specific configuration (Slate organization)
  - `/trinet/dev/config` - Development environment variables (from TRINET_AWS_SLATE_DEV)
  - `/trinet/prod/config` - Production environment variables (from TRINET_AWS_SLATE_PROD)
- **ECR Integration**: Uses container images from the ECR repository
- **ECR Lifecycle Policy**: Automatically cleans up untagged and old images
- **IAM Roles**: Enhanced permissions for SSM parameter access and KMS decryption
- **CloudWatch Logs**: Centralized logging with configurable retention
- **EventBridge Scheduling**: Production runs daily at 6pm EST, development is manual

## Prerequisites

1. **AWS CLI** configured with appropriate permissions
2. **Terraform** >= 1.0 installed
3. **ECR Repository** with pushed container images
4. **Proper IAM permissions** for creating Lambda functions, IAM roles, and CloudWatch logs

## Quick Start

### Environment-Specific Deployment

#### Development Environment
```bash
# 1. Setup backend (one-time)
./scripts/setup-terraform-backend.sh

# 2. Deploy development infrastructure
cd terraform/environments/dev
terraform init
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars as needed
terraform plan
terraform apply

# 3. Update SSM parameter with development configuration
aws ssm put-parameter \
  --name "/trinet/dev/config" \
  --value "$(cat .env.dev)" \
  --type "SecureString" \
  --overwrite
```

#### Production Environment
```bash
# 1. Deploy production infrastructure
cd terraform/environments/prod
terraform init
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars as needed
terraform plan
terraform apply

# 2. Update SSM parameter with production configuration
aws ssm put-parameter \
  --name "/trinet/prod/config" \
  --value "$(cat .env.prod)" \
  --type "SecureString" \
  --overwrite
```

### Legacy Deployment (Root Configuration)
```bash
# For existing prod- prefixed resources
cd terraform/
terraform init
cp terraform.tfvars.example terraform.tfvars
terraform apply
```

## Remote State Backend

This project uses S3 for Terraform remote state storage with DynamoDB for state locking:

- **S3 Bucket**: `tf-949670100624-us-east-1`
- **DynamoDB Table**: `tf-949670100624-us-east-1-locks`
- **State Key**: `terraform.tfstate`
- **Region**: `us-east-1`
- **Encryption**: Enabled (AES256)
- **Versioning**: Enabled for state history

## Configuration

### Key Variables

| Variable | Description | Default | Environment |
|----------|-------------|---------|-------------|
| `aws_region` | AWS region for deployment | `us-east-1` | Both |
| `project_name` | Project name for resource naming | `trinet` | Both |
| `ecr_repository_name` | ECR repository name | `trinet` | Both |
| `image_tag` | Docker image tag to deploy | `latest` | Both |
| `lambda_timeout` | Function timeout (seconds) | `900` (15 min) | Both |
| `lambda_memory_size` | Memory allocation (MB) | `1024` | Both |
| `enable_scheduled_execution` | Enable EventBridge scheduling | `false` (dev), `true` (prod) | Environment-specific |
| `schedule_expression` | EventBridge cron expression | `rate(1 hour)` (dev), `cron(0 22 * * ? *)` (prod) | Environment-specific |
| `log_retention_days` | CloudWatch log retention | `7` (dev), `30` (prod) | Environment-specific |
| `ssm_config_value` | SSM parameter initial value | `""` (managed by GitHub Actions) | Both |

### SSM Parameter Configuration

#### SSM Parameter Structure
```bash
# Development parameter: /trinet/dev/config
# Production parameter: /trinet/prod/config
# Both contain environment variables in .env format
```

#### Manual SSM Parameter Management
```bash
# View current parameter
aws ssm get-parameter --name "/trinet/prod/config" --with-decryption

# Update parameter (.env content)
aws ssm put-parameter \
  --name "/trinet/prod/config" \
  --value "$(cat .env.prod)" \
  --type "SecureString" \
  --overwrite

# View parameter content
aws ssm get-parameter --name "/trinet/prod/config" --with-decryption --query 'Parameter.Value' --output text
```

### ECR Lifecycle Policy

The Terraform configuration automatically creates an ECR lifecycle policy with the following rules:

1. **Delete Untagged Images**: Removes untagged images after 1 day
2. **Keep Latest 10 Tagged Images**: Retains only the most recent 10 versioned images (v*)
3. **Keep Latest Tag**: Maintains only 1 "latest" tag

This policy helps manage ECR storage costs by automatically cleaning up old and unused container images.

### ECR Repository Import

For existing AWS accounts where the ECR repository already exists, import it into Terraform state:

```bash
# Import existing ECR repository (one-time setup)
terraform import aws_ecr_repository.trinet trinet
```

For new AWS accounts, you'll need to:

1. **Create ECR repository manually first:**
   ```bash
   aws ecr create-repository --repository-name trinet --region us-east-1
   ```

2. **Build and push initial container image:**
   ```bash
   # Build and push your container image
   docker build -f Dockerfile.lambda -t trinet-lambda .
   aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin 949670100624.dkr.ecr.us-east-1.amazonaws.com
   docker tag trinet-lambda:latest 949670100624.dkr.ecr.us-east-1.amazonaws.com/trinet:latest
   docker push 949670100624.dkr.ecr.us-east-1.amazonaws.com/trinet:latest
   ```

3. **Then run Terraform to create Lambda and lifecycle policy:**
   ```bash
   terraform apply
   ```

This sequence ensures the ECR repository exists with images before Lambda function creation.

## Manual Operations

### Deploy Environment Infrastructure
```bash
# Development environment
cd terraform/environments/dev
terraform init
terraform plan -var="image_tag=dev-$(git rev-parse --short HEAD)"
terraform apply

# Production environment
cd terraform/environments/prod
terraform init
terraform plan -var="image_tag=prod-$(git rev-parse --short HEAD)"
terraform apply
```

### Update Lambda Function with New Image
```bash
# Development
cd terraform/environments/dev
terraform apply -var="image_tag=dev-v2024.0724.1500"

# Production
cd terraform/environments/prod
terraform apply -var="image_tag=prod-v2024.0724.1500"
```

### Invoke Lambda Functions
```bash
# Development Lambda
aws lambda invoke \
  --function-name dev-trinet-processor \
  --region us-east-1 \
  dev-output.json

# Production Lambda
aws lambda invoke \
  --function-name prod-trinet-processor \
  --region us-east-1 \
  prod-output.json

# Using environment variables
FUNCTION_NAME=dev-trinet-processor ./scripts/invoke-lambda.sh
FUNCTION_NAME=prod-trinet-processor ./scripts/invoke-lambda.sh
```

### SSM Parameter Management
```bash
# Update development configuration
aws ssm put-parameter \
  --name "/trinet/dev/config" \
  --value "$(cat .env.dev)" \
  --type "SecureString" \
  --overwrite

# Update production configuration
aws ssm put-parameter \
  --name "/trinet/prod/config" \
  --value "$(cat .env.prod)" \
  --type "SecureString" \
  --overwrite

# View current configuration
aws ssm get-parameter \
  --name "/trinet/prod/config" \
  --with-decryption \
  --query 'Parameter.Value' \
  --output text
```

### View Logs
```bash
# Development Lambda logs
aws logs describe-log-streams \
  --log-group-name "/aws/lambda/dev-trinet-processor" \
  --region us-east-1

aws logs get-log-events \
  --log-group-name "/aws/lambda/dev-trinet-processor" \
  --log-stream-name "STREAM_NAME" \
  --region us-east-1

# Production Lambda logs
aws logs describe-log-streams \
  --log-group-name "/aws/lambda/prod-trinet-processor" \
  --region us-east-1

# Filter recent events
aws logs filter-log-events \
  --log-group-name "/aws/lambda/prod-trinet-processor" \
  --start-time $(date -d '1 hour ago' +%s)000
```

## Security Considerations

- **IAM Least Privilege**: Lambda execution role has minimal required permissions
- **Secrets Management**: Sensitive data should use AWS Secrets Manager
- **VPC Configuration**: Optional VPC deployment for network isolation
- **Log Retention**: CloudWatch logs automatically expire after configured period

## Troubleshooting

### Common Issues

1. **ECR Repository Not Found**
   - Ensure the ECR repository exists and contains images
   - Verify repository name matches `ecr_repository_name` variable

2. **Lambda Function Creation Failed**
   - Check IAM permissions for Lambda service
   - Verify image exists in ECR with specified tag

3. **Function Invocation Timeout**
   - Increase `lambda_timeout` variable
   - Check application logs for performance issues

4. **Permission Denied Errors**
   - Review IAM role policies
   - Check AWS service permissions

### Useful Commands

```bash
# Check Lambda function status
aws lambda get-function --function-name trinet-processor

# View recent logs
aws logs filter-log-events \
  --log-group-name "/aws/lambda/trinet-processor" \
  --start-time $(date -d '1 hour ago' +%s)000

# Update function configuration
aws lambda update-function-configuration \
  --function-name trinet-processor \
  --timeout 600 \
  --memory-size 2048
```

## CI/CD Integration

The Lambda deployment is integrated into the GitHub Actions workflow:

1. **Container Build** → ECR push with semantic versioning
2. **Lambda Deploy** → Terraform updates function with new image
3. **Deployment Test** → Verify function is accessible and properly configured

The deployment uses the generated semantic version tag from the container build step.