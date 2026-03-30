# Quick Reference & Getting Started Guide

**ASAP Development Environments | iOS + Android Setup**

---

## 🚀 Getting Started (5 minutes)

### For Team Leads / DevOps Engineers

**1. Set up Android environment (first time only):**
```bash
cd ~/ASAP
chmod +x scripts/gcp-android-dev-create.sh
./scripts/gcp-android-dev-create.sh \
  --project asap-489910 \
  --zone australia-southeast1-a \
  --vnc-password YourSecurePassword123 \
  --execute
```

**2. Set up iOS environment (manual, one-time):**
```bash
# Visit MacStadium.com → Create Instance → M1 Mac Mini
# SSH and run setup (see DEV_ENVIRONMENTS.md Section 2.3)
ssh admin@<mac-ip>
# ... follow setup steps
```

**3. Verify everything works:**
```bash
# Check Android VM
gcloud compute instances describe asap-android-dev --zone=australia-southeast1-a

# Check VNC
gcloud compute ssh asap-android-dev --zone=australia-southeast1-a -- \
  sudo systemctl status vncserver@:1
```

---

### For Developers (Daily Use)

**Morning: Start work**
```bash
# Android Dev
gcloud compute instances start asap-android-dev --zone=australia-southeast1-a
gcloud compute ssh asap-android-dev --zone=australia-southeast1-a

# Inside VM, pull latest code:
cd /mnt/asap-code
git pull origin develop

# Open VNC to see GUI
# Local: vnc://<VM_IP>:5901 in VNC viewer
```

**Evening: Stop work (saves $$$)**
```bash
# Android auto-stops at 20:00 UTC (configured)
# Or manually:
gcloud compute instances stop asap-android-dev --zone=australia-southeast1-a

# iOS (MacStadium): Idle auto-shutdown after 30 min
```

---

## 📋 Common Tasks

### Android: Build Debug APK

```bash
# SSH into Android VM
gcloud compute ssh asap-android-dev --zone=australia-southeast1-a

# Inside VM:
cd /mnt/asap-code
./gradlew assembleDebug

# Output: app/build/outputs/apk/debug/app-debug.apk

# Upload to GCS for testing
gsutil cp app/build/outputs/apk/debug/*.apk \
  gs://asap-dev-artifacts/android/apk/
```

### Android: Start Emulator

```bash
# SSH into Android VM (open two terminals)
# Terminal 1: Start VNC session for GUI
gcloud compute ssh asap-android-dev --zone=australia-southeast1-a

# Terminal 2: Forward VNC port via SSH tunnel
gcloud compute ssh asap-android-dev --zone=australia-southeast1-a -- \
  -L 5901:localhost:5901

# In VNC viewer (Terminal 1 output):
emulator -avd Pixel_5 -gpu on

# Or headless:
emulator -avd Pixel_5 -gpu on -no-window -verbose
```

### Android: Install & Test APK on Emulator

```bash
# Build or download APK
cd /mnt/asap-code
./gradlew assembleDebug

# Install on running emulator
adb install app/build/outputs/apk/debug/app-debug.apk

# Run tests
./gradlew test

# View logs
adb logcat
```

### iOS: Build & Run in Simulator

```bash
# SSH to MacStadium Mac
ssh admin@<mac-ip>

# Pull latest code
cd ~/asap
git pull origin develop

# Install dependencies
npm install
pod install

# Build for simulator
xcodebuild -workspace ASAP.xcworkspace \
  -scheme ASAP \
  -configuration Debug \
  -derivedDataPath ~/build \
  -sdk iphonesimulator
  
# Run in simulator
open ~/build/Build/Products/Debug-iphonesimulator/ASAP.app

# Or use Expo
expo start --ios
```

### iOS: Run Tests

```bash
ssh admin@<mac-ip>
cd ~/asap

# Unit tests
xcodebuild test \
  -workspace ASAP.xcworkspace \
  -scheme ASAP

# E2E tests (if using Detox)
detox test e2e --configuration release
```

---

## 🔐 Access & Credentials

### Android VM Access

**Option 1: SSH (command line)**
```bash
gcloud compute ssh asap-android-dev \
  --zone=australia-southeast1-a \
  --project=asap-489910
```

**Option 2: VNC (remote desktop)**
```bash
# Get IP:
IP=$(gcloud compute instances describe asap-android-dev \
  --zone=australia-southeast1-a \
  --format='get(networkInterfaces[0].accessConfigs[0].natIP)')

# Forward VNC port:
gcloud compute ssh asap-android-dev \
  --zone=australia-southeast1-a \
  -- -L 5901:localhost:5901

# Connect VNC client to: localhost:5901
# Password: (retrieve from Secret Manager)
gcloud secrets versions access latest --secret="asap-android-vnc-pass"
```

### iOS Mac Access

**SSH**
```bash
ssh admin@<mac-ip>
# or via Tailscale:
ssh <mac-tailscale-name>
```

**VNC (macOS Screen Sharing or 3rd party tool)**
```bash
# macOS:
open vnc://<mac-ip>:5900

# Linux/Windows:
# Use RealVNC Viewer → <mac-ip>:5900
```

**GitHub SSH Key (for code access)**
```bash
# On both VMs, generate SSH key
ssh-keygen -t ed25519 -f ~/.ssh/github_asap -C "asap-dev@vm"

# Copy public key to GitHub:
cat ~/.ssh/github_asap.pub

# Add to: GitHub → Settings → Deploy Keys

# Clone repo:
git clone git@github.com:yourorg/asap.git
```

---

## 💾 Data Transfer & Code Sync

### Push Code to GCS (Backup)

```bash
cd /mnt/asap-code
git add .
git commit -m "Checkpoint: feature X"
git push origin develop

# Also backup to GCS:
tar czf asap-code-$(date +%Y%m%d).tar.gz .
gsutil cp asap-code-*.tar.gz gs://asap-dev-code/backups/
```

### Download Build Artifacts

```bash
# From your local machine
gsutil cp gs://asap-dev-artifacts/android/apk/app-*.apk ./
gsutil cp gs://asap-dev-artifacts/ios/ipa/*.ipa ./

# Or from VM to local:
gcloud compute scp asap-android-dev:~/app-debug.apk . \
  --zone=australia-southeast1-a
```

### Mount GCS (Automatic on startup)

```bash
# Already mounted at: /mnt/asap-code
ls -la /mnt/asap-code/

# If mount fails, remount manually:
gcsfuse asap-dev-code /mnt/asap-code

# Verify with:
df -h /mnt/asap-code/
```

---

## 📊 Monitoring & Costs

### Check Resource Usage

```bash
# VM CPU/Memory/Disk
gcloud compute instances describe asap-android-dev \
  --zone=australia-southeast1-a --format=json | jq '.machineType, .disks'

# View in Cloud Monitoring Dashboard:
# https://console.cloud.google.com/monitoring

# Query costs:
./scripts/monitor-costs.sh --project asap-489910
```

### Set up Cost Alerts

```bash
# In Cloud Console:
# Billing → Budgets & Alerts → Create Budget
# • Set to $300/month
# • Alert at 50%, 90%, 100%
```

### Email Reports (Optional)

```bash
# Enable daily cost email:
# Cloud Billing → Billing Export → Enable BigQuery export
# Then schedule Looker report
```

---

## 🛠️ Troubleshooting Quick Fixes

### "VM won't start"
```bash
# Check quota
gcloud compute project-info describe --project=asap-489910 | grep -i quota

# Check boot logs
gcloud compute instances get-serial-port-output asap-android-dev \
  --zone=australia-southeast1-a --port=1 | tail -50

# Request quota increase if needed:
# GCP Console → Quotas → Filter → Request increase
```

### "VNC won't connect"
```bash
# Check if running
gcloud compute ssh asap-android-dev --zone=australia-southeast1-a -- \
  sudo systemctl status vncserver@:1

# Restart it
gcloud compute ssh asap-android-dev --zone=australia-southeast1-a -- \
  sudo systemctl restart vncserver@:1

# Verify port open
gcloud compute ssh asap-android-dev --zone=australia-southeast1-a -- \
  sudo netstat -tlnp | grep 5901
```

### "GCS mount failing"
```bash
# Check if already mounted
mount | grep gcsfuse

# Remount
gcloud compute ssh asap-android-dev --zone=australia-southeast1-a -- \
  sudo /usr/bin/gcsfuse -m /mnt/asap-code asap-dev-code
```

### "Android Emulator not starting"
```bash
# Check KVM support
gcloud compute ssh asap-android-dev --zone=australia-southeast1-a -- \
  kvm-ok

# Or use x86 emulation (slower but compatible):
# Android Studio → AVD Manager → Edit Pixel_5 → CPU: x86_64
```

### "SSH key permission denied"
```bash
# Fix permissions
ssh-keygen -p -N "" -m pem -f ~/.ssh/google_compute_engine

# Re-add to environment
ssh-add ~/.ssh/google_compute_engine

# Test
gcloud compute ssh asap-android-dev --zone=australia-southeast1-a -- echo "OK"
```

---

## ⏰ Lifecycle Management

### Start VM (Morning)
```bash
gcloud compute instances start asap-android-dev --zone=australia-southeast1-a

# Wait ~30 sec for startup
sleep 30

# Verify running
gcloud compute instances describe asap-android-dev --zone=australia-southeast1-a
```

### Stop VM (Evening / Manual)
```bash
gcloud compute instances stop asap-android-dev --zone=australia-southeast1-a

# Verify stopped
gcloud compute instances describe asap-android-dev --zone=australia-southeast1-a
```

### Auto-Stop Scheduling
```bash
# Already configured at 20:00 UTC daily
# To change schedule:
gcloud scheduler jobs update stop-asap-android-dev-job \
  --schedule="0 19 * * *"  # Change to 19:00 UTC

# Manually execute stop:
gcloud scheduler jobs run stop-asap-android-dev-job --location=australia-southeast1
```

### Restart VM from Scratch (Rare)
```bash
# Create snapshot of current boot disk first
BOOT_DISK=$(gcloud compute instances describe asap-android-dev \
  --zone=australia-southeast1-a \
  --format='get(disks[0].source)' | grep -o '[^/]*$')

gcloud compute disks snapshot "$BOOT_DISK" \
  --snapshot-names="asap-android-backup-$(date +%Y%m%d)"

# Stop VM
gcloud compute instances stop asap-android-dev --zone=australia-southeast1-a

# Start fresh
gcloud compute instances start asap-android-dev --zone=australia-southeast1-a

# Startup script will re-run (safe to re-run)
```

### Delete & Recreate (If Needed)
```bash
# Full cleanup (with backup):
./scripts/cleanup-dev-environment.sh --execute

# Recreate:
./scripts/gcp-android-dev-create.sh --execute
```

---

## 📚 Full Documentation

For detailed setup, troubleshooting, and architecture:
👉 See: **[`infrastructure/DEV_ENVIRONMENTS.md`](./infrastructure/DEV_ENVIRONMENTS.md)**

---

## 📞 Support & Escalation

**Questions or issues?**

1. Check the [Troubleshooting section](./infrastructure/DEV_ENVIRONMENTS.md#troubleshooting) in main docs
2. Review logs: `gcloud compute instances get-serial-port-output asap-android-dev ...`
3. Contact DevOps lead: `devops@your-org.com`

**Emergency: VM lost / can't recover?**
```bash
# Backup from snapshot exists in GCS
# Contact DevOps to restore from: gs://asap-dev-artifacts-backups/

# Or recreate fresh:
./scripts/gcp-android-dev-create.sh --execute --vnc-password NewPassword
```

---

## 🎯 Quick Command Reference

```bash
# Android VM Management
gcloud compute instances start asap-android-dev --zone=australia-southeast1-a
gcloud compute instances stop asap-android-dev --zone=australia-southeast1-a
gcloud compute instances describe asap-android-dev --zone=australia-southeast1-a
gcloud compute ssh asap-android-dev --zone=australia-southeast1-a

# Costs & Monitoring
./scripts/monitor-costs.sh --project asap-489910
./scripts/monitor-costs.sh --format json > cost-report.json

# Cleanup (if needed)
./scripts/cleanup-dev-environment.sh --execute  # (careful!)

# Terraform (optional IaC)
cd terraform && terraform init
terraform plan -var-file=asap.tfvars
terraform apply -var-file=asap.tfvars
```

---

**Last Updated:** March 30, 2026
**Maintained by:** DevOps Team
