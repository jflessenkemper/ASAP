# ASAP Development Environments Infrastructure

## Overview

Production-ready infrastructure-as-code and automated deployment for iOS and Android development environments in the cloud:

- **Android**: GCP VM-based (Ubuntu 22.04), 8 vCPU / 32GB RAM
- **iOS**: macOS via MacStadium (managed cloud)
- **Access**: SSH + VNC (remote desktop)
- **Cost**: ~$195/month (40 hrs/week development)
- **Auto-management**: Scheduled shutdown, cost monitoring, backups

---

## 📁 Files in This Directory

### Documentation
- **`DEV_ENVIRONMENTS.md`** ⭐ **START HERE**
  - Complete architecture & design decisions
  - Detailed setup instructions for both Android & iOS
  - Cost breakdown & optimization strategies
  - Comprehensive troubleshooting guide

- **`QUICK_START.md`**
  - Common everyday tasks (build APK, run emulator, etc.)
  - Quick access & credential management
  - 5-minute getting started guide
  - Command reference cheatsheet

### Implementation Scripts (in `../scripts/`)
- **`gcp-android-dev-create.sh`**
  - Automated Android VM creation on GCP
  - One-command setup (handles network, firewall, secrets)
  - Validation and status reporting

- **`android-dev-setup.sh`**
  - Runs on VM startup (as startup script)
  - Installs Android SDK, Studio, build tools, VNC, etc.
  - GCS mounting, monitoring agent setup
  - ~8-12 minute full environment initialization

- **`monitor-costs.sh`**
  - Real-time cost analysis & reporting
  - Estimates monthly spend by component
  - Generates JSON/CSV export for billing systems
  - Cost optimization recommendations

- **`cleanup-dev-environment.sh`**
  - Safe environment teardown with optional backups
  - Dry-run mode to preview deletions
  - Removes VM, network, firewall, service accounts
  - Saves ~$71.60/month when not in use

### Infrastructure as Code (in `../terraform/`)
- **`gcp-dev-environments.tf`**
  - Complete Terraform definition
  - GCS buckets, service accounts, IAM roles
  - VM provisioning with networking
  - Cloud Scheduler auto-shutdown
  - Monitoring alerts

- **`asap.tfvars`**
  - Terraform variables configuration
  - Customize machine types, budgets, auto-stop times
  - Single source of truth for IaC

---

## 🚀 Quick Start (Choose Your Path)

### Path 1: Automated Setup (Recommended)
```bash
# From project root
chmod +x scripts/gcp-android-dev-create.sh
./scripts/gcp-android-dev-create.sh \
  --project asap-489910 \
  --vnc-password YourSecurePassword \
  --execute

# ~5 minutes total:
# • Creates GCS buckets
# • Provisions Android VM
# • Configures firewall, IAM, monitoring
# • Installation completes after ~8-12 min
```

### Path 2: Infrastructure as Code (Terraform)
```bash
cd terraform/
terraform init
terraform plan -var-file=asap.tfvars
terraform apply -var-file=asap.tfvars

# Best for reproducibility & cost tracking
# Full audit trail via terraform state
```

### Path 3: Manual Setup
See **`DEV_ENVIRONMENTS.md`** → Section 4 (Implementation)

---

## 📋 Architecture

```
┌──────────────────────────────────────────────────────────────┐
│            ASAP Development Environments                     │
│                   GCP (asap-489910)                          │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  ANDROID DEV VM                 iOS DEV (MacStadium)         │
│  ├─ n2-custom-8-32GB           ├─ M1 Mac Mini              │
│  ├─ Ubuntu 22.04               ├─ macOS 14.x              │
│  ├─ Android SDK + Studio        ├─ Xcode + Simulators     │
│  ├─ Emulator (KVM accel)        ├─ Expo CLI, CocoaPods    │
│  ├─ VNC Server (5901)           ├─ VNC + SSH              │
│  └─ GCS FUSE mount              └─ Tailscale VPN         │
│                                                               │
│  Networking                     Shared Services             │
│  ├─ VPC (asap-dev-network)      ├─ GCS buckets              │
│  ├─ Subnet (asap-dev-subnet)    │  ├─ asap-dev-code/      │
│  ├─ Firewall rules              │  └─ asap-dev-artifacts/ │
│  │  ├─ SSH (22)                │  ├─ Cloud SQL (dev DB)  │
│  │  ├─ VNC (5901)              │  ├─ Secrets Manager     │
│  │  └─ Internal traffic        │  └─ Cloud Monitoring    │
│  └─ Static IP address           └─ Cost tracking          │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

---

## 💰 Cost Model

### Monthly Costs (40 hrs/week development usage)

| Component | Unit | Monthly |
|-----------|------|---------|
| Android VM (compute) | 160 hrs @ $0.197/hr | $31.49 |
| Boot Disk (100GB SSD) | 100 GB @ $0.17/GB | $17.00 |
| GCS Storage | 50GB @ $0.020/GB | $1.00 |
| GCS Egress | 10GB @ $0.12/GB | $1.20 |
| Static IP (optional) | 1 IP | $2.92 |
| **Android Subtotal** | | **$53.61** |
| **iOS (MacStadium)** | 160 hrs @ $0.89/hr | **$142.40** |
| **TOTAL** | | **~$196/month** |

### Scaling Examples
- **8 hrs/week (occasional)**: ~$43/month
- **80 hrs/week (intensive)**: ~$372/month
- **24/7 always-on**: ~$900/month ⚠️ (not recommended)

### Cost Savings
- ✅ Auto-shutdown at 20:00 UTC saves ~$200/month vs 24/7
- ✅ Use preemptible VMs for CI/CD builds (~50% savings)
- ✅ Leverage EAS Build (cloud) instead of local machines
- ✅ Set up cost alerts to catch runaway spending

---

## 🔐 Security Checklist

- [ ] Firewall rules restrict SSH/VNC to your IP block (not 0.0.0.0/0)
- [ ] Service account keys stored only in Secret Manager + GitHub Secrets
- [ ] VNC password changed every 90 days
- [ ] OS Login enabled for IAM-based SSH access
- [ ] GCS buckets set to private (block public access)
- [ ] Cloud SQL only accessible via Private IP
- [ ] Build artifacts never contain secrets
- [ ] Code reviewed before push to GCS
- [ ] Monitoring alerts configured for unusual resources
- [ ] Backups tested (can restore from snapshots)

---

## 📊 Monitoring & Alerts

### Auto-configured
- ✅ CPU usage > 80% → Email alert
- ✅ Memory usage > 85% → Email alert
- ✅ Auto-shutdown at 20:00 UTC daily

### Manual Setup (Recommended)
```bash
# Set budget alerts
GCP Console → Billing → Budgets & Alerts
# • Alert at 50%, 90%, 100% of $300/month budget

# Monitor VM performance
GCP Console → Cloud Monitoring → Dashboards
# • CPU, memory, disk I/O
# • Network in/out
```

---

## 🛠️ Common Operations

### Start Android Development

```bash
# Create VM (first time)
./scripts/gcp-android-dev-create.sh --execute

# Start VM (next days)
gcloud compute instances start asap-android-dev \
  --zone=australia-southeast1-a

# SSH in
gcloud compute ssh asap-android-dev \
  --zone=australia-southeast1-a

# Open VNC (GUI)
VNC client → [IP]:5901
```

### Build & Deploy

```bash
# Inside Android VM:
cd /mnt/asap-code
git pull origin develop

# Build
./gradlew assembleDebug

# Upload artifact
gsutil cp app/build/outputs/apk/debug/*.apk \
  gs://asap-dev-artifacts/android/apk/
```

### Monitor Costs

```bash
./scripts/monitor-costs.sh --project asap-489910
# → View JSON for integration
./scripts/monitor-costs.sh --format json > costs.json
```

### Clean Up (Save Money)

```bash
# Safe cleanup with backup (dry-run first):
./scripts/cleanup-dev-environment.sh

# Actually execute:
./scripts/cleanup-dev-environment.sh --execute
# → Backups stored in gs://asap-dev-artifacts-backups/
```

---

## 📖 Documentation by Task

| Task | Document | Section |
|------|----------|---------|
| First-time setup | DEV_ENVIRONMENTS.md | 4.1–4.4 |
| iOS setup on MacStadium | DEV_ENVIRONMENTS.md | 2 |
| Network & security | DEV_ENVIRONMENTS.md | 3 |
| Troubleshooting | DEV_ENVIRONMENTS.md | 8 |
| Daily workflow | QUICK_START.md | Android/iOS sections |
| Build APK | QUICK_START.md | Common Tasks |
| Cost monitoring | QUICK_START.md | Monitoring & Costs |
| Emergency recovery | QUICK_START.md | Troubleshooting |

---

## 🔄 Workflow Examples

### Daily Development (Android)
```
Morning:
1. gcloud compute instances start asap-android-dev --zone=australia-southeast1-a
2. gcloud compute ssh asap-android-dev --zone=australia-southeast1-a
3. cd /mnt/asap-code && git pull origin develop
4. Open VNC: VNC viewer → [IP]:5901

Afternoon:
5. Make code changes, test with emulator
6. Commit & push: git push origin develop

Evening:
7. VM auto-stops at 20:00 UTC (saves money)
```

### Weekly Cost Review
```bash
# Every Friday:
./scripts/monitor-costs.sh --format json > week-costs.json

# Check for anomalies:
# • CPU > 80% (build running? emulator stuck?)
# • Egress > 50GB (unexpected downloads?)
# • Storage > 100GB (old artifacts not cleaned?)

# Email team: "Week costs: $12.50 (on track for $53/month)"
```

### Month-End Cleanup
```bash
# 1. Remove old artifacts
gsutil ls gs://asap-dev-artifacts/android/apk/ | grep -E "202[0-5]" | \
  gsutil rm -I

# 2. Verify backups
gsutil ls gs://asap-dev-artifacts-backups/ | wc -l

# 3. Review costs
./scripts/monitor-costs.sh

# 4. Update team on next month's forecast
```

---

## ⚠️ Critical Notes

### DO ✅
- Start/stop VMs regularly to control costs
- Use auto-shutdown scheduling (20:00 UTC)
- Review costs monthly
- Keep GCS code bucket backed up
- Use Secret Manager for credentials
- Document infrastructure changes

### DON'T ❌
- Leave VM running 24/7 (costs ~$3k/month)
- Store secrets in code or metadata
- Skip firewall restrictions (VNC/SSH to 0.0.0.0/0)
- Delete GCS buckets without backup
- Modify startup scripts without testing
- Share service account keys in chat/email

---

## 🆘 Support

**For issues:**
1. Check QUICK_START.md → Troubleshooting
2. Check DEV_ENVIRONMENTS.md → Troubleshooting
3. Review logs: `gcloud compute instances get-serial-port-output ...`
4. Contact DevOps: devops@your-org.com

**Emergency (lost VM):**
- Backups exist in: `gs://asap-dev-artifacts-backups/`
- Recreate: `./scripts/gcp-android-dev-create.sh --execute`

---

## 📝 Best Practices

### Infrastructure Updates
- Always test changes in Terraform first (terraform plan)
- Use git to track IaC changes
- Tag releases: `git tag v1.0-infrastructure`

### Code Push
- Code synced automatically via GCS FUSE
- Always pull before starting work
- Push when done (pushes to GCS automatically)

### Monitoring
- Check costs weekly
- Set budget alerts (50%, 90%, 100%)
- Monitor VM metrics for unusual patterns

### Backups & Recovery
- GCS buckets have version history (30-day retention)
- Boot disk snapshots created before major changes
- Service account keys rotated every 90 days

---

## 📞 Team Checklist

### For Project Leads
- [ ] Terraform initialized & tested
- [ ] Team has VPN access to GCP
- [ ] Budget alerts configured ($300/month)
- [ ] Backup restore procedure documented
- [ ] On-call rotation established

### For DevOps Engineers
- [ ] Android VM provisioning tested end-to-end
- [ ] iOS MacStadium account created & configured
- [ ] Cost monitoring dashboard set up
- [ ] Runbooks for common issues written
- [ ] Team trained on startup/shutdown procedures

### For Developers
- [ ] Can SSH into Android VM
- [ ] Can open VNC for GUI access
- [ ] Can build & test APK locally
- [ ] Know how to access GitHub via SSH
- [ ] Know monthly cost & auto-shutdown time

---

**Last Updated:** March 30, 2026  
**Maintained by:** DevOps Team  
**Status:** ✅ Production Ready
