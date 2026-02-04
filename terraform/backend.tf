terraform {
  backend "s3" {
    bucket         = "tf-949670100624-us-east-1"
    key            = "terraform.tfstate"
    region         = "us-east-1"
    encrypt        = true
    dynamodb_table = "tf-949670100624-us-east-1-locks"
  }
}