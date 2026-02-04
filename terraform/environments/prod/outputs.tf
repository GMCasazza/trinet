output "lambda_function_name" {
  description = "Name of the prod Lambda function"
  value       = module.lambda_deployment.lambda_function_name
}

output "lambda_function_arn" {
  description = "ARN of the prod Lambda function"
  value       = module.lambda_deployment.lambda_function_arn
}

output "ecr_repository_url" {
  description = "URL of the ECR repository"
  value       = module.lambda_deployment.ecr_repository_url
}

output "cloudwatch_log_group_name" {
  description = "Name of the CloudWatch log group"
  value       = module.lambda_deployment.cloudwatch_log_group_name
}

output "eventbridge_rule_name" {
  description = "Name of the EventBridge rule (if enabled)"
  value       = module.lambda_deployment.eventbridge_rule_name
}

output "ssm_parameter_name" {
  description = "Name of the SSM parameter for configuration"
  value       = module.lambda_deployment.ssm_parameter_name
}

output "ssm_parameter_arn" {
  description = "ARN of the SSM parameter for configuration"
  value       = module.lambda_deployment.ssm_parameter_arn
}