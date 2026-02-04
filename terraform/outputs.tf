output "lambda_function_name" {
  description = "Name of the Lambda function"
  value       = aws_lambda_function.trinet_processor.function_name
}

output "lambda_function_arn" {
  description = "ARN of the Lambda function"
  value       = aws_lambda_function.trinet_processor.arn
}

output "lambda_function_invoke_arn" {
  description = "Invoke ARN of the Lambda function"
  value       = aws_lambda_function.trinet_processor.invoke_arn
}

output "lambda_role_arn" {
  description = "ARN of the Lambda execution role"
  value       = aws_iam_role.lambda_execution_role.arn
}

output "cloudwatch_log_group_name" {
  description = "Name of the CloudWatch log group"
  value       = aws_cloudwatch_log_group.lambda_logs.name
}

output "ecr_repository_url" {
  description = "URL of the ECR repository"
  value       = aws_ecr_repository.trinet.repository_url
}

output "ecr_lifecycle_policy_registry_id" {
  description = "Registry ID of the ECR lifecycle policy"
  value       = aws_ecr_lifecycle_policy.trinet_lifecycle.registry_id
}