# Production Environment Backend Configuration
# Configured for S3 remote state storage with DynamoDB locking

terraform {
  backend "s3" {
    bucket         = "tf-949670100624-us-east-1"
    key            = "trinet/prod/terraform.tfstate"
    region         = "us-east-1"
    encrypt        = true
    dynamodb_table = "tf-949670100624-us-east-1-locks"
  }
}