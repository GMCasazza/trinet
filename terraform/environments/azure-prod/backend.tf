# Backend configuration for Azure Production environment
# This file defines where Terraform state will be stored for the Azure production environment
# State is stored in the PRODUCTION tenant's storage account

terraform {
  backend "azurerm" {
    # These values are provided via GitHub Actions secrets for PROD environment
    # resource_group_name  = provided via AZURE_PROD_TERRAFORM_STATE_RG secret
    # storage_account_name = provided via AZURE_PROD_TERRAFORM_STATE_SA secret
    # container_name       = "terraform-state"
    # key                  = "trinet/azure/prod/terraform.tfstate"
    # subscription_id      = provided via AZURE_PROD_SUBSCRIPTION_ID secret
    # tenant_id           = provided via AZURE_PROD_CREDENTIALS secret
  }
}