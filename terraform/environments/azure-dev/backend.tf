# Backend configuration for Azure Development environment
# This file defines where Terraform state will be stored for the Azure development environment
# State is stored in the DEVELOPMENT tenant's storage account

terraform {
  backend "azurerm" {
    # These values are provided via GitHub Actions secrets for DEV environment
    # resource_group_name  = provided via AZURE_DEV_TERRAFORM_STATE_RG secret
    # storage_account_name = provided via AZURE_DEV_TERRAFORM_STATE_SA secret
    # container_name       = "terraform-state"
    # key                  = "trinet/azure/dev/terraform.tfstate"
    # subscription_id      = provided via AZURE_DEV_SUBSCRIPTION_ID secret
    # tenant_id           = provided via AZURE_DEV_CREDENTIALS secret
  }
}