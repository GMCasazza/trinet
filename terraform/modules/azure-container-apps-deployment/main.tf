# Azure Container Apps Deployment Module
# This module creates all resources needed for the Trinet Container Apps deployment

terraform {
  required_version = ">= 1.0"
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 3.0"
    }
  }
}

# Data sources
data "azurerm_client_config" "current" {}

# Register required resource providers
resource "azurerm_resource_provider_registration" "container_apps" {
  name = "Microsoft.App"
}

# Resource Group
resource "azurerm_resource_group" "trinet" {
  name     = "${var.environment_prefix}${var.project_name}-rg"
  location = var.azure_location
  tags     = var.tags
}

# Azure Container Registry
resource "azurerm_container_registry" "trinet_acr" {
  count               = var.create_container_registry ? 1 : 0
  name                = "${replace(var.environment_prefix, "-", "")}${var.project_name}acr"
  resource_group_name = azurerm_resource_group.trinet.name
  location           = azurerm_resource_group.trinet.location
  sku                = "Basic"
  admin_enabled      = true
  tags               = var.tags
}

# Data source for existing ACR (if not creating new one)
data "azurerm_container_registry" "existing_acr" {
  count               = var.create_container_registry ? 0 : 1
  name                = var.existing_acr_name
  resource_group_name = var.existing_acr_resource_group
}

locals {
  acr_login_server = var.create_container_registry ? azurerm_container_registry.trinet_acr[0].login_server : data.azurerm_container_registry.existing_acr[0].login_server
  acr_username     = var.create_container_registry ? azurerm_container_registry.trinet_acr[0].admin_username : data.azurerm_container_registry.existing_acr[0].admin_username
  acr_password     = var.create_container_registry ? azurerm_container_registry.trinet_acr[0].admin_password : data.azurerm_container_registry.existing_acr[0].admin_password
}

# Key Vault for storing secrets
resource "azurerm_key_vault" "trinet_kv" {
  name                = "${var.environment_prefix}${var.project_name}-kv"
  location           = azurerm_resource_group.trinet.location
  resource_group_name = azurerm_resource_group.trinet.name
  tenant_id          = data.azurerm_client_config.current.tenant_id
  sku_name           = "standard"

  access_policy {
    tenant_id = data.azurerm_client_config.current.tenant_id
    object_id = data.azurerm_client_config.current.object_id

    secret_permissions = [
      "Get",
      "List",
      "Set",
      "Delete",
      "Backup",
      "Restore",
      "Recover",
      "Purge"
    ]
  }

  tags = var.tags
}

# Single Key Vault secret for all configuration
locals {
  environment_name = replace(var.environment_prefix, "-", "")
}

# Create single configuration secret
resource "azurerm_key_vault_secret" "config" {
  name         = "${local.environment_name}-config"
  value        = "# Configuration placeholder - will be updated by CI/CD\n# This secret contains all environment variables in KEY=VALUE format"
  key_vault_id = azurerm_key_vault.trinet_kv.id

  tags = merge(var.tags, {
    Environment = local.environment_name
    Purpose     = "Container App Configuration"
    SecretType  = "Environment Configuration"
  })

  # Prevent Terraform from overwriting values set by GitHub Actions or deployment scripts
  lifecycle {
    ignore_changes = [value]
  }
}

# Log Analytics Workspace for Container Apps
resource "azurerm_log_analytics_workspace" "container_apps" {
  name                = "${var.environment_prefix}${var.project_name}-logs"
  location           = azurerm_resource_group.trinet.location
  resource_group_name = azurerm_resource_group.trinet.name
  sku                = "PerGB2018"
  retention_in_days  = var.log_retention_days
  tags               = var.tags
}

# Container Apps Environment
resource "azurerm_container_app_environment" "trinet" {
  name                       = "${var.environment_prefix}${var.project_name}-env"
  location                  = azurerm_resource_group.trinet.location
  resource_group_name       = azurerm_resource_group.trinet.name
  log_analytics_workspace_id = azurerm_log_analytics_workspace.container_apps.id
  tags                      = var.tags

  depends_on = [
    azurerm_resource_provider_registration.container_apps,
    azurerm_log_analytics_workspace.container_apps
  ]
}

# User Assigned Managed Identity for Container App
resource "azurerm_user_assigned_identity" "container_app" {
  name                = "${var.environment_prefix}${var.project_name}-identity"
  location           = azurerm_resource_group.trinet.location
  resource_group_name = azurerm_resource_group.trinet.name
  tags               = var.tags
}

# Key Vault access policy for Container App managed identity
resource "azurerm_key_vault_access_policy" "container_app_access" {
  key_vault_id = azurerm_key_vault.trinet_kv.id
  tenant_id    = azurerm_user_assigned_identity.container_app.tenant_id
  object_id    = azurerm_user_assigned_identity.container_app.principal_id

  secret_permissions = [
    "Get",
    "List"
  ]
}

# Container App with KEDA cron scaling
resource "azurerm_container_app" "trinet_processor" {
  name                         = "${var.environment_prefix}${var.project_name}-processor"
  container_app_environment_id = azurerm_container_app_environment.trinet.id
  resource_group_name          = azurerm_resource_group.trinet.name
  revision_mode               = "Single"

  # User assigned managed identity
  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.container_app.id]
  }

  # Container configuration
  template {
    min_replicas = 0
    max_replicas = 1

    container {
      name   = "trinet-processor"
      image  = "mcr.microsoft.com/hello-world:latest"  # Placeholder - will be updated by CI/CD
      cpu    = var.container_cpu
      memory = var.container_memory

      # Environment variables for Key Vault integration
      env {
        name  = "KEY_VAULT_URL"
        value = azurerm_key_vault.trinet_kv.vault_uri
      }

      env {
        name  = "KEY_VAULT_SECRET_NAME"
        value = azurerm_key_vault_secret.config.name
      }

      env {
        name  = "ENVIRONMENT"
        value = local.environment_name
      }

      env {
        name  = "DEBUG"
        value = "true"
      }

      env {
        name  = "AZURE_CLIENT_ID"
        value = azurerm_user_assigned_identity.container_app.client_id
      }
    }

    # KEDA cron scaling rule
    dynamic "custom_scale_rule" {
      for_each = var.enable_cron_scaling ? [1] : []
      content {
        name             = "cron-scale"
        custom_rule_type = "cron"
        metadata = {
          timezone        = var.cron_timezone
          start           = var.cron_start_schedule
          end             = var.cron_end_schedule
          desiredReplicas = "1"
        }
      }
    }
  }

  # Registry credentials
  registry {
    server               = local.acr_login_server
    username             = local.acr_username
    password_secret_name = "registry-password"
  }

  # Secret for registry password
  secret {
    name  = "registry-password"
    value = local.acr_password
  }

  tags = var.tags

  # Prevent unnecessary updates when ACR passwords rotate and CI/CD updates image
  lifecycle {
    ignore_changes = [
      secret,
      registry,
      template  # Allow CI/CD to update the container template (including image)
    ]
  }

  # Ensure the managed identity has Key Vault access and environment is provisioned
  depends_on = [
    azurerm_key_vault_access_policy.container_app_access,
    azurerm_container_app_environment.trinet
  ]
}