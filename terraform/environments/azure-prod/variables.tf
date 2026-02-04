# Variables for Azure Production Environment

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

variable "image_tag" {
  description = "Container image tag to deploy"
  type        = string
  default     = "prod-latest"
}

variable "container_image_name" {
  description = "Container image name"
  type        = string
  default     = "trinet"
}

variable "container_cpu" {
  description = "CPU allocation for the container (in cores)"
  type        = number
  default     = 0.5  # Higher for production
}

variable "container_memory" {
  description = "Memory allocation for the container (e.g., '0.5Gi', '1Gi')"
  type        = string
  default     = "1Gi"  # Higher for production
}

variable "log_retention_days" {
  description = "Number of days to retain logs in Log Analytics"
  type        = number
  default     = 90  # Longer retention for production
}

variable "create_container_registry" {
  description = "Whether to create a new Azure Container Registry"
  type        = bool
  default     = false  # Typically use shared ACR in production
}

variable "existing_acr_name" {
  description = "Name of existing Azure Container Registry (if create_container_registry is false)"
  type        = string
  default     = ""  # Should be provided via terraform.tfvars
}

variable "existing_acr_resource_group" {
  description = "Resource group of existing Azure Container Registry (if create_container_registry is false)"
  type        = string
  default     = ""  # Should be provided via terraform.tfvars
}

variable "enable_cron_scaling" {
  description = "Whether to enable KEDA cron-based scaling"
  type        = bool
  default     = true  # Enabled in production
}

variable "cron_timezone" {
  description = "Timezone for cron scaling"
  type        = string
  default     = "America/New_York"  # Eastern Time for production
}

variable "cron_start_schedule" {
  description = "Cron expression for when to start the container"
  type        = string
  default     = "0 6 * * *"  # Daily at 6 AM ET
}

variable "cron_end_schedule" {
  description = "Cron expression for when to stop the container"
  type        = string
  default     = "0 7 * * *"  # Daily at 7 AM ET (1 hour window)
}

variable "tags" {
  description = "Tags to apply to all resources"
  type        = map(string)
  default = {
    Project     = "Trinet-AD"
    ManagedBy   = "Terraform"
    Environment = "production"
    Platform    = "azure"
  }
}