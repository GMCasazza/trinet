# Variables for Azure Development Environment

variable "azure_location" {
  description = "The Azure location where resources will be created"
  type        = string
  default     = "West US 3"
}

variable "project_name" {
  description = "Name of the project"
  type        = string
  default     = "trinet"
}

variable "image_tag" {
  description = "Container image tag to deploy"
  type        = string
  default     = "dev-latest"
}

variable "container_image_name" {
  description = "Container image name"
  type        = string
  default     = "trinet"
}

variable "container_cpu" {
  description = "CPU allocation for the container (in cores)"
  type        = number
  default     = 0.25
}

variable "container_memory" {
  description = "Memory allocation for the container (e.g., '0.5Gi', '1Gi')"
  type        = string
  default     = "0.5Gi"
}

variable "log_retention_days" {
  description = "Number of days to retain logs in Log Analytics"
  type        = number
  default     = 30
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

variable "enable_cron_scaling" {
  description = "Whether to enable KEDA cron-based scaling"
  type        = bool
  default     = true  # Enable for dev testing
}

variable "cron_timezone" {
  description = "Timezone for cron scaling"
  type        = string
  default     = "UTC"
}

variable "cron_start_schedule" {
  description = "Cron expression for when to start the container"
  type        = string
  default     = "*/10 * * * *"  # Every 10 minutes for dev testing
}

variable "cron_end_schedule" {
  description = "Cron expression for when to stop the container"
  type        = string
  default     = "5-59/10 * * * *"  # 5 minutes after start, every 10 minutes
}

variable "tags" {
  description = "Tags to apply to all resources"
  type        = map(string)
  default = {
    Project     = "Trinet-AD"
    ManagedBy   = "Terraform"
    Environment = "development"
    Platform    = "azure"
  }
}