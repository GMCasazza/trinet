# Lambda Deployment Module
# This module creates all resources needed for the Trinet Lambda deployment

terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

# Data sources
data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

# ECR Repository (use existing repository)
data "aws_ecr_repository" "trinet" {
  name = var.ecr_repository_name
}

# ECR Lifecycle Policy to clean up untagged images
resource "aws_ecr_lifecycle_policy" "trinet_lifecycle" {
  repository = data.aws_ecr_repository.trinet.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Delete untagged images"
        selection = {
          tagStatus = "untagged"
          countType = "sinceImagePushed"
          countUnit = "days"
          countNumber = 1
        }
        action = {
          type = "expire"
        }
      },
      {
        rulePriority = 2
        description  = "Keep only the latest 10 tagged images"
        selection = {
          tagStatus = "tagged"
          tagPrefixList = ["v"]
          countType = "imageCountMoreThan"
          countNumber = 10
        }
        action = {
          type = "expire"
        }
      },
      {
        rulePriority = 3
        description  = "Keep latest tag"
        selection = {
          tagStatus = "tagged"
          tagPrefixList = ["latest"]
          countType = "imageCountMoreThan"
          countNumber = 1
        }
        action = {
          type = "expire"
        }
      }
    ]
  })
}

# IAM role for Lambda execution
resource "aws_iam_role" "lambda_execution_role" {
  name = "${var.environment_prefix}${var.project_name}-lambda-execution-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "lambda.amazonaws.com"
        }
      }
    ]
  })

  tags = var.tags
}

# IAM policy for Lambda basic execution
resource "aws_iam_role_policy_attachment" "lambda_basic_execution" {
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
  role       = aws_iam_role.lambda_execution_role.name
}

# IAM policy for Lambda VPC execution (if needed)
resource "aws_iam_role_policy_attachment" "lambda_vpc_execution" {
  count      = var.enable_vpc_config ? 1 : 0
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole"
  role       = aws_iam_role.lambda_execution_role.name
}

# SSM Parameter for environment configuration
resource "aws_ssm_parameter" "config" {
  name        = "/trinet/${replace(var.environment_prefix, "-", "")}/config"
  description = "Environment configuration for ${var.environment_prefix}${var.project_name}"
  type        = "SecureString"
  value       = var.ssm_config_value != "" ? var.ssm_config_value : "# Placeholder - will be updated via GitHub Actions"

  tags = merge(var.tags, {
    Environment = replace(var.environment_prefix, "-", "")
    Purpose     = "Lambda Configuration"
  })

  # Prevent Terraform from overwriting values set by GitHub Actions
  lifecycle {
    ignore_changes = [value]
  }
}

# Custom IAM policy for additional permissions
resource "aws_iam_role_policy" "lambda_custom_policy" {
  name = "${var.environment_prefix}${var.project_name}-lambda-custom-policy"
  role = aws_iam_role.lambda_execution_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents"
        ]
        Resource = "arn:aws:logs:${data.aws_region.current.name}:${data.aws_caller_identity.current.account_id}:*"
      },
      {
        Effect = "Allow"
        Action = [
          "ssm:GetParameter",
          "ssm:GetParameters"
        ]
        Resource = [
          aws_ssm_parameter.config.arn
        ]
      },
      {
        Effect = "Allow"
        Action = [
          "kms:Decrypt"
        ]
        Resource = [
          "arn:aws:kms:${data.aws_region.current.name}:${data.aws_caller_identity.current.account_id}:key/*"
        ]
        Condition = {
          StringEquals = {
            "kms:ViaService" = "ssm.${data.aws_region.current.name}.amazonaws.com"
          }
        }
      }
    ]
  })
}

# Lambda function
resource "aws_lambda_function" "trinet_processor" {
  function_name = "${var.environment_prefix}${var.project_name}-processor"
  role         = aws_iam_role.lambda_execution_role.arn
  package_type = "Image"
  image_uri    = "${data.aws_ecr_repository.trinet.repository_url}:${var.image_tag}"

  timeout     = var.lambda_timeout
  memory_size = var.lambda_memory_size

  environment {
    variables = {
      SSM_PARAMETER_NAME = aws_ssm_parameter.config.name
      ENVIRONMENT        = replace(var.environment_prefix, "-", "")
    }
  }

  dynamic "vpc_config" {
    for_each = var.enable_vpc_config ? [1] : []
    content {
      subnet_ids         = var.subnet_ids
      security_group_ids = var.security_group_ids
    }
  }

  tags = var.tags

  # Prevent destruction of function during updates
  lifecycle {
    ignore_changes = [image_uri]
  }
}

# CloudWatch Log Group for Lambda
resource "aws_cloudwatch_log_group" "lambda_logs" {
  name              = "/aws/lambda/${aws_lambda_function.trinet_processor.function_name}"
  retention_in_days = var.log_retention_days
  tags              = var.tags
}

# EventBridge rule for scheduled execution (optional)
resource "aws_cloudwatch_event_rule" "lambda_schedule" {
  count               = var.enable_scheduled_execution ? 1 : 0
  name                = "${var.environment_prefix}${var.project_name}-schedule"
  description         = "Trigger Lambda function on schedule"
  schedule_expression = var.schedule_expression
  tags                = var.tags
}

# EventBridge target
resource "aws_cloudwatch_event_target" "lambda_target" {
  count     = var.enable_scheduled_execution ? 1 : 0
  rule      = aws_cloudwatch_event_rule.lambda_schedule[0].name
  target_id = "TriggerLambda"
  arn       = aws_lambda_function.trinet_processor.arn
}

# Lambda permission for EventBridge
resource "aws_lambda_permission" "allow_eventbridge" {
  count         = var.enable_scheduled_execution ? 1 : 0
  statement_id  = "AllowExecutionFromEventBridge"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.trinet_processor.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.lambda_schedule[0].arn
}