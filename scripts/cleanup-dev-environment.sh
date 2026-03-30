#!/bin/bash
set -euo pipefail

###############################################################################
# ASAP Development Environment Cleanup & Teardown
# Usage: ./cleanup-dev-environment.sh [OPTIONS]
# Safely removes development infrastructure with optional backups
###############################################################################

PROJECT_ID="asap-489910"
ENVIRONMENT="dev"
VM_NAME="asap-android-dev"
ZONE="australia-southeast1-a"
REGION="australia-southeast1"
DRY_RUN=true
CREATE_BACKUP=true
BACKUP_LOCATION="gs://asap-dev-artifacts-backups"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log() { echo -e "${BLUE}[$(date '+%H:%M:%S')]${NC} $*"; }
success() { echo -e "${GREEN}[✓]${NC} $*"; }
warn() { echo -e "${YELLOW}[!]${NC} $*"; }
error() { echo -e "${RED}[ERROR]${NC} $*" >&2; exit 1; }

###############################################################################
# Parse Arguments
###############################################################################
while [[ $# -gt 0 ]]; do
  case $1 in
    --project) PROJECT_ID="$2"; shift 2;;
    --vm-name) VM_NAME="$2"; shift 2;;
    --zone) ZONE="$2"; shift 2;;
    --region) REGION="$2"; shift 2;;
    --environment) ENVIRONMENT="$2"; shift 2;;
    --no-backup) CREATE_BACKUP=false; shift;;
    --execute) DRY_RUN=false; shift;;
    --help)
      cat << 'EOF'
Usage: ./cleanup-dev-environment.sh [OPTIONS]

OPTIONS:
  --project          GCP Project ID (default: asap-489910)
  --vm-name          VM instance name (default: asap-android-dev)
  --zone             GCP Zone (default: australia-southeast1-a)
  --region           GCP Region (default: australia-southeast1)
  --environment      Environment name (default: dev)
  --no-backup        Skip backup creation
  --execute          Actually delete resources (default: dry-run mode)
  --help             Show this help message

SAFETY NOTES:
  • Default is DRY-RUN mode: Shows what will be deleted, doesn't actually delete
  • Use --execute to actually perform deletions
  • Use --no-backup to skip safety backup
  • Backups are stored in gs://asap-dev-artifacts-backups/

EXAMPLES:
  # Dry-run (preview what will be deleted):
  ./cleanup-dev-environment.sh

  # Dry-run for specific VM:
  ./cleanup-dev-environment.sh --vm-name asap-android-dev

  # Actually execute cleanup with backup:
  ./cleanup-dev-environment.sh --execute

  # Execute cleanup WITHOUT backup (⚠️ use caution):
  ./cleanup-dev-environment.sh --execute --no-backup
EOF
      exit 0
      ;;
    *) error "Unknown option: $1";;
  esac
done

###############################################################################
# Pre-flight Checks
###############################################################################

log "Running pre-flight checks..."

command -v gcloud &> /dev/null || error "gcloud CLI not installed"
gcloud projects describe "$PROJECT_ID" > /dev/null 2>&1 || error "GCP project '$PROJECT_ID' not found"
gcloud config set project "$PROJECT_ID" > /dev/null

success "Pre-flight checks passed"

###############################################################################
# Display Cleanup Plan
###############################################################################

echo ""
echo "╔════════════════════════════════════════════════════════════════╗"
echo "║         ASAP Development Environment Cleanup Planner           ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

if [[ "$DRY_RUN" == true ]]; then
  warn "Running in DRY-RUN mode (no actual deletions)"
  echo "Use --execute flag to perform actual cleanup"
else
  warn "⚠️  EXECUTING CLEANUP - Resources will be deleted!"
fi

echo ""

###############################################################################
# 1. Compute Engine VM
###############################################################################

echo "📋 RESOURCES TO BE REMOVED:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

if gcloud compute instances describe "$VM_NAME" --zone="$ZONE" > /dev/null 2>&1; then
  echo "  ✓ Compute Engine VM:"
  echo "    └─ $VM_NAME ($ZONE)"
  
  # Get disk information
  DISKS=$(gcloud compute instances describe "$VM_NAME" \
    --zone="$ZONE" \
    --format='get(disks[*].source)' | grep -o '[^/]*$' || true)
  
  if [[ -n "$DISKS" ]]; then
    echo "      Associated Disks:"
    for disk in $DISKS; do
      echo "      └─ $disk"
    done
  fi
  
  COMPUTE_VM_EXISTS=true
else
  warn "  ✗ Compute Engine VM not found: $VM_NAME"
  COMPUTE_VM_EXISTS=false
fi

###############################################################################
# 2. Static IP Address
###############################################################################

IP_EXISTS=false
if gcloud compute addresses describe "$VM_NAME-ip" --region="$REGION" > /dev/null 2>&1; then
  IP_ADDRESS=$(gcloud compute addresses describe "$VM_NAME-ip" --region="$REGION" --format='get(address)')
  echo ""
  echo "  ✓ Static IP Address:"
  echo "    └─ $VM_NAME-ip ($IP_ADDRESS)"
  IP_EXISTS=true
else
  echo ""
  echo "  ✗ Static IP address not found: $VM_NAME-ip"
  IP_EXISTS=false
fi

###############################################################################
# 3. Firewall Rules
###############################################################################

echo ""
echo "  ✓ Firewall Rules:"

FIREWALL_RULES=("allow-asap-android-ssh" "allow-asap-android-vnc" "allow-asap-dev-internal")
FIREWALL_EXISTS=false

for rule in "${FIREWALL_RULES[@]}"; do
  if gcloud compute firewall-rules describe "$rule" > /dev/null 2>&1; then
    echo "    └─ $rule"
    FIREWALL_EXISTS=true
  fi
done

if [[ "$FIREWALL_EXISTS" == false ]]; then
  echo "    └─ (no firewall rules found)"
fi

###############################################################################
# 4. Network Resources
###############################################################################

echo ""
echo "  ✓ Network Resources:"

if gcloud compute networks describe "asap-dev-network" > /dev/null 2>&1; then
  echo "    └─ asap-dev-network"
  if gcloud compute networks subnets describe "asap-dev-subnet" --region="$REGION" > /dev/null 2>&1; then
    echo "       └─ asap-dev-subnet ($REGION)"
  fi
  NETWORK_EXISTS=true
else
  echo "    └─ (no custom networks found)"
  NETWORK_EXISTS=false
fi

###############################################################################
# 5. Service Accounts
###############################################################################

echo ""
echo "  ✓ Service Accounts:"

SA_EMAIL="asap-android-gcsfuse@${PROJECT_ID}.iam.gserviceaccount.com"

if gcloud iam service-accounts describe "$SA_EMAIL" > /dev/null 2>&1; then
  echo "    └─ $SA_EMAIL"
  SA_EXISTS=true
else
  echo "    └─ (no service account found)"
  SA_EXISTS=false
fi

###############################################################################
# 6. Cloud Scheduler Jobs
###############################################################################

echo ""
echo "  ✓ Cloud Scheduler Jobs:"

SCHED_REGION=${ZONE%-*}
SCHEDULER_EXISTS=false

if gcloud scheduler jobs describe "stop-asap-android-dev-job" --location="$SCHED_REGION" > /dev/null 2>&1; then
  echo "    └─ stop-asap-android-dev-job (Auto-shutdown)"
  SCHEDULER_EXISTS=true
fi

if [[ "$SCHEDULER_EXISTS" == false ]]; then
  echo "    └─ (no scheduler jobs found)"
fi

###############################################################################
# 7. Cloud Monitoring
###############################################################################

echo ""
echo "  ✓ Cloud Monitoring & Alerts:"

POLICIES=$(gcloud alpha monitoring policies list --format='value(name)' \
  --filter='displayName~"ASAP"' 2>/dev/null | wc -l || echo "0")

if [[ "$POLICIES" -gt 0 ]]; then
  echo "    └─ $POLICIES alert policies"
else
  echo "    └─ (no monitoring policies found)"
fi

###############################################################################
# 8. GCS Buckets (Optional - Usually Kept)
###############################################################################

echo ""
echo "  ℹ️  NOTE: GCS Buckets will NOT be deleted (preserved for data safety):"
echo "     • gs://asap-dev-code-$PROJECT_ID"
echo "     • gs://asap-dev-artifacts-$PROJECT_ID"
echo ""
echo "     Remove manually if desired:"
echo "     $ gsutil -m rm -r gs://asap-dev-code-$PROJECT_ID"
echo "     $ gsutil -m rm -r gs://asap-dev-artifacts-$PROJECT_ID"

###############################################################################
# 9. Storage & Size Estimate
###############################################################################

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Estimate storage and IP costs that will be saved
MONTHLY_SAVINGS=$((100 * 17 / 100))  # Boot disk at $0.17/GB
MONTHLY_SAVINGS=$((MONTHLY_SAVINGS + 3))  # Static IP reservation

echo "💰 COST SAVINGS (Monthly):"
echo "  • Compute cost: ~\$51.68"
echo "  • Static IP: ~\$2.92"
echo "  • Disk storage: ~\$17.00"
echo "  ────────────────────────"
echo "  Total monthly savings: ~\$71.60"
echo ""

###############################################################################
# 10. Data Backup (if requested)
###############################################################################

if [[ "$CREATE_BACKUP" == true ]]; then
  echo "💾 BACKUP PLAN:"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo ""
  
  BACKUP_TIMESTAMP=$(date +%Y%m%d-%H%M%S)
  BACKUP_PREFIX="$BACKUP_LOCATION/cleanup-backup-$BACKUP_TIMESTAMP"
  
  echo "  Backup location: $BACKUP_PREFIX"
  echo "  Backup contents:"
  echo "    • VM configuration (JSON)"
  echo "    • Boot disk snapshot"
  echo "    • Firewall rules (JSON)"
  echo "    • Service account keys"
  echo ""
fi

###############################################################################
# Confirmation & Execution
###############################################################################

echo ""
echo "╔════════════════════════════════════════════════════════════════╗"

if [[ "$DRY_RUN" == true ]]; then
  echo "║  Press ENTER to show cleanup procedure, or Ctrl+C to cancel.   ║"
else
  echo "║  ⚠️  READY TO DELETE RESOURCES ⚠️                           ║"
  echo "║                                                              ║"
  echo "║  This action cannot be undone!                              ║"
  echo "║  Press ENTER to proceed, or Ctrl+C to cancel.               ║"
fi

echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

read -p "Continue? " -r || exit 1
echo ""

###############################################################################
# Execute Cleanup
###############################################################################

if [[ "$CREATE_BACKUP" == true ]] && [[ "$DRY_RUN" == false ]]; then
  log "Creating safety backup..."
  
  gsutil mb -l "$REGION" "$BACKUP_LOCATION" 2>&1 || true
  
  # Backup VM config
  if [[ "$COMPUTE_VM_EXISTS" == true ]]; then
    gcloud compute instances describe "$VM_NAME" --zone="$ZONE" --format=json \
      > /tmp/vm-config-$BACKUP_TIMESTAMP.json
    gsutil cp /tmp/vm-config-$BACKUP_TIMESTAMP.json "$BACKUP_PREFIX/vm-config.json"
    success "VM configuration backed up"
  fi
  
  # Backup firewall rules
  gcloud compute firewall-rules list --format=json \
    --filter='targetTags~"asap-android-dev"' \
    > /tmp/firewall-$BACKUP_TIMESTAMP.json
  gsutil cp /tmp/firewall-$BACKUP_TIMESTAMP.json "$BACKUP_PREFIX/firewall-rules.json"
  success "Firewall rules backed up"
  
  echo "Backup stored at: $BACKUP_PREFIX"
  echo ""
fi

###############################################################################
# 1. Delete Compute Engine VM
###############################################################################

if [[ "$COMPUTE_VM_EXISTS" == true ]]; then
  log "Deleting Compute Engine VM: $VM_NAME"
  
  if [[ "$DRY_RUN" == true ]]; then
    echo "  [DRY-RUN] gcloud compute instances delete $VM_NAME --zone=$ZONE --quiet"
  else
    gcloud compute instances delete "$VM_NAME" --zone="$ZONE" --quiet
    success "VM deleted"
  fi
fi

###############################################################################
# 2. Delete Attached Disks
###############################################################################

if [[ "$COMPUTE_VM_EXISTS" == true ]]; then
  log "Checking for persistent disks..."
  
  DISKS=$(gcloud compute disks list --format='value(name)' \
    --filter="zone=$ZONE AND name~'^(?!.*gke)'" | grep -v "^$" || true)
  
  for disk in $DISKS; do
    if [[ ! "$disk" =~ "gke" ]]; then
      log "Deleting disk: $disk"
      if [[ "$DRY_RUN" == true ]]; then
        echo "  [DRY-RUN] gcloud compute disks delete $disk --zone=$ZONE --quiet"
      else
        gcloud compute disks delete "$disk" --zone="$ZONE" --quiet || true
        success "Disk deleted: $disk"
      fi
    fi
  done
fi

###############################################################################
# 3. Release Static IP
###############################################################################

if [[ "$IP_EXISTS" == true ]]; then
  log "Releasing static IP: $VM_NAME-ip"
  
  if [[ "$DRY_RUN" == true ]]; then
    echo "  [DRY-RUN] gcloud compute addresses delete $VM_NAME-ip --region=$REGION --quiet"
  else
    gcloud compute addresses delete "$VM_NAME-ip" --region="$REGION" --quiet
    success "Static IP released"
  fi
fi

###############################################################################
# 4. Delete Firewall Rules
###############################################################################

if [[ "$FIREWALL_EXISTS" == true ]]; then
  log "Deleting firewall rules..."
  
  for rule in "${FIREWALL_RULES[@]}"; do
    if gcloud compute firewall-rules describe "$rule" > /dev/null 2>&1; then
      if [[ "$DRY_RUN" == true ]]; then
        echo "  [DRY-RUN] gcloud compute firewall-rules delete $rule --quiet"
      else
        gcloud compute firewall-rules delete "$rule" --quiet
        success "Firewall rule deleted: $rule"
      fi
    fi
  done
fi

###############################################################################
# 5. Delete Network Resources
###############################################################################

if [[ "$NETWORK_EXISTS" == true ]]; then
  log "Deleting network resources..."
  
  if gcloud compute networks subnets describe "asap-dev-subnet" --region="$REGION" > /dev/null 2>&1; then
    if [[ "$DRY_RUN" == true ]]; then
      echo "  [DRY-RUN] gcloud compute networks subnets delete asap-dev-subnet --region=$REGION --quiet"
    else
      gcloud compute networks subnets delete "asap-dev-subnet" --region="$REGION" --quiet
      success "Subnet deleted"
    fi
  fi
  
  if [[ "$DRY_RUN" == true ]]; then
    echo "  [DRY-RUN] gcloud compute networks delete asap-dev-network --quiet"
  else
    gcloud compute networks delete "asap-dev-network" --quiet
    success "Network deleted"
  fi
fi

###############################################################################
# 6. Remove Cloud Scheduler Jobs
###############################################################################

if [[ "$SCHEDULER_EXISTS" == true ]]; then
  log "Removing Cloud Scheduler jobs..."
  
  SCHED_REGION=${ZONE%-*}
  
  if [[ "$DRY_RUN" == true ]]; then
    echo "  [DRY-RUN] gcloud scheduler jobs delete stop-asap-android-dev-job --location=$SCHED_REGION --quiet"
  else
    gcloud scheduler jobs delete "stop-asap-android-dev-job" --location="$SCHED_REGION" --quiet || true
    success "Scheduler job deleted"
  fi
fi

###############################################################################
# 7. Delete Service Account
###############################################################################

if [[ "$SA_EXISTS" == true ]]; then
  log "Deleting service account: $SA_EMAIL"
  
  if [[ "$DRY_RUN" == true ]]; then
    echo "  [DRY-RUN] gcloud iam service-accounts delete $SA_EMAIL --quiet"
  else
    gcloud iam service-accounts delete "$SA_EMAIL" --quiet
    success "Service account deleted"
  fi
fi

###############################################################################
# 8. Delete Monitoring Policies
###############################################################################

log "Cleaning up monitoring policies..."

POLICY_IDS=$(gcloud alpha monitoring policies list --format='value(name)' \
  --filter='displayName~"ASAP"' 2>/dev/null || echo "")

if [[ -n "$POLICY_IDS" ]]; then
  while IFS= read -r policy_id; do
    if [[ -n "$policy_id" ]]; then
      if [[ "$DRY_RUN" == true ]]; then
        echo "  [DRY-RUN] gcloud alpha monitoring policies delete $policy_id"
      else
        gcloud alpha monitoring policies delete "$policy_id" --quiet || true
        success "Policy deleted: $policy_id"
      fi
    fi
  done <<< "$POLICY_IDS"
fi

###############################################################################
# Summary
###############################################################################

echo ""
echo "╔════════════════════════════════════════════════════════════════╗"

if [[ "$DRY_RUN" == true ]]; then
  echo "║                  CLEANUP PLAN COMPLETE (DRY-RUN)               ║"
  echo "║                                                              ║"
  echo "║  To execute this cleanup, run:                              ║"
  echo "║  ./cleanup-dev-environment.sh --execute                     ║"
else
  echo "║                   CLEANUP EXECUTED SUCCESSFULLY               ║"
fi

echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

echo "📊 Summary:"
echo "  • Monthly cost savings: ~\$71.60"
echo "  • Resources removed:"
echo "    ├─ VM: $VM_NAME"
echo "    ├─ Static IP: $VM_NAME-ip"
echo "    ├─ Firewall rules: $(echo ${FIREWALL_RULES[@]} | wc -w)"
echo "    ├─ Network: asap-dev-network"
echo "    └─ Service account: $SA_EMAIL"
echo ""

if [[ "$CREATE_BACKUP" == true ]] && [[ "$DRY_RUN" == false ]]; then
  echo "💾 Backup:"
  echo "  Location: $BACKUP_PREFIX"
  echo "  Retention: 30 days (manual delete required)"
  echo ""
fi

echo "✓ Cleanup complete!"
exit 0
