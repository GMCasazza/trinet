# Development Environment Configuration
terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

module "lambda_deployment" {
  source = "../../modules/lambda-deployment"

  aws_region           = var.aws_region
  project_name         = var.project_name
  environment_prefix   = "dev-"
  ecr_repository_name  = var.ecr_repository_name
  image_tag           = var.image_tag

  # Development-specific settings
  lambda_timeout     = var.lambda_timeout
  lambda_memory_size = var.lambda_memory_size
  log_retention_days = var.log_retention_days

  # VPC Configuration (if needed)
  enable_vpc_config   = var.enable_vpc_config
  subnet_ids         = var.subnet_ids
  security_group_ids = var.security_group_ids

  # Scheduled execution (typically disabled in dev)
  enable_scheduled_execution = var.enable_scheduled_execution
  schedule_expression        = var.schedule_expression

  tags = merge(var.tags, {
    Environment = "development"
  })
}