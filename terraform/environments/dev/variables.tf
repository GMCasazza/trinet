variable "aws_region" {
  description = "AWS region for resources"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Name of the project"
  type        = string
  default     = "trinet"
}

variable "ecr_repository_name" {
  description = "Name of the ECR repository"
  type        = string
  default     = "trinet"
}

variable "image_tag" {
  description = "Docker image tag to deploy"
  type        = string
  default     = "dev-latest"
}

variable "lambda_timeout" {
  description = "Lambda function timeout in seconds"
  type        = number
  default     = 900 # 15 minutes for dev
}

variable "lambda_memory_size" {
  description = "Lambda function memory size in MB"
  type        = number
  default     = 1024 # Full memory for dev environment
}


variable "log_retention_days" {
  description = "CloudWatch log retention in days"
  type        = number
  default     = 7 # Shorter retention for dev
}

variable "enable_vpc_config" {
  description = "Enable VPC configuration for Lambda"
  type        = bool
  default     = false
}

variable "subnet_ids" {
  description = "VPC subnet IDs for Lambda"
  type        = list(string)
  default     = []
}

variable "security_group_ids" {
  description = "Security group IDs for Lambda"
  type        = list(string)
  default     = []
}

variable "enable_scheduled_execution" {
  description = "Enable scheduled execution via EventBridge"
  type        = bool
  default     = false # Typically disabled in dev
}

variable "schedule_expression" {
  description = "EventBridge schedule expression"
  type        = string
  default     = "rate(1 hour)"
}

variable "tags" {
  description = "Tags to apply to all resources"
  type        = map(string)
  default = {
    Project     = "trinet"
    Environment = "development"
    ManagedBy   = "terraform"
  }
}