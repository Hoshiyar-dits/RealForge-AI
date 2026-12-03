output "alb_dns_name" {
  value = aws_lb.main.dns_name
}

output "app_url" {
  value = var.domain_name != "" && var.route53_zone_id != "" ? "https://${var.domain_name}" : "http://${aws_lb.main.dns_name}"
}

output "ecr_api_repository" {
  value = aws_ecr_repository.api.repository_url
}

output "ecr_frontend_repository" {
  value = aws_ecr_repository.frontend.repository_url
}

output "ecr_api_repository_name" {
  value = aws_ecr_repository.api.name
}

output "ecr_frontend_repository_name" {
  value = aws_ecr_repository.frontend.name
}

output "ecs_cluster_name" {
  value = aws_ecs_cluster.main.name
}

output "ecs_capacity_provider_name" {
  value = aws_ecs_capacity_provider.ec2.name
}

output "ecs_services" {
  value = ["api", "frontend", "mail-worker", "document-worker", "chroma"]
}

output "private_subnet_ids" {
  value = aws_subnet.private[*].id
}

output "task_security_group_id" {
  value = aws_security_group.tasks.id
}

output "database_endpoint" {
  value = aws_db_instance.main.address
}

output "redis_primary_endpoint" {
  value = aws_elasticache_replication_group.redis.primary_endpoint_address
}

output "database_secret_arn" {
  value     = aws_db_instance.main.master_user_secret[0].secret_arn
  sensitive = true
}

output "uploads_bucket" {
  value = aws_s3_bucket.uploads.bucket
}

output "mail_queue_url" {
  value = aws_sqs_queue.mail.url
}

output "document_queue_url" {
  value = aws_sqs_queue.documents.url
}
