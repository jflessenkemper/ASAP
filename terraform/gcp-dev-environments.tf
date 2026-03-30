# Terraform IaC for ASAP Development Environments
# Project: asap-489910
# Region: australia-southeast1
# 
# Apply with: terraform apply -var-file=asap.tfvars
# Destroy with: terraform destroy -var-file=asap.tfvars

terraform {
  required_version = ">= 1.2"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
    google-beta = {
      source  = "hashicorp/google-beta"
      version = "~> 5.0"
    }
  }

  # Uncomment to use remote state in GCS
  # backend "gcs" {
  #   bucket = "asap-terraform-state"
  #   prefix = "dev-environments"
  # }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

provider "google-beta" {
  project = var.project_id
  region  = var.region
}

###############################################################################
# Variables
###############################################################################

variable "project_id" {
  description = "GCP Project ID"
  type        = string
  default     = "asap-489910"
}

variable "region" {
  description = "GCP Region"
  type        = string
  default     = "australia-southeast1"
}

variable "zone" {
  description = "GCP Zone"
  type        = string
  default     = "australia-southeast1-a"
}

variable "environment" {
  description = "Environment name (dev, staging, prod)"
  type        = string
  default     = "dev"
}

variable "android_machine_type" {
  description = "Android VM machine type"
  type        = string
  default     = "n2-custom-8-32768"
}

variable "android_boot_disk_size" {
  description = "Android VM boot disk size in GB"
  type        = number
  default     = 100
}

variable "vnc_password" {
  description = "VNC server password"
  type        = string
  sensitive   = true
  default     = "AndroidDev2026!"
}

variable "gcs_code_bucket_name" {
  description = "GCS bucket for source code"
  type        = string
  default     = "asap-dev-code"
}

variable "gcs_artifacts_bucket_name" {
  description = "GCS bucket for build artifacts"
  type        = string
  default     = "asap-dev-artifacts"
}

variable "enable_android_vm" {
  description = "Enable Android development VM"
  type        = bool
  default     = true
}

variable "enable_auto_stop" {
  description = "Enable auto-stop scheduling for VMs"
  type        = bool
  default     = true
}

variable "auto_stop_hour" {
  description = "Hour to stop VMs (UTC, 0-23)"
  type        = number
  default     = 20
}

###############################################################################
# Locals
###############################################################################

locals {
  project_id           = var.project_id
  region               = var.region
  zone                 = var.zone
  environment          = var.environment
  network_name         = "asap-dev-network"
  subnet_name          = "asap-dev-subnet"
  service_account_name = "asap-android-gcsfuse"
  vm_name              = "asap-android-dev"
  
  common_labels = {
    environment = var.environment
    team        = "devops"
    project     = "asap"
    terraform   = "true"
  }
}

###############################################################################
# GCS Buckets for Code & Artifacts
###############################################################################

resource "google_storage_bucket" "code" {
  name          = "${var.gcs_code_bucket_name}-${local.project_id}"
  project       = local.project_id
  location      = local.region
  force_destroy = false

  versioning {
    enabled = true
  }

  lifecycle_rule {
    condition {
      num_newer_versions = 5
      with_state         = "ARCHIVED"
    }
    action {
      type = "Delete"
    }
  }

  uniform_bucket_level_access = true

  labels = local.common_labels
}

resource "google_storage_bucket" "artifacts" {
  name          = "${var.gcs_artifacts_bucket_name}-${local.project_id}"
  project       = local.project_id
  location      = local.region
  force_destroy = true  # Allow destruction for temporary build artifacts

  versioning {
    enabled = false
  }

  lifecycle_rule {
    condition {
      age = 30  # Delete after 30 days
    }
    action {
      type = "Delete"
    }
  }

  uniform_bucket_level_access = true

  labels = merge(
    local.common_labels,
    { lifecycle = "temporary" }
  )
}

###############################################################################
# Service Accounts
###############################################################################

resource "google_service_account" "android_gcsfuse" {
  account_id   = local.service_account_name
  display_name = "GCS FUSE mount for Android dev VM"
  project      = local.project_id
  description  = "Service account for Android VM to access GCS buckets"
}

resource "google_service_account_key" "android_gcsfuse_key" {
  service_account_id = google_service_account.android_gcsfuse.name
  public_key_type    = "TYPE_X509_PEM_FILE"
}

###############################################################################
# IAM Roles for Service Account
###############################################################################

resource "google_storage_bucket_iam_member" "code_admin" {
  bucket = google_storage_bucket.code.name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.android_gcsfuse.email}"
}

resource "google_storage_bucket_iam_member" "artifacts_admin" {
  bucket = google_storage_bucket.artifacts.name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.android_gcsfuse.email}"
}

resource "google_project_iam_member" "compute_admin" {
  project = local.project_id
  role    = "roles/compute.admin"
  member  = "serviceAccount:${google_service_account.android_gcsfuse.email}"
}

###############################################################################
# Secrets in Cloud Secret Manager
###############################################################################

resource "google_secret_manager_secret" "vnc_password" {
  secret_id = "asap-android-vnc-pass"
  project   = local.project_id

  replication {
    automatic = true
  }

  labels = local.common_labels
}

resource "google_secret_manager_secret_version" "vnc_password_version" {
  secret      = google_secret_manager_secret.vnc_password.id
  secret_data = var.vnc_password
}

###############################################################################
# Network Configuration
###############################################################################

resource "google_compute_network" "dev_network" {
  name                    = local.network_name
  project                 = local.project_id
  auto_create_subnetworks = false
}

resource "google_compute_subnetwork" "dev_subnet" {
  name          = local.subnet_name
  project       = local.project_id
  region        = local.region
  network       = google_compute_network.dev_network.id
  ip_cidr_range = "10.0.1.0/24"

  log_config {
    aggregation_interval = "INTERVAL_5_SEC"
    flow_sampling        = 0.5
    metadata             = "INCLUDE_ALL_METADATA"
  }
}

###############################################################################
# Firewall Rules
###############################################################################

resource "google_compute_firewall" "allow_ssh" {
  name    = "allow-asap-android-ssh"
  project = local.project_id
  network = google_compute_network.dev_network.name

  direction = "INGRESS"
  priority  = 1000

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }

  target_tags = ["asap-android-dev"]
  
  # Comment out to restrict to specific IP ranges
  source_ranges = ["0.0.0.0/0"]  # ⚠️ Consider restricting to your IP
}

resource "google_compute_firewall" "allow_vnc" {
  name    = "allow-asap-android-vnc"
  project = local.project_id
  network = google_compute_network.dev_network.name

  direction = "INGRESS"
  priority  = 1000

  allow {
    protocol = "tcp"
    ports    = ["5901"]
  }

  target_tags = ["asap-android-dev"]
  
  # Comment out to restrict to specific IP ranges
  source_ranges = ["0.0.0.0/0"]  # ⚠️ Consider restricting to your IP
}

resource "google_compute_firewall" "allow_internal" {
  name    = "allow-asap-dev-internal"
  project = local.project_id
  network = google_compute_network.dev_network.name

  direction = "INGRESS"
  priority  = 1001

  allow {
    protocol = "tcp"
    ports    = ["0-65535"]
  }

  allow {
    protocol = "udp"
    ports    = ["0-65535"]
  }

  allow {
    protocol = "icmp"
  }

  source_ranges = ["10.0.0.0/8"]
}

###############################################################################
# Static IP Address (Optional - for consistent access)
###############################################################################

resource "google_compute_address" "android_static_ip" {
  count   = var.enable_android_vm ? 1 : 0
  name    = "${local.vm_name}-ip"
  project = local.project_id
  region  = local.region
  labels  = local.common_labels
}

###############################################################################
# Android Development VM
###############################################################################

resource "google_compute_instance" "android_dev" {
  count   = var.enable_android_vm ? 1 : 0
  name    = local.vm_name
  project = local.project_id
  zone    = local.zone

  machine_type = var.android_machine_type
  tags         = ["asap-android-dev", "http-server", "https-server"]

  boot_disk {
    initialize_params {
      image = "ubuntu-os-cloud/ubuntu-2204-lts"
      size  = var.android_boot_disk_size
      type  = "pd-ssd"
    }

    auto_delete = true
  }

  network_interface {
    network     = google_compute_network.dev_network.id
    subnetwork  = google_compute_subnetwork.dev_subnet.id
    network_tier = "STANDARD"

    access_config {
      nat_ip = var.enable_android_vm ? google_compute_address.android_static_ip[0].address : null
    }
  }

  service_account {
    email  = google_service_account.android_gcsfuse.email
    scopes = ["cloud-platform"]
  }

  metadata = {
    enable-oslogin          = "true"
    block-project-ssh-keys  = "false"
    google-logging-enabled  = "true"
    google-monitoring-enabled = "true"

    startup-script = base64encode(templatefile(
      "${path.module}/../scripts/android-dev-setup.sh",
      {
        gcs_bucket    = google_storage_bucket.code.name
        vnc_password  = var.vnc_password
      }
    ))
  }

  labels = local.common_labels

  depends_on = [
    google_service_account.android_gcsfuse,
    google_storage_bucket.code,
    google_secret_manager_secret_version.vnc_password_version
  ]

  lifecycle {
    ignore_changes = [metadata["startup-script"]]
  }
}

###############################################################################
# Cloud Scheduler - Auto-Stop VM
###############################################################################

resource "google_cloud_scheduler_job" "stop_android" {
  count             = var.enable_auto_stop && var.enable_android_vm ? 1 : 0
  name              = "${local.vm_name}-stop-job"
  project           = local.project_id
  region            = local.region
  description       = "Stop Android dev VM at end of day"
  schedule          = "0 ${var.auto_stop_hour} * * *"
  time_zone         = "UTC"
  attempt_deadline  = "320s"
  paused            = false

  http_target {
    uri         = "https://www.googleapis.com/compute/v1/projects/${local.project_id}/zones/${local.zone}/instances/${local.vm_name}/stop"
    http_method = "POST"

    oidc_token {
      service_account_email = google_service_account.android_gcsfuse.email
    }
  }

  depends_on = [
    google_compute_instance.android_dev
  ]
}

###############################################################################
# Cloud Monitoring - Resource Utilities
###############################################################################

resource "google_monitoring_notification_channel" "email" {
  display_name = "ASAP DevOps Email"
  type         = "email"
  project      = local.project_id

  labels = {
    email_address = "devops@example.com"  # ⚠️ Update with your email
  }
}

resource "google_monitoring_alert_policy" "vm_cpu_high" {
  count           = var.enable_android_vm ? 1 : 0
  display_name    = "ASAP Android VM - High CPU"
  project         = local.project_id
  documentation {
    content = "Android VM CPU usage exceeded 80%. Check if builds are running or emulator is active."
  }

  conditions {
    display_name = "CPU usage > 80%"

    condition_threshold {
      filter          = "resource.type = \"gce_instance\" AND resource.labels.instance_id = \"${google_compute_instance.android_dev[0].instance_id}\" AND metric.type = \"compute.googleapis.com/instance/cpu/utilization\""
      duration        = "300s"
      comparison      = "COMPARISON_GT"
      threshold_value = 0.8

      aggregations {
        alignment_period     = "60s"
        per_series_aligner   = "ALIGN_MEAN"
        cross_series_reducer = "REDUCE_NONE"
      }
    }
  }

  notification_channels = [google_monitoring_notification_channel.email.id]
  alert_strategy {
    auto_close = "86400s"
  }
}

resource "google_monitoring_alert_policy" "vm_memory_high" {
  count           = var.enable_android_vm ? 1 : 0
  display_name    = "ASAP Android VM - High Memory"
  project         = local.project_id
  documentation {
    content = "Android VM Memory usage exceeded 85%. Consider clearing build cache or stopping emulator."
  }

  conditions {
    display_name = "Memory usage > 85%"

    condition_threshold {
      filter          = "resource.type = \"gce_instance\" AND resource.labels.instance_id = \"${google_compute_instance.android_dev[0].instance_id}\" AND metric.type = \"agent.googleapis.com/memory/percent_used\""
      duration        = "300s"
      comparison      = "COMPARISON_GT"
      threshold_value = 0.85

      aggregations {
        alignment_period     = "60s"
        per_series_aligner   = "ALIGN_MEAN"
        cross_series_reducer = "REDUCE_NONE"
      }
    }
  }

  notification_channels = [google_monitoring_notification_channel.email.id]
  alert_strategy {
    auto_close = "86400s"
  }
}

###############################################################################
# Outputs
###############################################################################

output "project_id" {
  description = "GCP Project ID"
  value       = local.project_id
}

output "region" {
  description = "GCP Region"
  value       = local.region
}

output "zone" {
  description = "GCP Zone"
  value       = local.zone
}

output "android_vm_name" {
  description = "Android development VM name"
  value       = var.enable_android_vm ? google_compute_instance.android_dev[0].name : null
}

output "android_vm_external_ip" {
  description = "Android development VM external IP address"
  value       = var.enable_android_vm ? google_compute_instance.android_dev[0].network_interface[0].access_config[0].nat_ip : null
}

output "android_vm_internal_ip" {
  description = "Android development VM internal IP address"
  value       = var.enable_android_vm ? google_compute_instance.android_dev[0].network_interface[0].network_ip : null
}

output "android_vm_static_ip" {
  description = "Android development VM static IP address (reserved)"
  value       = var.enable_android_vm ? google_compute_address.android_static_ip[0].address : null
}

output "service_account_email" {
  description = "Service account email for GCS access"
  value       = google_service_account.android_gcsfuse.email
}

output "gcs_code_bucket" {
  description = "GCS bucket for source code"
  value       = google_storage_bucket.code.name
}

output "gcs_artifacts_bucket" {
  description = "GCS bucket for build artifacts"
  value       = google_storage_bucket.artifacts.name
}

output "ssh_command" {
  description = "SSH command to connect to Android VM"
  value = var.enable_android_vm ? format(
    "gcloud compute ssh %s --zone=%s --project=%s",
    google_compute_instance.android_dev[0].name,
    local.zone,
    local.project_id
  ) : null
}

output "vnc_connection_info" {
  description = "VNC connection information"
  value = var.enable_android_vm ? format(
    "VNC to %s:5901 (password in Secret Manager: asap-android-vnc-pass)",
    google_compute_instance.android_dev[0].network_interface[0].access_config[0].nat_ip
  ) : null
}
