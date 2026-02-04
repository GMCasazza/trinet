# Outputs for Azure Container Apps Deployment Module

output "resource_group_name" {
  description = "Name of the created resource group"
  value       = azurerm_resource_group.trinet.name
}

output "resource_group_id" {
  description = "ID of the created resource group"
  value       = azurerm_resource_group.trinet.id
}

output "container_app_name" {
  description = "Name of the Azure Container App"
  value       = azurerm_container_app.trinet_processor.name
}

output "container_app_id" {
  description = "ID of the Azure Container App"
  value       = azurerm_container_app.trinet_processor.id
}

output "container_app_fqdn" {
  description = "Fully qualified domain name of the Container App"
  value       = azurerm_container_app.trinet_processor.latest_revision_fqdn
}

output "container_app_environment_id" {
  description = "ID of the Container Apps Environment"
  value       = azurerm_container_app_environment.trinet.id
}

output "container_app_environment_name" {
  description = "Name of the Container Apps Environment"
  value       = azurerm_container_app_environment.trinet.name
}

output "managed_identity_id" {
  description = "ID of the user-assigned managed identity"
  value       = azurerm_user_assigned_identity.container_app.id
}

output "managed_identity_principal_id" {
  description = "Principal ID of the user-assigned managed identity"
  value       = azurerm_user_assigned_identity.container_app.principal_id
}

output "managed_identity_client_id" {
  description = "Client ID of the user-assigned managed identity"
  value       = azurerm_user_assigned_identity.container_app.client_id
}

output "key_vault_name" {
  description = "Name of the Key Vault"
  value       = azurerm_key_vault.trinet_kv.name
}

output "key_vault_id" {
  description = "ID of the Key Vault"
  value       = azurerm_key_vault.trinet_kv.id
}

output "key_vault_uri" {
  description = "URI of the Key Vault"
  value       = azurerm_key_vault.trinet_kv.vault_uri
}

output "key_vault_secret_name" {
  description = "Name of the single configuration secret in Key Vault"
  value       = azurerm_key_vault_secret.config.name
}

output "container_registry_login_server" {
  description = "Login server URL of the Azure Container Registry"
  value       = var.create_container_registry ? azurerm_container_registry.trinet_acr[0].login_server : data.azurerm_container_registry.existing_acr[0].login_server
}

output "container_registry_name" {
  description = "Name of the Azure Container Registry"
  value       = var.create_container_registry ? azurerm_container_registry.trinet_acr[0].name : data.azurerm_container_registry.existing_acr[0].name
}

output "container_registry_admin_username" {
  description = "Admin username for the Azure Container Registry"
  value       = var.create_container_registry ? azurerm_container_registry.trinet_acr[0].admin_username : data.azurerm_container_registry.existing_acr[0].admin_username
  sensitive   = true
}

output "container_registry_admin_password" {
  description = "Admin password for the Azure Container Registry"
  value       = var.create_container_registry ? azurerm_container_registry.trinet_acr[0].admin_password : data.azurerm_container_registry.existing_acr[0].admin_password
  sensitive   = true
}

output "log_analytics_workspace_name" {
  description = "Name of the Log Analytics workspace"
  value       = azurerm_log_analytics_workspace.container_apps.name
}

output "log_analytics_workspace_id" {
  description = "ID of the Log Analytics workspace"
  value       = azurerm_log_analytics_workspace.container_apps.id
}

output "log_analytics_workspace_primary_shared_key" {
  description = "Primary shared key for the Log Analytics workspace"
  value       = azurerm_log_analytics_workspace.container_apps.primary_shared_key
  sensitive   = true
}