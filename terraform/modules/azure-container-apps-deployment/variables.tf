# Variables for Azure Container Apps Deployment Module

variable "azure_location" {
  description = "The Azure location where resources will be created"
  type        = string
  default     = "East US"
}

variable "project_name" {
  description = "Name of the project"
  type        = string
  default     = "trinet"
}

variable "environment_prefix" {
  description = "Environment prefix (e.g., 'dev-', 'prod-')"
  type        = string
}

variable "image_tag" {
  description = "Container image tag to deploy"
  type        = string
  default     = "latest"
}

variable "container_image_name" {
  description = "Container image name"
  type        = string
  default     = "trinet"
}

variable "create_container_registry" {
  description = "Whether to create a new Azure Container Registry"
  type        = bool
  default     = true
}

variable "existing_acr_name" {
  description = "Name of existing Azure Container Registry (if create_container_registry is false)"
  type        = string
  default     = ""
}

variable "existing_acr_resource_group" {
  description = "Resource group of existing Azure Container Registry (if create_container_registry is false)"
  type        = string
  default     = ""
}

variable "container_cpu" {
  description = "CPU allocation for the container (in cores)"
  type        = number
  default     = 0.25
  validation {
    condition = contains([0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0], var.container_cpu)
    error_message = "Container CPU must be one of: 0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0."
  }
}

variable "container_memory" {
  description = "Memory allocation for the container (e.g., '0.5Gi', '1Gi')"
  type        = string
  default     = "0.5Gi"
  validation {
    condition = can(regex("^[0-9]+(\\.[0-9]+)?Gi$", var.container_memory))
    error_message = "Container memory must be in format like '0.5Gi' or '1Gi'."
  }
}

variable "log_retention_days" {
  description = "Number of days to retain logs in Log Analytics"
  type        = number
  default     = 30
  validation {
    condition = contains([30, 31, 60, 90, 120, 180, 270, 365, 550, 730], var.log_retention_days)
    error_message = "Log retention days must be one of: 30, 31, 60, 90, 120, 180, 270, 365, 550, 730."
  }
}

variable "enable_cron_scaling" {
  description = "Whether to enable KEDA cron-based scaling"
  type        = bool
  default     = true
}

variable "cron_timezone" {
  description = "Timezone for cron scaling (e.g., 'America/New_York', 'UTC')"
  type        = string
  default     = "UTC"
}

variable "cron_start_schedule" {
  description = "Cron expression for when to start the container (scale to 1 replica)"
  type        = string
  default     = "0 6 * * *"  # Daily at 6 AM UTC
}

variable "cron_end_schedule" {
  description = "Cron expression for when to stop the container (scale to 0 replicas)"
  type        = string
  default     = "0 7 * * *"  # Daily at 7 AM UTC (1 hour later)
}

variable "keyvault_config_value" {
  description = "Configuration value to store in Key Vault"
  type        = string
  default     = ""
  sensitive   = true
}

variable "tags" {
  description = "Tags to apply to all resources"
  type        = map(string)
  default     = {}
}