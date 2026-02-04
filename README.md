# Trinet-AD

Multi-cloud containerized application for Trinet Active Directory synchronization with comprehensive CI/CD workflows supporting both AWS Lambda and Azure Functions.

## Overview

This application synchronizes employee data from Trinet HR platform to Azure Active Directory, with automated testing, deployment, and environment-specific configuration management. The application supports deployment to both AWS and Azure cloud platforms.

### Key Features

- **Multi-Cloud Deployment**: Supports both AWS Lambda and Azure Functions with identical functionality
- **Preferred Name Support**: Automatically uses preferred names from Trinet biographical details for Azure AD user creation
- **Comprehensive User Synchronization**: Handles new user creation, profile updates, account enabling/disabling, and termination processing
- **Multi-Environment Support**: Separate development and production environments with independent configurations
- **Secure Configuration**: Environment variables managed through AWS SSM Parameter Store or Azure Key Vault with encryption
- **Smart CI/CD**: Intelligent workflows that deploy to appropriate cloud platforms based on code changes

## Prerequisites

### Common Requirements
- Node.js (version 22 or higher)
- npm (Node Package Manager)
- Docker (for local containerized testing)
- Git with access to the repository

### AWS Deployment
- AWS CLI configured with appropriate permissions
- AWS account with Lambda, ECR, SSM access

### Azure Deployment
- Azure CLI configured with appropriate permissions
- Azure account with Functions, ACR, Key Vault access
- Service principal with **Contributor** + **Key Vault Administrator** roles (required for Terraform)

## Installation

1. Clone the repository or download the source code.
2. Navigate to the project directory:

   ```
   cd trinet
   ```

3. Install the dependencies:

   ```
   npm install
   ```

## 🚀 GitHub Workflow & Branching Strategy

### Branch Structure

- **`master`** - Production branch (deploys to both AWS and Azure production environments)
- **`dev`** - Development branch (deploys to both AWS and Azure development environments)
- **`feature/*`** - Feature branches (created from `dev`)

### Multi-Cloud Automated Workflows

#### Development Deployment (Merge to `dev`)
**AWS Development (Slate Organization)**:
- Deploys to `dev-trinet-processor` AWS Lambda
- Updates SSM parameter `/trinet/dev/config` with `TRINET_AWS_SLATE_DEV` secrets
- No scheduled execution (manual testing)

**Azure Development (SWDS Organization)** (triggered only by Azure-specific file changes):
- Deploys to `dev-trinet-processor` Azure Function App
- Updates Key Vault individual secrets with `TRINET_AZ_SWDS_DEV` configuration
- No scheduled execution (manual testing)

#### Production Deployment (Merge to `master`)
**AWS Production (Slate Organization)**:
- Deploys to `prod-trinet-processor` AWS Lambda
- Updates SSM parameter `/trinet/prod/config` with `TRINET_AWS_SLATE_PROD` secrets
- Daily execution at 6pm EST (22:00 UTC)
- Security scans and GitHub releases

**Azure Production (SWDS Organization)** (triggered only by Azure-specific file changes):
- Deploys to `prod-trinet-processor` Azure Function App
- Updates Key Vault individual secrets with `TRINET_AZ_SWDS_PROD` configuration
- Daily execution at 6pm EST (22:00 UTC) via Logic Apps
- Security scans and GitHub releases

#### Smart Workflow Triggering
- **General code changes**: Only AWS workflows run (default platform)
- **Azure-specific changes**: Both AWS and Azure workflows run
- **Optimized testing**: Shared test suite prevents duplicate test runs

## 👩‍💻 Developer Guide

### Creating Feature Branches

```bash
# Start from latest dev branch
git checkout dev
git pull origin dev

# Create feature branch
git checkout -b feature/your-feature-name

# Make changes, commit, and push
git add .
git commit -m "Your descriptive commit message"
git push origin feature/your-feature-name
```

### Pull Request Process

#### 1. Feature Development (feature → dev)
```bash
# Create PR from feature branch to dev branch
# This triggers:
# - ESLint linting
# - Unit tests
# - Build validation
# - Code review process
```

#### 2. Development Deployment
```bash
# After merge to dev:
# AWS (always runs):
# - Automatic deployment to dev-trinet-processor AWS Lambda
# - Updates SSM parameter with TRINET_DEV configuration
# - Test manually using AWS Lambda console or CLI
# 
# Azure (runs only for Azure-specific changes):
# - Automatic deployment to dev-trinet-processor Azure Function App
# - Updates Key Vault secrets with TRINET_DEV configuration  
# - Test manually using Azure Functions console
```

#### 3. Production Release (dev → master)
```bash
# Create PR from dev branch to master branch
# This triggers:
# - Shared test suite (ESLint, unit tests, build validation)
# - Security vulnerability scanning (both platforms)
# - Container security analysis
# - Code review for production readiness
```

#### 4. Production Deployment
```bash
# After merge to master:
# AWS (always runs):
# - Automatic deployment to prod-trinet-processor AWS Lambda
# - Updates SSM parameter with TRINET_PROD configuration
# - Smoke tests and GitHub release creation
#
# Azure (runs only for Azure-specific changes):
# - Automatic deployment to prod-trinet-processor Azure Function App  
# - Updates Key Vault secrets with TRINET_PROD configuration
# - Smoke tests and GitHub release creation
```

### Local Development

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Run with specific operation
npm run dev -- --op trinet-users

# Test locally (uses .env file)
TRINET_ENV="$(cat .env.local)" npm run dev
```

### Environment Configuration

#### GitHub Secrets Setup
The following secrets must be configured in the GitHub repository:

#### AWS Deployment Secrets (Slate Organization)
- **`AWS_ACCESS_KEY_ID`** - AWS access key for GitHub Actions
- **`AWS_SECRET_ACCESS_KEY`** - AWS secret key for GitHub Actions
- **`TRINET_AWS_SLATE_DEV`** - Slate development environment variables in .env format
- **`TRINET_AWS_SLATE_PROD`** - Slate production environment variables in .env format

#### Azure Deployment Secrets (SWDS Organization)
#### Development Environment Secrets:
- **`AZURE_DEV_CREDENTIALS`** - Service principal JSON for dev tenant (includes subscriptionId)
- **`AZURE_DEV_TERRAFORM_STATE_RG`** - Dev resource group for Terraform state storage
- **`AZURE_DEV_TERRAFORM_STATE_SA`** - Dev storage account for Terraform state

#### Production Environment Secrets:
- **`AZURE_PROD_CREDENTIALS`** - Service principal JSON for prod tenant (includes subscriptionId)
- **`AZURE_PROD_TERRAFORM_STATE_RG`** - Prod resource group for Terraform state storage
- **`AZURE_PROD_TERRAFORM_STATE_SA`** - Prod storage account for Terraform state
- **`TRINET_AZ_SWDS_DEV`** - SWDS development environment variables in .env format
- **`TRINET_AZ_SWDS_PROD`** - SWDS production environment variables in .env format

#### Azure Service Principal Setup

For Terraform to manage Azure Key Vault resources, the service principal requires **both Contributor and Key Vault Administrator roles**:

```bash
# Create service principal with Contributor role
az ad sp create-for-rbac --name "terraform-sp" --role contributor --scopes /subscriptions/{subscription-id}

# Add Key Vault Administrator role (required for Key Vault operations)
az role assignment create --assignee {sp-app-id} --role "Key Vault Administrator" --scope /subscriptions/{subscription-id}
```

The **Contributor role alone is insufficient** because the Terraform configuration manages:
- Key Vault creation (`azurerm_key_vault`)
- Key Vault secrets (`azurerm_key_vault_secret`) 
- Key Vault access policies (`azurerm_key_vault_access_policy`)

**IMPORTANT:** Azure CLI output uses different property names than GitHub Actions expects. Convert the format:

**Azure CLI Output:**
```json
{
  "appId": "00000000-0000-0000-0000-000000000000",
  "displayName": "terraform-sp",
  "password": "your-client-secret-here",
  "tenant": "00000000-0000-0000-0000-000000000000"
}
```

**Required GitHub Secret Format (AZURE_DEV_CREDENTIALS/AZURE_PROD_CREDENTIALS):**
```json
{
  "clientId": "00000000-0000-0000-0000-000000000000",
  "clientSecret": "your-client-secret-here",
  "tenantId": "00000000-0000-0000-0000-000000000000",
  "subscriptionId": "your-subscription-id-here"
}
```

**Property Mapping:**
- `appId` → `clientId`
- `password` → `clientSecret`
- `tenant` → `tenantId`
- Add `subscriptionId` manually

#### Environment Variables Format
Each organization-specific secret should contain .env format content:

```bash
# Example .env content for AWS Slate organization (TRINET_AWS_SLATE_DEV/PROD)
TRINET_API_URL=https://api.trinet.com
TRINET_CLIENT_ID=slate-client-id
TRINET_CLIENT_SECRET=slate-client-secret
TRINET_COMPANY=slate-company-id
AZURE_CLIENT_ID=slate-azure-client-id
AZURE_CLIENT_SECRET=slate-azure-client-secret
AZURE_TENANT_ID=slate-azure-tenant-id
OFFICE_365_DOMAIN=slate.onmicrosoft.com
COMPANY_NAME=Slate Organization
SLACK_URI=https://hooks.slack.com/services/SLATE/SLACK/WEBHOOK
TEAMS_URI=https://outlook.office.com/webhook/SLATE/TEAMS/WEBHOOK

# Example .env content for Azure SWDS organization (TRINET_AZ_SWDS_DEV/PROD)
TRINET_API_URL=https://api.trinet.com
TRINET_CLIENT_ID=swds-client-id
TRINET_CLIENT_SECRET=swds-client-secret
TRINET_COMPANY=swds-company-id
AZURE_CLIENT_ID=swds-azure-client-id
AZURE_CLIENT_SECRET=swds-azure-client-secret
AZURE_TENANT_ID=swds-azure-tenant-id
OFFICE_365_DOMAIN=swds.onmicrosoft.com
COMPANY_NAME=SWDS Organization
SLACK_URI=https://hooks.slack.com/services/SWDS/SLACK/WEBHOOK
TEAMS_URI=https://outlook.office.com/webhook/SWDS/TEAMS/WEBHOOK

# Storage and Usage:
# - AWS: Stored in SSM Parameter Store (single parameter per environment)
# - Azure: Parsed into individual Key Vault secrets (one per variable)
```

## Testing

### Unit Tests

Run the notification logic unit tests to validate the core functionality:

```bash
npm test -- test/notification-logic.test.js
```

This test suite validates:
- Notification logic only fires when changes are detected
- Correct handling of different employee change scenarios
- Payload structure for Slack and Teams notifications
- Edge cases and error handling

### Slack Integration Testing

To test real Slack webhook integration:

1. **Configure Slack Webhook**: Set `SLACK_URI` in your `.env` file:
   ```bash
   SLACK_URI=https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK
   ```

2. **Run Integration Tests**: Execute the manual test utility:
   ```bash
   node test/manual-slack-test.js
   ```

3. **Test Scenarios**: The utility automatically tests:
   - No changes scenario (should skip notifications)
   - New employees notifications
   - All change types (new, modified, enabled, terminated)
   - Special characters in employee names
   - Multiple employees in same category

4. **Verify Results**: Check your Slack channel to confirm notifications were received correctly.

### Available Test Commands

```bash
# Run all tests
npm test

# Run specific test file
npm test -- test/notification-logic.test.js

# Run with coverage
npm run test -- --coverage

# Manual Slack integration test
node test/manual-slack-test.js
```

## 🏗️ Multi-Cloud Architecture & Configuration

### Environment Management

#### AWS Configuration
The application uses **AWS SSM Parameter Store** for secure environment configuration:
- **Development**: `/trinet/dev/config` (populated from `TRINET_DEV` secret)
- **Production**: `/trinet/prod/config` (populated from `TRINET_PROD` secret)
- Configuration loaded via `lib/ssm-config.ts` at Lambda startup

#### Azure Configuration  
The application uses **Azure Key Vault** for secure environment configuration:
- **Development**: Individual secrets prefixed with `dev-` (e.g., `dev-trinet-api-url`)
- **Production**: Individual secrets prefixed with `prod-` (e.g., `prod-trinet-api-url`)
- Configuration loaded via `lib/azure-keyvault-config.ts` at Function startup

### Cloud Platform Comparison

| Feature | AWS Implementation | Azure Implementation |
|---------|-------------------|---------------------|
| **Compute** | Lambda (containerized) | Azure Functions (containerized) |
| **Container Registry** | ECR | Azure Container Registry |
| **Configuration Storage** | SSM Parameter Store | Key Vault (individual secrets) |
| **Scheduling** | EventBridge | Logic Apps |
| **Logging** | CloudWatch | Application Insights |
| **Infrastructure** | Terraform (AWS provider) | Terraform (AzureRM provider) |

### Project Structure

```
trinet-ad/
├── .github/workflows/              # Multi-cloud CI/CD workflows
│   ├── test.yml                   # Shared test suite
│   ├── aws-dev-workflow.yml       # AWS development deployment
│   ├── aws-prod-workflow.yml      # AWS production deployment
│   ├── azure-dev-workflow.yml     # Azure development deployment
│   └── azure-prod-workflow.yml    # Azure production deployment
├── lib/
│   ├── trinetToAD.ts             # Core synchronization logic
│   ├── ssm-config.ts             # AWS SSM Parameter Store integration
│   ├── azure-keyvault-config.ts  # Azure Key Vault integration
│   ├── logger.ts                 # Logging utilities
│   └── utils.ts                  # Helper functions
├── services/
│   ├── msal.ts                   # Azure AD integration
│   ├── trinet.ts                 # Trinet API client
│   └── notifications.ts          # Slack/Teams notifications
├── terraform/                     # Multi-cloud Infrastructure as Code
│   ├── environments/             # Environment-specific configs
│   │   ├── dev/                 # AWS development infrastructure
│   │   ├── prod/                # AWS production infrastructure
│   │   ├── azure-dev/           # Azure development infrastructure
│   │   └── azure-prod/          # Azure production infrastructure
│   └── modules/
│       ├── lambda-deployment/    # AWS Lambda terraform module
│       └── azure-function-deployment/ # Azure Functions terraform module
├── scripts/
│   ├── deploy-azure.sh          # Azure deployment script
│   ├── update-azure-secrets.sh  # Azure Key Vault management
│   └── azure-keyvault-helper.js # Azure secrets utility
├── types/
│   ├── trinet.ts                # Trinet data types
│   └── activeDirectory.ts       # Azure AD data types
├── test/
│   ├── cases/                   # Test cases
│   ├── manual-slack-test.js     # Slack integration testing
│   └── notification-logic.test.js # Unit tests
├── docs/
│   └── AZURE_SETUP.md          # Azure setup guide
├── index.ts                     # Application entry point
├── lambda-handler.ts            # AWS Lambda entry point
├── azure-handler.ts             # Azure Functions entry point
├── Dockerfile.lambda            # AWS Lambda container definition
├── Dockerfile.azure             # Azure Functions container definition
├── CONTAINERIZATION.md          # Container documentation
├── WORKFLOW.md                  # Application workflow documentation
└── README.md                    # This documentation
```

### Multi-Cloud Terraform Infrastructure

The infrastructure uses a modular approach with cloud platform and environment separation:

#### AWS Infrastructure
- **AWS Module**: `terraform/modules/lambda-deployment/`
  - Lambda function with SSM parameter access
  - ECR repository with lifecycle policies
  - IAM roles with least-privilege permissions
  - CloudWatch logging with configurable retention
  - EventBridge scheduling (production only)

- **AWS Environments**: `terraform/environments/{dev,prod}/`
  - Environment-specific variables and configuration
  - Separate SSM parameters for each environment
  - Different resource naming (dev- vs prod- prefixes)

#### Azure Infrastructure
- **Azure Module**: `terraform/modules/azure-function-deployment/`
  - Azure Functions with Key Vault integration
  - Azure Container Registry with lifecycle policies
  - Managed identity with least-privilege permissions
  - Application Insights logging
  - Logic Apps scheduling (production only)

- **Azure Environments**: `terraform/environments/{azure-dev,azure-prod}/`
  - Environment-specific variables and configuration
  - Individual Key Vault secrets for each environment
  - Different resource naming (dev- vs prod- prefixes)

#### Quick Setup

```bash
# AWS Deployment
cd terraform/environments/dev && terraform init && terraform apply
cd terraform/environments/prod && terraform init && terraform apply

# Azure Deployment  
cd terraform/environments/azure-dev && terraform init && terraform apply
cd terraform/environments/azure-prod && terraform init && terraform apply

# Manual Azure deployment (alternative)
./scripts/deploy-azure.sh --environment dev --subscription <subscription-id>
```

## 📖 Additional Documentation

- **[WORKFLOW.md](WORKFLOW.md)** - Detailed application workflow documentation covering Trinet to Azure AD synchronization process
- **[CONTAINERIZATION.md](CONTAINERIZATION.md)** - Complete containerization and Docker setup guide  
- **[docs/AZURE_SETUP.md](docs/AZURE_SETUP.md)** - Comprehensive Azure setup guide with service principal configuration
- **[terraform/README.md](terraform/README.md)** - Infrastructure deployment and management documentation

### Quick Reference

| Task | AWS Command | Azure Command |
|------|-------------|---------------|
| **Deploy Dev** | Merge to `dev` branch | Merge Azure files to `dev` branch |
| **Deploy Prod** | Merge to `master` branch | Merge Azure files to `master` branch |
| **Manual Deploy** | Use AWS CLI + Terraform | `./scripts/deploy-azure.sh` |
| **Update Secrets** | AWS Console or CLI | `./scripts/update-azure-secrets.sh` |
| **View Logs** | CloudWatch Console | Application Insights |
| **Test Function** | AWS Lambda Console | Azure Functions Console |

### Platform Selection Guide

**Choose AWS when:**
- Primary platform for your organization
- Existing AWS infrastructure and expertise  
- Cost optimization with Lambda's pricing model

**Choose Azure when:**
- Microsoft-centric environment
- Enhanced integration with Azure AD/Office 365
- Preferred Azure developer tooling

**Use Both when:**
- Multi-cloud strategy for redundancy
- Different environments in different clouds
- Platform comparison and evaluation

## License

This project is licensed under the MIT License.