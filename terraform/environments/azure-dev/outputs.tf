# Outputs for Azure Development Environment

output "resource_group_name" {
  description = "Name of the created resource group"
  value       = module.azure_container_apps_deployment.resource_group_name
}

output "container_app_name" {
  description = "Name of the Azure Container App"
  value       = module.azure_container_apps_deployment.container_app_name
}

output "container_app_fqdn" {
  description = "Fully qualified domain name of the Container App"
  value       = module.azure_container_apps_deployment.container_app_fqdn
}

output "container_app_environment_name" {
  description = "Name of the Container Apps Environment"
  value       = module.azure_container_apps_deployment.container_app_environment_name
}

output "key_vault_name" {
  description = "Name of the Key Vault"
  value       = module.azure_container_apps_deployment.key_vault_name
}

output "key_vault_uri" {
  description = "URI of the Key Vault"
  value       = module.azure_container_apps_deployment.key_vault_uri
}

output "key_vault_secret_name" {
  description = "Name of the single configuration secret in Key Vault"
  value       = module.azure_container_apps_deployment.key_vault_secret_name
}

output "container_registry_login_server" {
  description = "Login server URL of the Azure Container Registry"
  value       = module.azure_container_apps_deployment.container_registry_login_server
}

output "container_registry_name" {
  description = "Name of the Azure Container Registry"
  value       = module.azure_container_apps_deployment.container_registry_name
}

output "log_analytics_workspace_name" {
  description = "Name of the Log Analytics workspace"
  value       = module.azure_container_apps_deployment.log_analytics_workspace_name
}

output "managed_identity_client_id" {
  description = "Client ID of the user-assigned managed identity"
  value       = module.azure_container_apps_deployment.managed_identity_client_id
}