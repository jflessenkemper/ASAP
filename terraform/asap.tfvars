# Terraform Variables for ASAP Development Environments
# Usage: terraform apply -var-file=asap.tfvars

project_id = "asap-489910"
region     = "australia-southeast1"
zone       = "australia-southeast1-a"
environment = "dev"

# Android VM Configuration
android_machine_type    = "n2-custom-8-32768"  # 8 vCPU, 32GB RAM
android_boot_disk_size  = 100                   # 100GB SSD

# GCS Buckets
gcs_code_bucket_name      = "asap-dev-code"
gcs_artifacts_bucket_name = "asap-dev-artifacts"

# VNC Server Configuration
vnc_password = "ChangeMe123!"  # ⚠️ Change this before applying!

# Auto-management
enable_android_vm = true      # Set to false to skip VM creation
enable_auto_stop  = true      # Auto-stop VM at end of day
auto_stop_hour    = 20        # Stop at 20:00 UTC (adjust for your timezone)
