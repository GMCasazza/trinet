# Azure Setup Guide

This guide explains how to set up Azure resources and GitHub secrets for the Trinet Azure deployment.

## Prerequisites

- Azure CLI installed and configured
- Azure subscription with appropriate permissions
- GitHub repository with Actions enabled

## 1. Create Azure Service Principal

Create a service principal for GitHub Actions to deploy to Azure:

```bash
# Create service principal with contributor role for the subscription
az ad sp create-for-rbac --name "github-actions-trinet" \
  --role contributor \
  --scopes /subscriptions/<your-subscription-id> \
  --sdk-auth

# Or for specific resource group (more secure)
az ad sp create-for-rbac --name "github-actions-trinet" \
  --role contributor \
  --scopes /subscriptions/<your-subscription-id>/resourceGroups/<your-resource-group> \
  --sdk-auth
```

This will output JSON similar to:
```json
{
  "clientId": "12345678-1234-1234-1234-123456789abc",
  "clientSecret": "your-client-secret-here",
  "subscriptionId": "87654321-4321-4321-4321-cba987654321", 
  "tenantId": "11111111-2222-3333-4444-555555555555"
}
```

## 2. Set Up Terraform Backend Storage

Create storage account for Terraform state:

```bash
# Set variables
RESOURCE_GROUP_NAME="terraform-state-rg"
STORAGE_ACCOUNT_NAME="terraformstate$(openssl rand -hex 3)"
CONTAINER_NAME="terraform-state"
LOCATION="East US"

# Create resource group
az group create --name $RESOURCE_GROUP_NAME --location "$LOCATION"

# Create storage account
az storage account create \
  --resource-group $RESOURCE_GROUP_NAME \
  --name $STORAGE_ACCOUNT_NAME \
  --sku Standard_LRS \
  --encryption-services blob

# Create container
az storage container create \
  --name $CONTAINER_NAME \
  --account-name $STORAGE_ACCOUNT_NAME
```

## 3. Configure GitHub Secrets

In your GitHub repository, go to **Settings** > **Secrets and variables** > **Actions** and add these secrets:

### Required Secrets

| Secret Name | Description | Example Value |
|-------------|-------------|---------------|
| `AZURE_CREDENTIALS` | Service principal JSON (from step 1) | `{"clientId":"...","clientSecret":"...","subscriptionId":"...","tenantId":"..."}` |
| `AZURE_SUBSCRIPTION_ID` | Your Azure subscription ID | `87654321-4321-4321-4321-cba987654321` |
| `AZURE_TERRAFORM_STATE_RG` | Resource group for Terraform state storage | `terraform-state-rg` |
| `AZURE_TERRAFORM_STATE_SA` | Storage account name for Terraform state | `terraformstateabc123` |

### Environment Configuration Secrets

| Secret Name | Description | Format |
|-------------|-------------|---------|
| `TRINET_AZ_SWDS_DEV` | SWDS development environment variables | `.env` format (see below) |
| `TRINET_AZ_SWDS_PROD` | SWDS production environment variables | `.env` format (see below) |

### Optional Secrets (for shared resources)

| Secret Name | Description | When to Use |
|-------------|-------------|-------------|
| `AZURE_SHARED_ACR_NAME` | Shared Azure Container Registry name | When using existing ACR for production |
| `AZURE_SHARED_ACR_RG` | Resource group containing shared ACR | When using existing ACR for production |

## 4. Environment Variables Format

The `TRINET_AZ_SWDS_DEV` and `TRINET_AZ_SWDS_PROD` secrets should contain configuration in `.env` format for the SWDS organization:

```bash
# Trinet API Configuration
TRINET_API_URL=https://api.trinet.com
TRINET_CLIENT_ID=your-trinet-client-id
TRINET_CLIENT_SECRET=your-trinet-client-secret
TRINET_COMPANY=your-company-id

# Azure AD Configuration
AZURE_CLIENT_ID=your-azure-ad-app-id
AZURE_CLIENT_SECRET=your-azure-ad-app-secret
AZURE_TENANT_ID=your-azure-tenant-id
OFFICE_365_DOMAIN=yourcompany.onmicrosoft.com

# Company Configuration
COMPANY_NAME=Your Company Name
DEFAULT_PASS=default-password-for-new-users

# Notification Configuration (optional)
SLACK_URI=https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK
TEAMS_URI=https://outlook.office.com/webhook/YOUR/TEAMS/WEBHOOK
SEND_EMAIL_ADDRESS=notifications@yourcompany.com
IT_SUPPORT_EMAIL=it-support@yourcompany.com

# Optional Configuration
DISABLE_NOTIFICATIONS=false
TEST_TO_EMAIL_ADDRESS=test@yourcompany.com
```

## 5. Service Principal Permissions

The service principal needs the following Azure permissions:

### Subscription Level Permissions
- **Contributor**: To create and manage resources
- **User Access Administrator**: To assign managed identities

### Specific Resource Permissions
- **Key Vault Secrets Officer**: To manage Key Vault secrets
- **AcrPush**: To push images to Azure Container Registry

```bash
# Grant additional permissions if needed
az role assignment create \
  --assignee <service-principal-client-id> \
  --role "Key Vault Secrets Officer" \
  --scope /subscriptions/<subscription-id>

az role assignment create \
  --assignee <service-principal-client-id> \
  --role "AcrPush" \
  --scope /subscriptions/<subscription-id>
```

## 6. Verify Setup

Test the configuration:

```bash
# Test Azure login with service principal
az login --service-principal \
  --username <client-id> \
  --password <client-secret> \
  --tenant <tenant-id>

# Test access to subscription
az account show

# Test Terraform backend access
az storage blob list \
  --container-name terraform-state \
  --account-name <storage-account-name>
```

## 7. Deploy Infrastructure

Once secrets are configured, you can deploy:

```bash
# Manual deployment using scripts
./scripts/deploy-azure.sh \
  --environment dev \
  --subscription <subscription-id>

# Or trigger via GitHub Actions by pushing to dev/master branches
git push origin dev      # Deploys to Azure development
git push origin master   # Deploys to Azure production
```

## Troubleshooting

### Common Issues

1. **Service Principal Permissions**: Ensure the SP has Contributor role and appropriate resource permissions
2. **Storage Account Access**: Verify the storage account exists and is accessible
3. **Key Vault Access**: The Function App managed identity needs access to Key Vault secrets
4. **Container Registry**: Ensure ACR admin user is enabled for GitHub Actions access

### Useful Commands

```bash
# Check service principal permissions
az role assignment list --assignee <client-id>

# Test Key Vault access
az keyvault secret list --vault-name <key-vault-name>

# Check Function App status
az functionapp show --name <function-app-name> --resource-group <resource-group>

# View Function App logs
az functionapp log tail --name <function-app-name> --resource-group <resource-group>
```

## Security Best Practices

1. **Limit Service Principal Scope**: Use resource group scope instead of subscription scope when possible
2. **Regular Secret Rotation**: Rotate service principal secrets regularly
3. **Separate Environments**: Use different service principals for dev and prod if possible
4. **Monitor Access**: Enable Azure AD sign-in logs to monitor service principal usage
5. **Key Vault Access Policies**: Use least privilege access for Key Vault secrets