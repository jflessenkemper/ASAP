#!/bin/bash
set -euo pipefail

###############################################################################
# ASAP Development Environment Cost Monitoring
# Usage: ./monitor-costs.sh [OPTIONS]
# Tracks compute, storage, and network costs for dev VMs
###############################################################################

PROJECT_ID="asap-489910"
BILLING_ACCOUNT=""
OUTPUT_FORMAT="table"  # table, json, csv

# Colors
BLUE='\033[0;34m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log() { echo -e "${BLUE}[INFO]${NC} $*"; }
success() { echo -e "${GREEN}[✓]${NC} $*"; }
warn() { echo -e "${YELLOW}[!]${NC} $*"; }
error() { echo -e "${RED}[ERROR]${NC} $*" >&2; exit 1; }

###############################################################################
# Parse Arguments
###############################################################################
while [[ $# -gt 0 ]]; do
  case $1 in
    --project) PROJECT_ID="$2"; shift 2;;
    --billing-account) BILLING_ACCOUNT="$2"; shift 2;;
    --format) OUTPUT_FORMAT="$2"; shift 2;;
    --help)
      cat << 'EOF'
Usage: ./monitor-costs.sh [OPTIONS]

OPTIONS:
  --project           GCP Project ID (default: asap-489910)
  --billing-account   Billing Account ID (optional, for detailed cost analysis)
  --format            Output format: table, json, csv (default: table)
  --help              Show this help message

EXAMPLES:
  # Quick cost summary
  ./monitor-costs.sh

  # JSON format for integration
  ./monitor-costs.sh --format json

  # Detailed analysis with billing account
  ./monitor-costs.sh --billing-account 010ABC-DEF000-GHI001
EOF
      exit 0
      ;;
    *) error "Unknown option: $1";;
  esac
done

###############################################################################
# Configuration
###############################################################################

# Date range for cost analysis (last 30 days)
END_DATE=$(date +%Y-%m-%d)
START_DATE=$(date -d "30 days ago" +%Y-%m-%d)

# Resources to track
RESOURCES=(
  "asap-android-dev"
)

###############################################################################
# Functions
###############################################################################

# Get current VM running status and uptime estimate
get_vm_status() {
  local vm_name=$1
  local zone="australia-southeast1-a"
  
  if gcloud compute instances describe "$vm_name" \
    --project="$PROJECT_ID" \
    --zone="$zone" > /dev/null 2>&1; then
    
    local status=$(gcloud compute instances describe "$vm_name" \
      --project="$PROJECT_ID" \
      --zone="$zone" \
      --format='get(status)' 2>/dev/null || echo "UNKNOWN")
    
    echo "$status"
  else
    echo "NOT_FOUND"
  fi
}

# Estimate hourly cost for VM
estimate_vm_hourly_cost() {
  local machine_type=$1
  # Pricing based on n2-custom-8-32768 in australia-southeast1
  # ~$0.1968/hour
  case "$machine_type" in
    n2-custom-8-32768) echo "0.1968";;
    n2-standard-4) echo "0.0961";;
    n2-standard-8) echo "0.1923";;
    *) echo "0.2000";;  # Default estimate
  esac
}

# Get GCS bucket storage size
get_bucket_size() {
  local bucket=$1
  
  if gsutil ls -b "gs://$bucket" > /dev/null 2>&1; then
    gsutil du -sh "gs://$bucket" 2>/dev/null | awk '{print $(NF-1)}' || echo "0KB"
  else
    echo "NOT_FOUND"
  fi
}

# Query BigQuery for costs (requires billing export)
query_costs_from_bigquery() {
  if [[ -z "$BILLING_ACCOUNT" ]]; then
    warn "Billing Account not provided. Running basic cost estimation only."
    return
  fi
  
  log "Querying detailed costs from BigQuery..."
  
  # This requires BigQuery dataset setup for billing export
  # See: https://cloud.google.com/billing/docs/how-to/export-data-bigquery
}

###############################################################################
# Main Cost Analysis
###############################################################################

echo ""
echo "╔════════════════════════════════════════════════════════════════╗"
echo "║            ASAP Development Environment Cost Analysis          ║"
echo "║                   Project: $PROJECT_ID                       ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

###############################################################################
# 1. Compute Engine Costs (VMs)
###############################################################################

log "Analyzing Compute Engine costs..."
echo ""
echo "📊 COMPUTE ENGINE (Virtual Machines):"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

total_monthly_compute=0

for resource in "${RESOURCES[@]}"; do
  VM_NAME="$resource"
  ZONE="australia-southeast1-a"
  
  status=$(get_vm_status "$VM_NAME")
  
  if [[ "$status" == "NOT_FOUND" ]]; then
    warn "VM '$VM_NAME' not found"
    continue
  fi
  
  # Get VM details
  VM_DETAILS=$(gcloud compute instances describe "$VM_NAME" \
    --project="$PROJECT_ID" \
    --zone="$ZONE" \
    --format='json' 2>/dev/null || echo "{}")
  
  MACHINE_TYPE=$(echo "$VM_DETAILS" | grep -o 'n2[^"]*' | head -1 || echo "UNKNOWN")
  BOOT_DISK_SIZE=$(echo "$VM_DETAILS" | grep -o '"sizeGb": "[^"]*' | head -1 | cut -d'"' -f4 || echo "0")
  
  # Cost calculation
  HOURLY_RATE=$(estimate_vm_hourly_cost "$MACHINE_TYPE")
  
  # Estimate: 40 hours/week = 160 hours/month
  MONTHLY_USAGE_HOURS=160
  MONTHLY_COMPUTE_COST=$(awk "BEGIN {print $HOURLY_RATE * $MONTHLY_USAGE_HOURS}")
  
  # Disk cost: $0.17/GB/month for pd-ssd
  MONTHLY_DISK_COST=$(awk "BEGIN {print $BOOT_DISK_SIZE * 0.17}")
  
  TOTAL_MONTHLY=$(awk "BEGIN {print $MONTHLY_COMPUTE_COST + $MONTHLY_DISK_COST}")
  total_monthly_compute=$(awk "BEGIN {print $total_monthly_compute + $TOTAL_MONTHLY}")
  
  printf "%-25s | %-20s | %s\n" "Instance" "Machine Type" "Status"
  printf "%-25s | %-20s | %s\n" "└─ $VM_NAME" "$MACHINE_TYPE" "$status"
  echo ""
  printf "%-25s | %-20s\n" "  Hourly Rate" "\$$HOURLY_RATE"
  printf "%-25s | %-20s\n" "  Monthly Usage (est.)" "${MONTHLY_USAGE_HOURS} hours"
  printf "%-25s | %-20s\n" "  Compute Cost (est.)" "\$$(printf '%.2f' $MONTHLY_COMPUTE_COST)"
  printf "%-25s | %-20s\n" "  Boot Disk (${BOOT_DISK_SIZE}GB @\$0.17/GB)" "\$$(printf '%.2f' $MONTHLY_DISK_COST)"
  printf "%-25s | %-20s\n" "  Total Monthly (est.)" "──────────────"
  printf "%-25s | %-20s\n" "  " "\$$(printf '%.2f' $TOTAL_MONTHLY)"
  echo ""
done

echo "Total Compute Cost (estimated): \$$(printf '%.2f' $total_monthly_compute)/month"
echo ""

###############################################################################
# 2. Cloud Storage Costs (GCS Buckets)
###############################################################################

log "Analyzing Cloud Storage costs..."
echo ""
echo "💾 CLOUD STORAGE (GCS Buckets):"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

BUCKETS=("asap-dev-code" "asap-dev-artifacts")
total_monthly_storage=0

for bucket in "${BUCKETS[@]}"; do
  bucket_full="$bucket-$PROJECT_ID"
  size=$(get_bucket_size "$bucket_full")
  
  if [[ "$size" == "NOT_FOUND" ]]; then
    warn "Bucket '$bucket_full' not found or not accessible"
    continue
  fi
  
  # Extract numeric value and convert to GB
  size_bytes=$(echo "$size" | sed 's/[^0-9.]//g')
  size_unit=$(echo "$size" | sed 's/[0-9.]//g')
  
  case "$size_unit" in
    KB) size_gb=$(awk "BEGIN {print $size_bytes / 1024 / 1024}");;
    MB) size_gb=$(awk "BEGIN {print $size_bytes / 1024}");;
    GB) size_gb=$size_bytes;;
    TB) size_gb=$(awk "BEGIN {print $size_bytes * 1024}");;
    *) size_gb=0;;
  esac
  
  # Storage cost: $0.020/GB/month for standard
  monthly_storage_cost=$(awk "BEGIN {print $size_gb * 0.020}")
  total_monthly_storage=$(awk "BEGIN {print $total_monthly_storage + $monthly_storage_cost}")
  
  printf "%-30s | Size: %-10s | Cost: \$%.2f/month\n" "$bucket_full" "$size" "$monthly_storage_cost"
done

echo ""
echo "Total Storage Cost (estimated): \$$(printf '%.2f' $total_monthly_storage)/month"
echo ""

###############################################################################
# 3. Network Costs
###############################################################################

log "Analyzing Network costs..."
echo ""
echo "🌐 NETWORK & DATA TRANSFER:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Estimate based on typical usage
# Ingress: free
# Egress to internet: $0.12/GB
# Egress between regions: $0.02/GB

ESTIMATED_EGRESS_GB=10  # Typical build artifacts download
EGRESS_COST=$(awk "BEGIN {print $ESTIMATED_EGRESS_GB * 0.12}")

printf "%-30s | %-15s | \$%.2f/month\n" "Egress to Internet (est.)" "${ESTIMATED_EGRESS_GB}GB" "$EGRESS_COST"
printf "%-30s | %-15s | \$0.00/month\n" "Ingress (always free)" "-"

echo ""
echo "Total Network Cost (estimated): \$$(printf '%.2f' $EGRESS_COST)/month"
echo ""

###############################################################################
# 4. Summary & Recommendations
###############################################################################

TOTAL_COST=$(awk "BEGIN {print $total_monthly_compute + $total_monthly_storage + $EGRESS_COST}")

echo ""
echo "╔════════════════════════════════════════════════════════════════╗"
echo "║                    COST SUMMARY                                ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""
echo "  Compute Engine:"
printf "    %-35s \$%.2f/month\n" "(VM + Disk)" "$total_monthly_compute"
echo ""
echo "  Cloud Storage:"
printf "    %-35s \$%.2f/month\n" "(GCS Buckets)" "$total_monthly_storage"
echo ""
echo "  Network & Data Transfer:"
printf "    %-35s \$%.2f/month\n" "" "$EGRESS_COST"
echo ""
echo "  ────────────────────────────────────────────────────────────"
echo "  TOTAL ESTIMATED MONTHLY COST:    \$$(printf '%.2f' $TOTAL_COST)"
echo "  ────────────────────────────────────────────────────────────"
echo ""

###############################################################################
# 5. Cost Optimization Recommendations
###############################################################################

echo "💡 COST OPTIMIZATION RECOMMENDATIONS:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

echo "  🔹 Use Preemptible VMs (if building via CI/CD instead)"
printf "     Potential savings: ~50%% (Save \$%.2f/month)\n" $(awk "BEGIN {print $total_monthly_compute / 2}")
echo ""

echo "  🔹 Leverage EAS Build (cloud-based builds)"
printf "     Reduces VM usage: Save \$%.2f/month by running builds remotely\n" $(awk "BEGIN {print $total_monthly_compute * 0.6}")
echo ""

echo "  🔹 Enable Cloud CDN for artifact distribution"
echo "     Potential savings: ~20% on egress"
echo ""

echo "  🔹 Clean up old build artifacts"
printf "     Current artifacts size: (review via: gsutil du -h gs://asap-dev-artifacts)\n"
echo ""

echo "  🔹 Set up cost alerts in Cloud Billing"
echo "     Alert when spending exceeds \$400/month"
echo ""

###############################################################################
# 6. Action Items
###############################################################################

echo ""
echo "📋 NEXT STEPS:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "  1. Set up Cloud Billing Budget Alerts:"
echo "     https://console.cloud.google.com/billing"
echo ""
echo "  2. Enable BigQuery export for detailed cost breakdown:"
echo "     Billing → Billing Export → Setup BigQuery"
echo ""
echo "  3. Review VM usage patterns:"
echo "     gcloud compute instances list --project=$PROJECT_ID"
echo ""
echo "  4. Analyze network costs:"
echo "     Cloud Monitoring → Network Analytics"
echo ""

###############################################################################
# 7. Export Results
###############################################################################

if [[ "$OUTPUT_FORMAT" == "json" ]]; then
  cat << EOF
{
  "project_id": "$PROJECT_ID",
  "data_date": "$(date -Iseconds)",
  "costs": {
    "compute": $total_monthly_compute,
    "storage": $total_monthly_storage,
    "network": $EGRESS_COST,
    "total": $TOTAL_COST
  },
  "currency": "USD",
  "period_days": 30
}
EOF
elif [[ "$OUTPUT_FORMAT" == "csv" ]]; then
  echo "Component,Cost (USD)"
  echo "Compute Engine,$total_monthly_compute"
  echo "Cloud Storage,$total_monthly_storage"
  echo "Network & Data Transfer,$EGRESS_COST"
  echo "Total,$TOTAL_COST"
fi

echo ""
success "Cost analysis complete!"
