variable "aws_region" {
  type    = string
  default = "ap-south-1"
}

variable "app_name" {
  type    = string
  default = "servicedesk"
}

variable "environment" {
  type    = string
  default = "production"
}

variable "vpc_cidr" {
  type    = string
  default = "10.40.0.0/16"
}

variable "uploads_bucket_name" {
  type        = string
  default     = "system-scale"
  description = "Name of the existing private S3 bucket used for uploaded product documents."
}

variable "domain_name" {
  type    = string
  default = ""
}

variable "route53_zone_id" {
  type    = string
  default = ""
}

variable "app_secret_arn" {
  type        = string
  description = "Secrets Manager JSON secret with JWT_SECRET_KEY, GEMINI_API_KEY, SMTP_USER, SMTP_PASSWORD, ADMIN_EMAIL, ADMIN_PASSWORD and MAIL_FROM keys."
}

variable "create_services" {
  type    = bool
  default = false
}

variable "api_min_tasks" {
  type    = number
  default = 2
}

variable "api_max_tasks" {
  type    = number
  default = 10
}

variable "frontend_min_tasks" {
  type    = number
  default = 2
}

variable "frontend_max_tasks" {
  type    = number
  default = 8
}

variable "mail_worker_max_tasks" {
  type    = number
  default = 10
}

variable "document_worker_max_tasks" {
  type        = number
  default     = 1
  description = "Keep at 1 until the configured embedding provider has enough shared requests-per-minute quota for concurrent ingestion workers."
}

variable "ecs_instance_type" {
  type        = string
  default     = "m7i.xlarge"
  description = "EC2 instance type for the ECS capacity provider. Choose a type/size compatible with the task CPU and memory reservations."
}

variable "ecs_instance_min" {
  type    = number
  default = 2
}

variable "ecs_instance_max" {
  type    = number
  default = 10
}

variable "db_instance_class" {
  type    = string
  default = "db.t4g.medium"
}

variable "db_multi_az" {
  type    = bool
  default = true
}

variable "db_allocated_storage" {
  type    = number
  default = 50
}
