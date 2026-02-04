# Azure Production Environment Configuration
terraform {
  required_version = ">= 1.0"
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 3.0"
    }
  }
}

provider "azurerm" {
  features {
    key_vault {
      purge_soft_delete_on_destroy = true
    }
  }
}

module "azure_container_apps_deployment" {
  source = "../../modules/azure-container-apps-deployment"

  azure_location      = var.azure_location
  project_name        = var.project_name
  environment_prefix  = "prod-"
  image_tag          = var.image_tag
  container_image_name = var.container_image_name

  # Production-specific settings
  container_cpu      = var.container_cpu
  container_memory   = var.container_memory
  log_retention_days = var.log_retention_days

  # Container Registry settings (typically use shared ACR in production)
  create_container_registry     = var.create_container_registry
  existing_acr_name            = var.existing_acr_name
  existing_acr_resource_group  = var.existing_acr_resource_group

  # KEDA cron scaling settings (enabled in production)
  enable_cron_scaling  = var.enable_cron_scaling
  cron_timezone       = var.cron_timezone
  cron_start_schedule = var.cron_start_schedule
  cron_end_schedule   = var.cron_end_schedule

  tags = merge(var.tags, {
    Environment = "production"
    Platform    = "azure"
  })
}