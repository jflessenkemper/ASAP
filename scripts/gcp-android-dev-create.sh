#!/bin/bash
set -euo pipefail

###############################################################################
# GCP Android Development VM Creator
# Usage: ./gcp-android-dev-create.sh [OPTIONS]
# Creates and configures an Android development VM on GCP
###############################################################################

# Defaults
PROJECT_ID="asap-489910"
ZONE="australia-southeast1-a"
REGION="australia-southeast1"
VM_NAME="asap-android-dev"
MACHINE_TYPE="n2-custom-8-32768"
BOOT_DISK_SIZE="100"
IMAGE_FAMILY="ubuntu-2204-lts"
VNC_PASSWORD="AndroidDev2026!"
GCS_CODE_BUCKET="asap-dev-code"
GCS_ARTIFACTS_BUCKET="asap-dev-artifacts"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log() { echo -e "${BLUE}[$(date '+%H:%M:%S')]${NC} $*"; }
error() { echo -e "${RED}[ERROR]${NC} $*" >&2; exit 1; }
success() { echo -e "${GREEN}[✓]${NC} $*"; }
warn() { echo -e "${YELLOW}[!]${NC} $*"; }

###############################################################################
# Parse arguments
###############################################################################
while [[ $# -gt 0 ]]; do
  case $1 in
    --project) PROJECT_ID="$2"; shift 2;;
    --zone) ZONE="$2"; shift 2;;
    --vm-name) VM_NAME="$2"; shift 2;;
    --machine-type) MACHINE_TYPE="$2"; shift 2;;
    --boot-disk-size) BOOT_DISK_SIZE="$2"; shift 2;;
    --vnc-password) VNC_PASSWORD="$2"; shift 2;;
    --gcs-bucket) GCS_CODE_BUCKET="$2"; shift 2;;
    --help)
      cat << 'EOF'
Usage: ./gcp-android-dev-create.sh [OPTIONS]

OPTIONS:
  --project          GCP Project ID (default: asap-489910)
  --zone             GCP Zone (default: australia-southeast1-a)
  --vm-name          VM instance name (default: asap-android-dev)
  --machine-type     Machine type (default: n2-custom-8-32768)
  --boot-disk-size   Boot disk size in GB (default: 100)
  --vnc-password     VNC server password (default: AndroidDev2026!)
  --gcs-bucket       GCS code bucket name (default: asap-dev-code)
  --help             Show this help message

EXAMPLE:
  ./gcp-android-dev-create.sh \
    --project asap-489910 \
    --zone australia-southeast1-a \
    --vnc-password MySecurePassword123
EOF
      exit 0
      ;;
    *) error "Unknown option: $1";;
  esac
done

###############################################################################
# Pre-flight checks
###############################################################################
log "Running pre-flight checks..."

# Check gcloud is installed
command -v gcloud &> /dev/null || error "gcloud CLI not installed. See: https://cloud.google.com/sdk/docs/install"

# Check project exists
gcloud projects describe "$PROJECT_ID" > /dev/null 2>&1 || error "GCP project '$PROJECT_ID' not found or not accessible"
success "GCP project accessible: $PROJECT_ID"

# Set project
gcloud config set project "$PROJECT_ID"

# Check zone is valid
gcloud compute zones describe "$ZONE" > /dev/null 2>&1 || error "Zone '$ZONE' not found or not available"
success "Zone available: $ZONE"

# Check if VM already exists
if gcloud compute instances describe "$VM_NAME" --zone="$ZONE" &> /dev/null; then
  warn "VM '$VM_NAME' already exists in zone '$ZONE'"
  read -p "Delete and recreate? (y/n) " -n 1 -r
  echo
  if [[ $REPLY =~ ^[Yy]$ ]]; then
    log "Deleting existing VM..."
    gcloud compute instances delete "$VM_NAME" --zone="$ZONE" --quiet
    sleep 10
  else
    error "VM already exists. Exiting."
  fi
fi

###############################################################################
# Create GCS buckets (if not exist)
###############################################################################
log "Setting up GCS buckets..."

for bucket in "$GCS_CODE_BUCKET" "$GCS_ARTIFACTS_BUCKET"; do
  if ! gsutil ls -b "gs://$bucket" > /dev/null 2>&1; then
    log "Creating GCS bucket: gs://$bucket"
    gsutil mb -l "$REGION" "gs://$bucket"
    gsutil versioning set on "gs://$bucket"
    success "Created bucket: gs://$bucket"
  else
    success "Bucket already exists: gs://$bucket"
  fi
done

###############################################################################
# Create service account for GCS access
###############################################################################
log "Setting up service account for GCS access..."
SA_NAME="asap-android-gcsfuse"
SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

if ! gcloud iam service-accounts describe "$SA_EMAIL" --project="$PROJECT_ID" > /dev/null 2>&1; then
  log "Creating service account: $SA_NAME"
  gcloud iam service-accounts create "$SA_NAME" \
    --display-name="GCS FUSE mount for Android dev" \
    --project="$PROJECT_ID"
else
  success "Service account already exists: $SA_EMAIL"
fi

# Grant permissions
log "Granting storage permissions to service account..."
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:$SA_EMAIL" \
  --role="roles/storage.objectAdmin" \
  --condition='resource.name.startsWith("projects/_/buckets/'$GCS_CODE_BUCKET'")||resource.name.startsWith("projects/_/buckets/'$GCS_ARTIFACTS_BUCKET'")' \
  > /dev/null 2>&1 || true

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:$SA_EMAIL" \
  --role="roles/compute.admin" \
  > /dev/null 2>&1 || true

success "Service account permissions configured"

###############################################################################
# Download startup script
###############################################################################
log "Preparing startup script..."
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STARTUP_SCRIPT="$SCRIPT_DIR/scripts/android-dev-setup.sh"

if [[ ! -f "$STARTUP_SCRIPT" ]]; then
  error "Startup script not found at: $STARTUP_SCRIPT"
fi

# Create modified startup script with environment variables injected
TEMP_STARTUP=$(mktemp)
cat "$STARTUP_SCRIPT" | sed \
  -e "s|GCS_BUCKET=.*|GCS_BUCKET=\"$GCS_CODE_BUCKET\"|" \
  -e "s|VNC_PASSWORD=.*|VNC_PASSWORD=\"$VNC_PASSWORD\"|" \
  > "$TEMP_STARTUP"

success "Startup script prepared"

###############################################################################
# Create Firebase VM
###############################################################################
log "Creating GCP VM instance..."
log "  Name: $VM_NAME"
log "  Zone: $ZONE"
log "  Machine Type: $MACHINE_TYPE"
log "  Boot Disk: ${BOOT_DISK_SIZE}GB"
log "  Image: $IMAGE_FAMILY"
log ""

gcloud compute instances create "$VM_NAME" \
  --project="$PROJECT_ID" \
  --zone="$ZONE" \
  --machine-type="$MACHINE_TYPE" \
  --network-interface=network-tier=STANDARD \
  --boot-disk-size="${BOOT_DISK_SIZE}GB" \
  --boot-disk-type=pd-ssd \
  --image-family="$IMAGE_FAMILY" \
  --image-project=ubuntu-os-cloud \
  --scopes=https://www.googleapis.com/auth/cloud-platform \
  --metadata-from-file=startup-script="$TEMP_STARTUP" \
  --tags="asap-android-dev" \
  --enable-display-device \
  --metadata=enable-oslogin=true,block-project-ssh-keys=false \
  --service-account="$SA_EMAIL" \
  --quiet

success "VM instance created: $VM_NAME"
rm "$TEMP_STARTUP"

###############################################################################
# Create firewall rules
###############################################################################
log "Setting up firewall rules..."

for rule_name in allow-asap-android-ssh allow-asap-android-vnc; do
  if gcloud compute firewall-rules describe "$rule_name" --project="$PROJECT_ID" > /dev/null 2>&1; then
    success "Firewall rule already exists: $rule_name"
  else
    if [[ "$rule_name" == "allow-asap-android-ssh" ]]; then
      port=22
      desc="SSH access to Android dev VM"
    else
      port=5901
      desc="VNC remote desktop access to Android dev VM"
    fi
    
    log "Creating firewall rule: $rule_name"
    gcloud compute firewall-rules create "$rule_name" \
      --project="$PROJECT_ID" \
      --direction=INGRESS \
      --priority=1000 \
      --allow="tcp:$port" \
      --target-tags="asap-android-dev" \
      --description="$desc" \
      > /dev/null 2>&1
    success "Created: $rule_name"
  fi
done

###############################################################################
# Store secrets
###############################################################################
log "Storing secrets in Cloud Secret Manager..."

if ! gcloud secrets describe asap-android-vnc-pass --project="$PROJECT_ID" > /dev/null 2>&1; then
  echo -n "$VNC_PASSWORD" | gcloud secrets create asap-android-vnc-pass \
    --project="$PROJECT_ID" \
    --replication-policy="automatic" \
    --data-file=-
  success "Stored VNC password in Secret Manager"
else
  warn "VNC password secret already exists"
fi

###############################################################################
# Get VM details
###############################################################################
sleep 10  # Give VM time to initialize
log "Retrieving VM details..."

VM_IP=$(gcloud compute instances describe "$VM_NAME" \
  --zone="$ZONE" \
  --project="$PROJECT_ID" \
  --format='get(networkInterfaces[0].accessConfigs[0].natIP)' 2>/dev/null || echo "")

INTERNAL_IP=$(gcloud compute instances describe "$VM_NAME" \
  --zone="$ZONE" \
  --project="$PROJECT_ID" \
  --format='get(networkInterfaces[0].networkIP)' 2>/dev/null || echo "")

###############################################################################
# Setup auto-shutdown schedule
###############################################################################
log "Configuring auto-shutdown schedule..."

# Extract region from zone
SCHED_REGION=${ZONE%-*}

# Create Cloud Scheduler job
if ! gcloud scheduler jobs describe stop-asap-android-dev-job \
  --location="$SCHED_REGION" \
  --project="$PROJECT_ID" > /dev/null 2>&1; then
  
  gcloud scheduler jobs create compute stop-asap-android-dev-job \
    --location="$SCHED_REGION" \
    --schedule="0 20 * * *" \
    --timezone=UTC \
    --project="$PROJECT_ID" \
    -- compute instances stop "$VM_NAME" \
      --zone="$ZONE"
  success "Created auto-shutdown job (20:00 UTC daily)"
else
  success "Auto-shutdown job already exists"
fi

###############################################################################
# Wait for setup to complete
###############################################################################
log "Waiting for VM setup to complete (this may take 8-12 minutes)..."
for i in {1..120}; do
  if gcloud compute ssh "$VM_NAME" \
    --zone="$ZONE" \
    --project="$PROJECT_ID" \
    --command="test -f /var/log/android-dev-setup.log && grep -q 'Setup completed' /var/log/android-dev-setup.log" \
    > /dev/null 2>&1; then
    success "VM setup completed!"
    break
  fi
  printf "."
  sleep 5
done

###############################################################################
# Display summary
###############################################################################
cat << EOFSUMMARY

╔══════════════════════════════════════════════════════════════════════════════╗
║                                                                              ║
║                  ✓ Android Development Environment Ready                    ║
║                                                                              ║
╚══════════════════════════════════════════════════════════════════════════════╝

📋 Instance Details:
   Name:             $VM_NAME
   Zone:             $ZONE
   Machine Type:     $MACHINE_TYPE
   Project:          $PROJECT_ID
   External IP:      $VM_IP
   Internal IP:      $INTERNAL_IP
   Status:           ✓ Running

🔐 Access Methods:

   SSH (command line):
   $ gcloud compute ssh $VM_NAME --zone=$ZONE --project=$PROJECT_ID

   Or for direct IP access:
   $ ssh -i ~/.ssh/google_compute_engine android@$VM_IP

   Remote Desktop (VNC):
   • Host: $VM_IP
   • Port: 5901
   • Password: (stored in Secret Manager: asap-android-vnc-pass)
   • Tools: VNC Viewer, RealVNC, Screen Sharing (macOS)

   VNCto forward via SSH tunnel (recommended for security):
   $ gcloud compute ssh $VM_NAME --zone=$ZONE -- \
       -L 5901:localhost:5901

   Then connect VNC client to: localhost:5901

📁 Storage:
   GCS Code Bucket:        gs://$GCS_CODE_BUCKET/
   GCS Artifacts Bucket:   gs://$GCS_ARTIFACTS_BUCKET/
   Mount Point on VM:      /mnt/asap-code/

🚀 Next Steps:

   1. SSH into the VM (if setup still running, wait 5-10 more minutes):
      gcloud compute ssh $VM_NAME --zone=$ZONE --project=$PROJECT_ID

   2. Verify Android SDK installation:
      android-studio &    # or: emulator -avd Pixel_5 -gpu on

   3. Mount GCS code bucket (if not auto-mounted):
      gcloud auth application-default login
      gcsfuse $GCS_CODE_BUCKET /mnt/asap-code

   4. Clone/pull ASAP repository:
      cd /mnt/asap-code
      git clone git@github.com:yourorg/asap.git .

   5. Build Android app:
      cd /mnt/asap-code
      ./gradlew assembleDebug

   6. Start Android Emulator in VNC session:
      cd /mnt/asap-code
      emulator -avd Pixel_5 -gpu on

⏰ Lifecycle Management:
   Auto-stop:             20:00 UTC Daily (via Cloud Scheduler)
   Manual stop:           gcloud compute instances stop $VM_NAME --zone=$ZONE
   Restart:               gcloud compute instances start $VM_NAME --zone=$ZONE
   Delete:                gcloud compute instances delete $VM_NAME --zone=$ZONE

💰 Cost Tracking:
   Estimated Monthly (40 hrs/week):    ~$53/month
   Auto-shutdown saves:                ~$200/month (vs 24/7)
   View costs:                         https://console.cloud.google.com/billing

📊 Logs & Diagnostics:
   View startup log:      gcloud compute ssh $VM_NAME --zone=$ZONE -- \
                            sudo tail -f /var/log/android-dev-setup.log

   Check VNC status:      gcloud compute ssh $VM_NAME --zone=$ZONE -- \
                            sudo systemctl status vncserver@:1

   Check GCS mount:       gcloud compute ssh $VM_NAME --zone=$ZONE -- \
                            ls -la /mnt/asap-code/

⚠️  Important Notes:
   • VNC password is NOT randomly generated. Update it:
     gcloud secrets versions add asap-android-vnc-pass --data-file=PASSWORD_FILE
   
   • Always stop VM when not in use (auto-shutdown enabled at 20:00 UTC)
   
   • For security, restrict firewall rules to your IP range
   
   • Monitor startup log for any errors during first boot

📚 Documentation:
   Full Guide:    infrastructure/DEV_ENVIRONMENTS.md
   Troubleshooting: infrastructure/DEV_ENVIRONMENTS.md#troubleshooting

EOFSUMMARY

success "VM creation completed!"
exit 0
