variable "aws_region" {
  description = "AWS region for resources"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Name of the project (used for resource naming)"
  type        = string
  default     = "trinet"
}

variable "environment_prefix" {
  description = "Environment prefix for resource naming (e.g., 'dev-', 'prod-')"
  type        = string
  validation {
    condition     = can(regex("^(dev-|prod-)$", var.environment_prefix))
    error_message = "Environment prefix must be either 'dev-' or 'prod-'."
  }
}

variable "ecr_repository_name" {
  description = "Name of the ECR repository"
  type        = string
  default     = "trinet"
}

variable "image_tag" {
  description = "Docker image tag to deploy"
  type        = string
  default     = "latest"
}

variable "lambda_timeout" {
  description = "Lambda function timeout in seconds"
  type        = number
  default     = 900 # 15 minutes (max for Lambda)
}

variable "lambda_memory_size" {
  description = "Lambda function memory size in MB"
  type        = number
  default     = 1024
}

variable "ssm_config_value" {
  description = "Base64-encoded configuration value for SSM parameter"
  type        = string
  default     = ""
  sensitive   = true
}

variable "log_retention_days" {
  description = "CloudWatch log retention in days"
  type        = number
  default     = 14
}

variable "enable_vpc_config" {
  description = "Enable VPC configuration for Lambda"
  type        = bool
  default     = false
}

variable "subnet_ids" {
  description = "VPC subnet IDs for Lambda (if VPC config enabled)"
  type        = list(string)
  default     = []
}

variable "security_group_ids" {
  description = "Security group IDs for Lambda (if VPC config enabled)"
  type        = list(string)
  default     = []
}

variable "enable_scheduled_execution" {
  description = "Enable scheduled execution via EventBridge"
  type        = bool
  default     = false
}

variable "schedule_expression" {
  description = "EventBridge schedule expression (e.g., 'rate(5 minutes)' or 'cron(0 12 * * ? *)')"
  type        = string
  default     = "rate(1 hour)"
}

variable "tags" {
  description = "Tags to apply to all resources"
  type        = map(string)
  default = {
    Project   = "trinet"
    ManagedBy = "terraform"
  }
}