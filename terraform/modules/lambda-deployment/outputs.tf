output "lambda_function_name" {
  description = "Name of the Lambda function"
  value       = aws_lambda_function.trinet_processor.function_name
}

output "lambda_function_arn" {
  description = "ARN of the Lambda function"
  value       = aws_lambda_function.trinet_processor.arn
}

output "lambda_invoke_arn" {
  description = "Invoke ARN of the Lambda function"
  value       = aws_lambda_function.trinet_processor.invoke_arn
}

output "ecr_repository_url" {
  description = "URL of the ECR repository"
  value       = data.aws_ecr_repository.trinet.repository_url
}

output "ecr_repository_name" {
  description = "Name of the ECR repository"
  value       = data.aws_ecr_repository.trinet.name
}

output "lambda_execution_role_arn" {
  description = "ARN of the Lambda execution role"
  value       = aws_iam_role.lambda_execution_role.arn
}

output "cloudwatch_log_group_name" {
  description = "Name of the CloudWatch log group"
  value       = aws_cloudwatch_log_group.lambda_logs.name
}

output "eventbridge_rule_name" {
  description = "Name of the EventBridge rule (if enabled)"
  value       = var.enable_scheduled_execution ? aws_cloudwatch_event_rule.lambda_schedule[0].name : null
}

output "ssm_parameter_name" {
  description = "Name of the SSM parameter for configuration"
  value       = aws_ssm_parameter.config.name
}

output "ssm_parameter_arn" {
  description = "ARN of the SSM parameter for configuration"
  value       = aws_ssm_parameter.config.arn
}