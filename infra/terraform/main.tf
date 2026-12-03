data "aws_caller_identity" "current" {}
data "aws_availability_zones" "available" { state = "available" }
data "aws_ssm_parameter" "ecs_ami" {
  name = "/aws/service/ecs/optimized-ami/amazon-linux-2023/recommended/image_id"
}

locals {
  name       = "${var.app_name}-${var.environment}"
  az_count   = 2
  azs        = slice(data.aws_availability_zones.available.names, 0, local.az_count)
  api_image  = "${aws_ecr_repository.api.repository_url}:bootstrap"
  web_image  = "${aws_ecr_repository.frontend.repository_url}:bootstrap"
  common_env = [
    { name = "AWS_REGION", value = var.aws_region },
    { name = "DB_HOST", value = aws_db_instance.main.address },
    { name = "DB_PORT", value = "3306" },
    { name = "DB_NAME", value = "servicedesk" },
    { name = "STORAGE_BACKEND", value = "s3" },
    { name = "S3_BUCKET", value = aws_s3_bucket.uploads.bucket },
    { name = "SQS_MAIL_QUEUE_URL", value = aws_sqs_queue.mail.url },
    { name = "SQS_DOCUMENT_QUEUE_URL", value = aws_sqs_queue.documents.url },
    { name = "RATE_LIMIT_STORAGE_URI", value = "rediss://${aws_elasticache_replication_group.redis.primary_endpoint_address}:6379/2" },
    { name = "CHROMA_HOST", value = "chroma.${local.name}.local" },
    { name = "CHROMA_PORT", value = "8000" },
    { name = "API_ROOT_PATH", value = "/api" },
    { name = "DB_POOL_SIZE", value = "5" },
    { name = "DB_MAX_OVERFLOW", value = "2" },
    { name = "WEB_CONCURRENCY", value = "1" },
    { name = "RATE_LIMIT_DEFAULT", value = "12000/minute" },
    { name = "AI_PROVIDER", value = "gemini" },
    { name = "UPLOAD_DIR", value = "/tmp/uploads" },
    { name = "CHROMA_DIR", value = "/tmp/chroma_db" },
  ]
  app_secrets = [
    { name = "JWT_SECRET_KEY", valueFrom = "${var.app_secret_arn}:JWT_SECRET_KEY::" },
    { name = "GEMINI_API_KEY", valueFrom = "${var.app_secret_arn}:GEMINI_API_KEY::" },
    { name = "SMTP_USER", valueFrom = "${var.app_secret_arn}:SMTP_USER::" },
    { name = "SMTP_PASSWORD", valueFrom = "${var.app_secret_arn}:SMTP_PASSWORD::" },
    { name = "MAIL_FROM", valueFrom = "${var.app_secret_arn}:MAIL_FROM::" },
    { name = "ADMIN_EMAIL", valueFrom = "${var.app_secret_arn}:ADMIN_EMAIL::" },
    { name = "ADMIN_PASSWORD", valueFrom = "${var.app_secret_arn}:ADMIN_PASSWORD::" },
  ]
  db_secrets = [
    { name = "DB_USER", valueFrom = "${aws_db_instance.main.master_user_secret[0].secret_arn}:username::" },
    { name = "DB_PASSWORD", valueFrom = "${aws_db_instance.main.master_user_secret[0].secret_arn}:password::" },
  ]
  sqs_worker_scale_metrics = {
    mail = { queue = aws_sqs_queue.mail.name, service = "mail-worker" }
    documents = { queue = aws_sqs_queue.documents.name, service = "document-worker" }
  }
}

resource "aws_vpc" "main" {
  cidr_block           = var.vpc_cidr
  enable_dns_support   = true
  enable_dns_hostnames = true
}
resource "aws_internet_gateway" "main" { vpc_id = aws_vpc.main.id }
resource "aws_subnet" "public" {
  count                   = local.az_count
  vpc_id                  = aws_vpc.main.id
  availability_zone       = local.azs[count.index]
  cidr_block              = cidrsubnet(var.vpc_cidr, 8, count.index)
  map_public_ip_on_launch = true
}
resource "aws_subnet" "private" {
  count             = local.az_count
  vpc_id            = aws_vpc.main.id
  availability_zone = local.azs[count.index]
  cidr_block        = cidrsubnet(var.vpc_cidr, 8, count.index + 10)
}
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }
}
resource "aws_route_table_association" "public" {
  count          = local.az_count
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}
resource "aws_eip" "nat" {
  domain = "vpc"
  depends_on = [aws_internet_gateway.main]
}
resource "aws_nat_gateway" "main" {
  allocation_id = aws_eip.nat.id
  subnet_id     = aws_subnet.public[0].id
  depends_on    = [aws_internet_gateway.main]
}
resource "aws_route_table" "private" {
  vpc_id = aws_vpc.main.id
  route {
    cidr_block = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.main.id
  }
}
resource "aws_route_table_association" "private" {
  count          = local.az_count
  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private.id
}

resource "aws_security_group" "alb" {
  name_prefix = "${local.name}-alb-"
  vpc_id      = aws_vpc.main.id
  ingress {
    from_port = 80
    to_port = 80
    protocol = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  ingress {
    from_port = 443
    to_port = 443
    protocol = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  egress  {
    from_port = 0
    to_port = 0
    protocol = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}
resource "aws_security_group" "tasks" {
  name_prefix = "${local.name}-tasks-"
  vpc_id      = aws_vpc.main.id
  ingress {
    from_port = 3000
    to_port = 3000
    protocol = "tcp"
    security_groups = [aws_security_group.alb.id]
  }
  ingress {
    from_port = 8000
    to_port = 8000
    protocol = "tcp"
    security_groups = [aws_security_group.alb.id]
  }
  ingress {
    from_port = 8000
    to_port = 8000
    protocol = "tcp"
    self = true
  }
  egress  {
    from_port = 0
    to_port = 0
    protocol = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}
resource "aws_security_group" "database" {
  name_prefix = "${local.name}-mysql-"
  vpc_id      = aws_vpc.main.id
  ingress {
    from_port = 3306
    to_port = 3306
    protocol = "tcp"
    security_groups = [aws_security_group.tasks.id]
  }
}
resource "aws_security_group" "redis" {
  name_prefix = "${local.name}-redis-"
  vpc_id = aws_vpc.main.id
  ingress {
    from_port = 6379
    to_port = 6379
    protocol = "tcp"
    security_groups = [aws_security_group.tasks.id]
  }
}
resource "aws_security_group" "efs" {
  name_prefix = "${local.name}-efs-"
  vpc_id      = aws_vpc.main.id
  ingress {
    from_port = 2049
    to_port = 2049
    protocol = "tcp"
    security_groups = [aws_security_group.tasks.id]
  }
}

resource "aws_s3_bucket" "uploads" { bucket = "${local.name}-${data.aws_caller_identity.current.account_id}-${var.aws_region}-uploads" }
resource "aws_s3_bucket_public_access_block" "uploads" {
  bucket                  = aws_s3_bucket.uploads.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
resource "aws_s3_bucket_versioning" "uploads" {
  bucket = aws_s3_bucket.uploads.id
  versioning_configuration {
    status = "Enabled"
  }
}
resource "aws_s3_bucket_server_side_encryption_configuration" "uploads" {
  bucket = aws_s3_bucket.uploads.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_sqs_queue" "mail_dlq" {
  name = "${local.name}-mail-dlq"
  message_retention_seconds = 1209600
  sqs_managed_sse_enabled = true
}
resource "aws_sqs_queue" "documents_dlq" {
  name = "${local.name}-documents-dlq"
  message_retention_seconds = 1209600
  sqs_managed_sse_enabled = true
}
resource "aws_sqs_queue" "mail" {
  name                       = "${local.name}-mail"
  visibility_timeout_seconds = 1800
  receive_wait_time_seconds  = 20
  sqs_managed_sse_enabled = true
  redrive_policy = jsonencode({ deadLetterTargetArn = aws_sqs_queue.mail_dlq.arn, maxReceiveCount = 5 })
}
resource "aws_sqs_queue" "documents" {
  name                       = "${local.name}-documents"
  visibility_timeout_seconds = 1800
  receive_wait_time_seconds  = 20
  sqs_managed_sse_enabled = true
  redrive_policy = jsonencode({ deadLetterTargetArn = aws_sqs_queue.documents_dlq.arn, maxReceiveCount = 4 })
}

resource "aws_ecr_repository" "api" {
  name                 = "${local.name}-api"
  image_tag_mutability = "MUTABLE"
  image_scanning_configuration {
    scan_on_push = true
  }
}
resource "aws_ecr_repository" "frontend" {
  name                 = "${local.name}-frontend"
  image_tag_mutability = "MUTABLE"
  image_scanning_configuration {
    scan_on_push = true
  }
}
resource "aws_ecr_lifecycle_policy" "api" {
  repository = aws_ecr_repository.api.name
  policy = jsonencode({ rules = [{ rulePriority = 1, description = "Retain recent release images", selection = { tagStatus = "any", countType = "imageCountMoreThan", countNumber = 30 }, action = { type = "expire" } }] })
}
resource "aws_ecr_lifecycle_policy" "frontend" {
  repository = aws_ecr_repository.frontend.name
  policy = jsonencode({ rules = [{ rulePriority = 1, description = "Retain recent release images", selection = { tagStatus = "any", countType = "imageCountMoreThan", countNumber = 30 }, action = { type = "expire" } }] })
}

resource "aws_db_subnet_group" "main" {
  name       = "${local.name}-db"
  subnet_ids = aws_subnet.private[*].id
}
resource "aws_db_instance" "main" {
  identifier                  = "${local.name}-mysql"
  engine                      = "mysql"
  engine_version              = "8.4"
  instance_class              = var.db_instance_class
  allocated_storage           = var.db_allocated_storage
  max_allocated_storage       = 200
  storage_type                = "gp3"
  storage_encrypted           = true
  db_name                     = "servicedesk"
  username                    = "servicedesk_admin"
  manage_master_user_password = true
  multi_az                    = var.db_multi_az
  db_subnet_group_name        = aws_db_subnet_group.main.name
  vpc_security_group_ids      = [aws_security_group.database.id]
  backup_retention_period     = 14
  deletion_protection         = true
  skip_final_snapshot         = false
  final_snapshot_identifier   = "${local.name}-final"
  publicly_accessible         = false
  auto_minor_version_upgrade = true
}

resource "aws_elasticache_subnet_group" "redis" {
  name = "${local.name}-redis"
  subnet_ids = aws_subnet.private[*].id
}
resource "aws_elasticache_replication_group" "redis" {
  replication_group_id = "${local.name}-redis"
  description = "Shared API rate limit store"
  engine = "redis"
  engine_version = "7.1"
  node_type = "cache.t4g.small"
  parameter_group_name = "default.redis7"
  port = 6379
  num_cache_clusters = 2
  automatic_failover_enabled = true
  multi_az_enabled = true
  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  subnet_group_name = aws_elasticache_subnet_group.redis.name
  security_group_ids = [aws_security_group.redis.id]
  apply_immediately = false
}

resource "aws_cloudwatch_log_group" "api" {
  name = "/ecs/${local.name}/api"
  retention_in_days = 30
}
resource "aws_cloudwatch_log_group" "frontend" {
  name = "/ecs/${local.name}/frontend"
  retention_in_days = 30
}
resource "aws_cloudwatch_log_group" "workers" {
  name = "/ecs/${local.name}/workers"
  retention_in_days = 30
}
resource "aws_cloudwatch_log_group" "chroma" {
  name = "/ecs/${local.name}/chroma"
  retention_in_days = 30
}

resource "aws_efs_file_system" "chroma" {
  encrypted        = true
  throughput_mode  = "elastic"
  lifecycle_policy {
    transition_to_ia = "AFTER_30_DAYS"
  }
}
resource "aws_efs_mount_target" "chroma" {
  count           = local.az_count
  file_system_id  = aws_efs_file_system.chroma.id
  subnet_id       = aws_subnet.private[count.index].id
  security_groups = [aws_security_group.efs.id]
}

resource "aws_service_discovery_private_dns_namespace" "main" {
  name = "${local.name}.local"
  vpc  = aws_vpc.main.id
}
resource "aws_service_discovery_service" "chroma" {
  name = "chroma"
  dns_config {
    namespace_id = aws_service_discovery_private_dns_namespace.main.id
    routing_policy = "MULTIVALUE"
    dns_records {
      ttl = 10
      type = "A"
    }
  }
  health_check_custom {
    failure_threshold = 1
  }
}

resource "aws_lb" "main" {
  name               = "${local.name}-alb"
  load_balancer_type = "application"
  subnets            = aws_subnet.public[*].id
  security_groups    = [aws_security_group.alb.id]
}
resource "aws_lb_target_group" "api" {
  name        = "${var.app_name}-api"
  port        = 8000
  protocol    = "HTTP"
  target_type = "ip"
  vpc_id      = aws_vpc.main.id
  health_check {
    path = "/api/"
    matcher = "200"
    healthy_threshold = 2
    unhealthy_threshold = 5
    interval = 30
  }
}
resource "aws_lb_target_group" "frontend" {
  name        = "${var.app_name}-web"
  port        = 3000
  protocol    = "HTTP"
  target_type = "ip"
  vpc_id      = aws_vpc.main.id
  health_check {
    path = "/"
    matcher = "200-399"
    healthy_threshold = 2
    unhealthy_threshold = 5
    interval = 30
  }
}
resource "aws_acm_certificate" "main" {
  count             = var.domain_name != "" ? 1 : 0
  domain_name       = var.domain_name
  validation_method = "DNS"
  lifecycle {
    create_before_destroy = true
  }
}
resource "aws_route53_record" "cert_validation" {
  for_each = var.domain_name != "" && var.route53_zone_id != "" ? { for dvo in aws_acm_certificate.main[0].domain_validation_options : dvo.domain_name => { name = dvo.resource_record_name, record = dvo.resource_record_value, type = dvo.resource_record_type } } : {}
  zone_id = var.route53_zone_id
  name    = each.value.name
  type    = each.value.type
  records = [each.value.record]
  ttl     = 60
}
resource "aws_acm_certificate_validation" "main" {
  count                   = var.domain_name != "" && var.route53_zone_id != "" ? 1 : 0
  certificate_arn         = aws_acm_certificate.main[0].arn
  validation_record_fqdns = [for record in aws_route53_record.cert_validation : record.fqdn]
}
resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.main.arn
  port              = 80
  protocol          = "HTTP"
  default_action {
    type = var.domain_name != "" && var.route53_zone_id != "" ? "redirect" : "forward"
    target_group_arn = var.domain_name == "" || var.route53_zone_id == "" ? aws_lb_target_group.frontend.arn : null
    dynamic "redirect" {
      for_each = var.domain_name != "" && var.route53_zone_id != "" ? [1] : []
      content {
        port = "443"
        protocol = "HTTPS"
        status_code = "HTTP_301"
      }
    }
  }
}
resource "aws_lb_listener" "https" {
  count             = var.domain_name != "" && var.route53_zone_id != "" ? 1 : 0
  load_balancer_arn = aws_lb.main.arn
  port              = 443
  protocol          = "HTTPS"
  certificate_arn   = aws_acm_certificate_validation.main[0].certificate_arn
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  default_action {
    type = "forward"
    target_group_arn = aws_lb_target_group.frontend.arn
  }
}
resource "aws_lb_listener_rule" "api_http" {
  listener_arn = aws_lb_listener.http.arn
  priority     = 10
  count        = var.domain_name == "" || var.route53_zone_id == "" ? 1 : 0
  action {
    type = "forward"
    target_group_arn = aws_lb_target_group.api.arn
  }
  condition {
    path_pattern {
      values = ["/api", "/api/*"]
    }
  }
}
resource "aws_lb_listener_rule" "api_https" {
  count        = var.domain_name != "" && var.route53_zone_id != "" ? 1 : 0
  listener_arn = aws_lb_listener.https[0].arn
  priority     = 10
  action {
    type = "forward"
    target_group_arn = aws_lb_target_group.api.arn
  }
  condition {
    path_pattern {
      values = ["/api", "/api/*"]
    }
  }
}

resource "aws_iam_role" "execution" {
  name = "${local.name}-ecs-execution"
  assume_role_policy = jsonencode({ Version = "2012-10-17", Statement = [{ Effect = "Allow", Principal = { Service = "ecs-tasks.amazonaws.com" }, Action = "sts:AssumeRole" }] })
}
resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}
resource "aws_iam_role_policy" "read_secrets" {
  role = aws_iam_role.execution.id
  policy = jsonencode({ Version = "2012-10-17", Statement = [{ Effect = "Allow", Action = ["secretsmanager:GetSecretValue"], Resource = [var.app_secret_arn, aws_db_instance.main.master_user_secret[0].secret_arn] }] })
}
resource "aws_iam_role" "task" {
  name = "${local.name}-ecs-task"
  assume_role_policy = jsonencode({ Version = "2012-10-17", Statement = [{ Effect = "Allow", Principal = { Service = "ecs-tasks.amazonaws.com" }, Action = "sts:AssumeRole" }] })
}
resource "aws_iam_role_policy" "application_access" {
  role = aws_iam_role.task.id
  policy = jsonencode({ Version = "2012-10-17", Statement = [
    { Effect = "Allow", Action = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"], Resource = "${aws_s3_bucket.uploads.arn}/*" },
    { Effect = "Allow", Action = ["sqs:SendMessage"], Resource = [aws_sqs_queue.mail.arn, aws_sqs_queue.documents.arn] },
    { Effect = "Allow", Action = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:ChangeMessageVisibility", "sqs:GetQueueAttributes"], Resource = [aws_sqs_queue.mail.arn, aws_sqs_queue.documents.arn] },
  ] })
}
resource "aws_iam_role" "ecs_instance" {
  name = "${local.name}-ecs-instance"
  assume_role_policy = jsonencode({ Version = "2012-10-17", Statement = [{ Effect = "Allow", Principal = { Service = "ec2.amazonaws.com" }, Action = "sts:AssumeRole" }] })
}
resource "aws_iam_role_policy_attachment" "ecs_instance" {
  role = aws_iam_role.ecs_instance.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonEC2ContainerServiceforEC2Role"
}
resource "aws_iam_role_policy_attachment" "ecs_instance_ssm" {
  role = aws_iam_role.ecs_instance.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}
resource "aws_iam_instance_profile" "ecs" {
  name = "${local.name}-ecs-instance"
  role = aws_iam_role.ecs_instance.name
}

resource "aws_ecs_cluster" "main" {
  name = local.name
  setting {
    name = "containerInsights"
    value = "enabled"
  }
}
resource "aws_launch_template" "ecs" {
  name_prefix = "${local.name}-ecs-"
  image_id = data.aws_ssm_parameter.ecs_ami.value
  instance_type = var.ecs_instance_type
  iam_instance_profile {
    arn = aws_iam_instance_profile.ecs.arn
  }
  vpc_security_group_ids = [aws_security_group.tasks.id]
  user_data = base64encode("#!/bin/bash\necho ECS_CLUSTER=${aws_ecs_cluster.main.name} >> /etc/ecs/ecs.config\necho ECS_ENABLE_CONTAINER_METADATA=true >> /etc/ecs/ecs.config\n")
  block_device_mappings {
    device_name = "/dev/xvda"
    ebs {
      volume_size = 80
      volume_type = "gp3"
      encrypted = true
      delete_on_termination = true
    }
  }
  depends_on = [aws_iam_role_policy_attachment.ecs_instance]
}
resource "aws_autoscaling_group" "ecs" {
  name = "${local.name}-ecs"
  min_size = var.ecs_instance_min
  max_size = var.ecs_instance_max
  desired_capacity = var.ecs_instance_min
  vpc_zone_identifier = aws_subnet.private[*].id
  protect_from_scale_in = false
  launch_template {
    id = aws_launch_template.ecs.id
    version = "$Latest"
  }
  tag {
    key = "AmazonECSManaged"
    value = "true"
    propagate_at_launch = true
  }
  lifecycle {
    ignore_changes = [desired_capacity]
  }
}
resource "aws_ecs_capacity_provider" "ec2" {
  name = "${local.name}-ec2"
  auto_scaling_group_provider {
    auto_scaling_group_arn = aws_autoscaling_group.ecs.arn
    managed_termination_protection = "DISABLED"
    managed_scaling {
      maximum_scaling_step_size = 3
      minimum_scaling_step_size = 1
      status = "ENABLED"
      target_capacity = 80
    }
  }
}
resource "aws_ecs_cluster_capacity_providers" "main" {
  cluster_name = aws_ecs_cluster.main.name
  capacity_providers = [aws_ecs_capacity_provider.ec2.name]
  default_capacity_provider_strategy {
    capacity_provider = aws_ecs_capacity_provider.ec2.name
    weight = 1
    base = 0
  }
}

resource "aws_ecs_task_definition" "api" {
  family                   = "${local.name}-api"
  requires_compatibilities = ["EC2"]
  network_mode             = "awsvpc"
  cpu                      = "1024"
  memory                   = "3072"
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn
  container_definitions = jsonencode([{
    name = "api"
    image = local.api_image
    essential = true
    portMappings = [{ containerPort = 8000, protocol = "tcp" }],
    environment = concat(local.common_env, [
      { name = "CORS_ORIGINS", value = var.domain_name == "" ? "*" : "https://${var.domain_name}" },
      { name = "SMTP_HOST", value = "email-smtp.${var.aws_region}.amazonaws.com" },
      { name = "SMTP_PORT", value = "587" }, { name = "SMTP_USE_TLS", value = "true" },
    ]),
    secrets = concat(local.app_secrets, local.db_secrets),
    logConfiguration = { logDriver = "awslogs", options = { awslogs-group = aws_cloudwatch_log_group.api.name, awslogs-region = var.aws_region, awslogs-stream-prefix = "api" } },
    healthCheck = { command = ["CMD-SHELL", "python -c 'import urllib.request; urllib.request.urlopen(\"http://localhost:8000/\")'"], interval = 30, timeout = 5, retries = 3, startPeriod = 90 },
  }])
}
resource "aws_ecs_task_definition" "frontend" {
  family                   = "${local.name}-frontend"
  requires_compatibilities = ["EC2"]
  network_mode             = "awsvpc"
  cpu                      = "512"
  memory                   = "1024"
  execution_role_arn       = aws_iam_role.execution.arn
  container_definitions = jsonencode([{
    name = "frontend"
    image = local.web_image
    essential = true
    portMappings = [{ containerPort = 3000, protocol = "tcp" }],
    logConfiguration = { logDriver = "awslogs", options = { awslogs-group = aws_cloudwatch_log_group.frontend.name, awslogs-region = var.aws_region, awslogs-stream-prefix = "web" } },
    healthCheck = { command = ["CMD-SHELL", "wget -q -O /dev/null http://localhost:3000/ || exit 1"], interval = 30, timeout = 5, retries = 3, startPeriod = 60 },
  }])
}
resource "aws_ecs_task_definition" "mail_worker" {
  family = "${local.name}-mail-worker"
  requires_compatibilities = ["EC2"]
  network_mode = "awsvpc"
  cpu = "256"
  memory = "512"
  execution_role_arn = aws_iam_role.execution.arn
  task_role_arn = aws_iam_role.task.arn
  container_definitions = jsonencode([{
    name = "worker"
    image = local.api_image
    essential = true
    command = ["python", "-m", "app.workers.sqs_worker"]
    environment = concat(local.common_env, [{ name = "WORKER_MODE", value = "mail" }, { name = "SQS_QUEUE_URL", value = aws_sqs_queue.mail.url }, { name = "SMTP_HOST", value = "email-smtp.${var.aws_region}.amazonaws.com" }, { name = "SMTP_PORT", value = "587" }, { name = "SMTP_USE_TLS", value = "true" }]),
    secrets = concat(local.app_secrets, local.db_secrets),
    logConfiguration = { logDriver = "awslogs", options = { awslogs-group = aws_cloudwatch_log_group.workers.name, awslogs-region = var.aws_region, awslogs-stream-prefix = "mail" } },
  }])
}
resource "aws_ecs_task_definition" "document_worker" {
  family = "${local.name}-document-worker"
  requires_compatibilities = ["EC2"]
  network_mode = "awsvpc"
  cpu = "1024"
  memory = "4096"
  execution_role_arn = aws_iam_role.execution.arn
  task_role_arn = aws_iam_role.task.arn
  container_definitions = jsonencode([{
    name = "worker"
    image = local.api_image
    essential = true
    command = ["python", "-m", "app.workers.sqs_worker"]
    environment = concat(local.common_env, [{ name = "WORKER_MODE", value = "documents" }, { name = "SQS_QUEUE_URL", value = aws_sqs_queue.documents.url }]),
    secrets = concat(local.app_secrets, local.db_secrets),
    logConfiguration = { logDriver = "awslogs", options = { awslogs-group = aws_cloudwatch_log_group.workers.name, awslogs-region = var.aws_region, awslogs-stream-prefix = "documents" } },
  }])
}
resource "aws_ecs_task_definition" "chroma" {
  family = "${local.name}-chroma"
  requires_compatibilities = ["EC2"]
  network_mode = "awsvpc"
  cpu = "1024"
  memory = "4096"
  execution_role_arn = aws_iam_role.execution.arn
  volume {
    name = "chroma-data"
    efs_volume_configuration {
      file_system_id = aws_efs_file_system.chroma.id
      transit_encryption = "ENABLED"
      authorization_config {
        iam = "DISABLED"
      }
    }
  }
  container_definitions = jsonencode([{
    name = "chroma"
    image = "chromadb/chroma:1.5.9"
    essential = true
    portMappings = [{ containerPort = 8000, protocol = "tcp" }],
    environment = [{ name = "IS_PERSISTENT", value = "TRUE" }, { name = "PERSIST_DIRECTORY", value = "/chroma/chroma" }],
    mountPoints = [{ sourceVolume = "chroma-data", containerPath = "/chroma/chroma", readOnly = false }],
    logConfiguration = { logDriver = "awslogs", options = { awslogs-group = aws_cloudwatch_log_group.chroma.name, awslogs-region = var.aws_region, awslogs-stream-prefix = "chroma" } },
  }])
}

resource "aws_ecs_service" "api" {
  count = var.create_services ? 1 : 0
  name = "api"
  cluster = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.api.arn
  desired_count = var.api_min_tasks
  capacity_provider_strategy {
    capacity_provider = aws_ecs_capacity_provider.ec2.name
    weight = 1
    base = 0
  }
  health_check_grace_period_seconds = 120
  deployment_circuit_breaker {
    enable = true
    rollback = true
  }
  network_configuration {
    subnets = aws_subnet.private[*].id
    security_groups = [aws_security_group.tasks.id]
    assign_public_ip = false
  }
  load_balancer {
    target_group_arn = aws_lb_target_group.api.arn
    container_name = "api"
    container_port = 8000
  }
  depends_on = [aws_lb_listener.http, aws_iam_role_policy_attachment.execution, aws_iam_role_policy.read_secrets, aws_iam_role_policy.application_access]
}
resource "aws_ecs_service" "frontend" {
  count = var.create_services ? 1 : 0
  name = "frontend"
  cluster = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.frontend.arn
  desired_count = var.frontend_min_tasks
  capacity_provider_strategy {
    capacity_provider = aws_ecs_capacity_provider.ec2.name
    weight = 1
    base = 0
  }
  deployment_circuit_breaker {
    enable = true
    rollback = true
  }
  network_configuration {
    subnets = aws_subnet.private[*].id
    security_groups = [aws_security_group.tasks.id]
    assign_public_ip = false
  }
  load_balancer {
    target_group_arn = aws_lb_target_group.frontend.arn
    container_name = "frontend"
    container_port = 3000
  }
  depends_on = [aws_lb_listener.http, aws_iam_role_policy_attachment.execution]
}
resource "aws_ecs_service" "mail_worker" {
  count = var.create_services ? 1 : 0
  name = "mail-worker"
  cluster = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.mail_worker.arn
  desired_count = 1
  capacity_provider_strategy {
    capacity_provider = aws_ecs_capacity_provider.ec2.name
    weight = 1
    base = 0
  }
  deployment_circuit_breaker {
    enable = true
    rollback = true
  }
  network_configuration {
    subnets = aws_subnet.private[*].id
    security_groups = [aws_security_group.tasks.id]
    assign_public_ip = false
  }
  depends_on = [aws_iam_role_policy_attachment.execution, aws_iam_role_policy.read_secrets, aws_iam_role_policy.application_access]
}
resource "aws_ecs_service" "document_worker" {
  count = var.create_services ? 1 : 0
  name = "document-worker"
  cluster = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.document_worker.arn
  desired_count = 1
  capacity_provider_strategy {
    capacity_provider = aws_ecs_capacity_provider.ec2.name
    weight = 1
    base = 0
  }
  deployment_circuit_breaker {
    enable = true
    rollback = true
  }
  network_configuration {
    subnets = aws_subnet.private[*].id
    security_groups = [aws_security_group.tasks.id]
    assign_public_ip = false
  }
  depends_on = [aws_iam_role_policy_attachment.execution, aws_iam_role_policy.read_secrets, aws_iam_role_policy.application_access]
}
resource "aws_ecs_service" "chroma" {
  count = var.create_services ? 1 : 0
  name = "chroma"
  cluster = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.chroma.arn
  desired_count = 1
  capacity_provider_strategy {
    capacity_provider = aws_ecs_capacity_provider.ec2.name
    weight = 1
    base = 0
  }
  deployment_circuit_breaker {
    enable = true
    rollback = true
  }
  network_configuration {
    subnets = aws_subnet.private[*].id
    security_groups = [aws_security_group.tasks.id]
    assign_public_ip = false
  }
  service_registries {
    registry_arn = aws_service_discovery_service.chroma.arn
  }
  depends_on = [aws_efs_mount_target.chroma, aws_iam_role_policy_attachment.execution]
}

resource "aws_appautoscaling_target" "api" {
  count = var.create_services ? 1 : 0
  max_capacity = var.api_max_tasks
  min_capacity = var.api_min_tasks
  resource_id = "service/${aws_ecs_cluster.main.name}/${aws_ecs_service.api[0].name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace = "ecs"
}
resource "aws_appautoscaling_policy" "api_cpu" {
  count = var.create_services ? 1 : 0
  name = "${local.name}-api-cpu"
  policy_type = "TargetTrackingScaling"
  resource_id = aws_appautoscaling_target.api[0].resource_id
  scalable_dimension = aws_appautoscaling_target.api[0].scalable_dimension
  service_namespace = aws_appautoscaling_target.api[0].service_namespace
  target_tracking_scaling_policy_configuration {
    target_value = 60
    scale_in_cooldown = 180
    scale_out_cooldown = 60
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
  }
}
resource "aws_appautoscaling_target" "frontend" {
  count = var.create_services ? 1 : 0
  max_capacity = var.frontend_max_tasks
  min_capacity = var.frontend_min_tasks
  resource_id = "service/${aws_ecs_cluster.main.name}/${aws_ecs_service.frontend[0].name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace = "ecs"
}
resource "aws_appautoscaling_policy" "frontend_cpu" {
  count = var.create_services ? 1 : 0
  name = "${local.name}-frontend-cpu"
  policy_type = "TargetTrackingScaling"
  resource_id = aws_appautoscaling_target.frontend[0].resource_id
  scalable_dimension = aws_appautoscaling_target.frontend[0].scalable_dimension
  service_namespace = aws_appautoscaling_target.frontend[0].service_namespace
  target_tracking_scaling_policy_configuration {
    target_value = 60
    scale_in_cooldown = 180
    scale_out_cooldown = 60
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
  }
}
resource "aws_appautoscaling_target" "workers" {
  for_each = var.create_services ? local.sqs_worker_scale_metrics : {}
  max_capacity = each.key == "mail" ? var.mail_worker_max_tasks : var.document_worker_max_tasks
  min_capacity = 1
  resource_id = "service/${aws_ecs_cluster.main.name}/${each.value.service}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace = "ecs"
  depends_on = [aws_ecs_service.mail_worker, aws_ecs_service.document_worker]
}
resource "aws_appautoscaling_policy" "workers_queue" {
  for_each = var.create_services ? local.sqs_worker_scale_metrics : {}
  name = "${local.name}-${each.key}-queue-depth"
  policy_type = "TargetTrackingScaling"
  resource_id = aws_appautoscaling_target.workers[each.key].resource_id
  scalable_dimension = aws_appautoscaling_target.workers[each.key].scalable_dimension
  service_namespace = "ecs"
  target_tracking_scaling_policy_configuration {
    target_value = each.key == "mail" ? 10 : 1
    scale_in_cooldown = 300
    scale_out_cooldown = 60
    customized_metric_specification {
      metric_name = "ApproximateNumberOfMessagesVisible"
      namespace = "AWS/SQS"
      statistic = "Average"
      dimensions {
        name = "QueueName"
        value = each.value.queue
      }
    }
  }
}

resource "aws_route53_record" "app" {
  count = var.domain_name != "" && var.route53_zone_id != "" ? 1 : 0
  zone_id = var.route53_zone_id
  name = var.domain_name
  type = "A"
  alias {
    name = aws_lb.main.dns_name
    zone_id = aws_lb.main.zone_id
    evaluate_target_health = true
  }
}
