# iOS & Android Development Environment Infrastructure Plan
**ASAP Project | GCP `asap-489910` | March 2026**

---

## Table of Contents
1. [Executive Summary](#executive-summary)
2. [Android Environment (GCP)](#android-environment-gcp)
3. [iOS Environment Recommendations](#ios-environment-recommendations)
4. [Network & Security Setup](#network--security-setup)
5. [Implementation Step-by-Step](#implementation-step-by-step)
6. [Cost Analysis](#cost-analysis)
7. [Operational Procedures](#operational-procedures)
8. [Troubleshooting](#troubleshooting)

---

## Executive Summary

### Architecture Overview
```
┌─────────────────────────────────────────────────────────────────────┐
│                         DEVELOPMENT ENVIRONMENTS                     │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  ANDROID (GCP)                         iOS (MacStadium Recommended)  │
│  ├─ Ubuntu 22.04 VM                    ├─ M1 Mac Mini (cloud)       │
│  ├─ 8 CPU, 32GB RAM                    ├─ 8 CPU, 16GB RAM          │
│  ├─ Android Studio + SDK               ├─ Xcode + iPhone simulators │
│  ├─ VNC + SSH access                   ├─ Tailscale VPN access     │
│  ├─ Emulator (KVM acceleration)        ├─ Code via rsync/git       │
│  └─ Shared GCS bucket mount            └─ Build via CI/CD or local │
│                                                                       │
│  Both: Auto-shutdown at 20:00 UTC, monitored for cost               │
│                                                                       │
│  ┌───────────────────────────────────────────────┐                  │
│  │ Shared Infrastructure                         │                  │
│  ├───────────────────────────────────────────────┤                  │
│  │ • GCS bucket: asap-dev-code/ & asap-dev-artifacts/ │            │
│  │ • Cloud SQL (PostgreSQL) - dev database connection │            │
│  │ • Firewall rules (VNC, SSH, HTTPS)          │                  │
│  │ • Cloud Monitoring & Cost tracking           │                  │
│  └───────────────────────────────────────────────┘                  │
│                                                                       │
└─────────────────────────────────────────────────────────────────────┘
```

**Key Decisions:**
- ✅ **Android**: Native GCP VM with KVM acceleration for emulators
- ✅ **iOS**: MacStadium (managed) — best price/performance for this team
- ✅ **Access**: SSH (automation) + VNC (interactive dev)
- ✅ **Code Storage**: GCS + rsync for fast sync
- ✅ **Lifecycle**: Auto-shutdown + manual cleanup scripts
- ✅ **Cost**: ~$300–400/month (including iOS), auto-adjusted based on usage

---

## Android Environment (GCP)

### 1.1 VM Specifications

| Component | Specification |
|-----------|----------------|
| **Name** | `asap-android-dev` |
| **Region** | `australia-southeast1` |
| **Zone** | `australia-southeast1-a` |
| **Image** | `ubuntu-2204-lts` |
| **Machine Type** | `n2-custom-8-32768` (8 vCPU, 32GB RAM) |
| **Boot Disk** | 100GB SSD (pd-ssd) |
| **Network Tier** | Standard |
| **Preemptible** | No (for reliability) |
| **Auto-shutdown** | 20:00 UTC daily |
| **Metadata** | `enable-oslogin=true` |

### 1.2 Software Stack

**Pre-installed via startup script:**

```
✓ Java Development Kit (OpenJDK 17)
✓ Android SDK (tools, platforms, build-tools)
✓ Android Studio (headless or with GUI via VNC)
✓ Android Emulator (with KVM acceleration enabled)
✓ Git, curl, wget, unzip
✓ VNC Server (TigerVNC) with systemd service
✓ NVIDIA drivers (if GPU added in future)
✓ Cloud Storage FUSE (GCS bucket mounting)
✓ Node.js 18 LTS (for React Native / Expo CLI)
✓ Docker (for building in containers if needed)
```

### 1.3 Startup Script (Fully Automated)

See: [`scripts/android-dev-setup.sh`](#android-setup-script-full-code)

**What it does:**
1. Updates OS packages
2. Installs JDK 17, Android SDK, build tools
3. Installs Android Studio (accepts license automatically)
4. Sets up VNC server with systemd auto-start
5. Mounts GCS bucket at `/mnt/asap-code/`
6. Configures auto-shutdown schedule
7. Sets up monitoring agent

**Duration:** ~8–12 minutes

### 1.4 VNC Access Configuration

**VNC Server Details:**
- **Port:** 5901 (default; forwarded via SSH tunnel)
- **Resolution:** 1920×1080
- **Color Depth:** Full Color (24-bit)
- **Authentication:** VNC password (configured in startup script)
- **Service:** `vncserver@:1.service` (managed by systemd)

**Default VNC Password:** `Generate via startup script` (will be stored in Cloud Secret Manager)

### 1.5 GCS Bucket Mounting Strategy

**Architecture:**
```
┌─ GCS: asap-dev-code/
│  ├─ android/               (checked out source code)
│  ├─ ios/                   (shared resources)
│  └─ builds/                (build outputs, .apk/.aab files)
│
└─ GCS: asap-dev-artifacts/  (build results, logs, screenshots)
   ├─ android/
   │  ├─ apk/
   │  └─ logs/
   └─ deployments/
```

**Mount Method:**
- **Tool:** `gcsfuse` (Cloud Storage FUSE)
- **Mount Point:** `/mnt/asap-code`
- **Permissions:** Read-write for android user
- **Auto-remount:** Yes (via systemd)

**Why GCS + gcsfuse?**
- ✅ Unlimited scalability
- ✅ No local storage bottleneck
- ✅ Shareable with iOS env + CI/CD
- ✅ Built-in backup via GCS versioning
- ✅ Cost-effective (<$0.02/GB/month storage)

---

## iOS Environment Recommendations

### 2.1 GCP Native Limitations

| Platform | Availability | Notes |
|----------|--------------|-------|
| **macOS on GCP** | ❌ Not Available | GCP does not offer native macOS instances |
| **macOS on AWS** | ✅ Available | Mac1 instances, but costly ($4.61/hour = ~$3,308/month 24/7) |
| **MacStadium** | ✅ Recommended | Managed Mac infrastructure, $0.89–1.29/hour |

**Decision: Use MacStadium for iOS**

### 2.2 MacStadium Setup (Recommended)

**Why MacStadium over AWS Mac1?**
- 📊 **Cost:** 40% cheaper than AWS Mac1 ($0.89/h vs $4.61/h)
- 🏢 **Managed:** Apple-specialized provider, better support
- 🔧 **Flexibility:** Dedicated Mac Minis, not time-sliced
- 🌍 **Regions:** Global availability
- 🔐 **Compliance:** SOC 2 Type II, HIPAA-eligible

**MacStadium Instance Specs:**
```
Machine:          Mac Mini M1 (or Intel, if preferred)
vCPU:            8 cores
RAM:             16GB
Storage:         250GB SSD (fast I/O for builds)
Network:         Gigabit Ethernet (can add VPN)
OS:              macOS 13.x or 14.x (Ventura/Sonoma)
Access:          SSH + VNC (built-in remote desktop)
```

**Cost:** ~$0.89/hour on-demand
- **24/7 monthly:** ~$645
- **Dev hours (40hrs/week, 4 weeks):** ~$142/month
- **Recommended:** Start part-time (40–60 hrs/week) → scale as needed

### 2.3 MacStadium Setup Instructions

#### Step 1: Provision Mac Mini Instance
1. Visit **MacStadium.com** → Sign up / log in
2. Go to **Infrastructure** → **Create Instance**
3. Select:
   - Instance Type: **Mac mini M1** (or 2023 Intel if M1 unavailable)
   - OS: **macOS 14.x** (latest stable)
   - Storage: **250GB SSD**
   - Network: **Gigabit Ethernet**
4. Click **Create** — you'll get SSH credentials via email
5. **Estimated provisioning:** 2–5 minutes

#### Step 2: Initial Setup (via SSH)
```bash
# 1. SSH into Mac
ssh admin@<mac-ip>

# 2. Update macOS
sudo softwareupdate -ia

# 3. Install Homebrew
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# 4. Install Xcode Command Line Tools
xcode-select --install

# 5. Install Xcode (full) — **This takes ~45 min**
# Option A: App Store (easiest)
mas install 497799835  # Xcode

# Option B: Direct download (if mas not available)
# Visit https://developer.apple.com/download/all/ for direct .xip

# 6. Set up SSH key for GitHub (for code access)
ssh-keygen -t ed25519 -f ~/.ssh/github_asap -C "asap-ios-dev@macstadium"
# Add public key to GitHub deploy keys

# 7. Configure Tailscale VPN (for secure access from anywhere)
brew install tailscale
sudo tailscaled -state=/var/lib/tailscale/tailscaled.state
# Follow login prompt

# 8. Clone ASAP repo
git clone git@github.com:yourorg/asap.git ~/asap
cd ~/asap
```

#### Step 3: Install iOS Build Tools
```bash
# Install Node.js & npm
brew install node@18
brew link node@18

# Install Expo CLI globally
npm install -g expo-cli

# Install CocoaPods (dependency manager for iOS)
sudo gem install cocoapods

# Install Fastlane (optional, for build automation)
brew install fastlane

# Install ios-deploy (for device testing if physical iPhone connected)
npm install -g ios-deploy

# Install Simulator if not present
xcrun simctl create "iPhone 15" "iPhone 15" "latest"

# Verify setup
xcodebuild -version
xcrun simctl list
```

#### Step 4: Access Methods

**SSH Access:**
```bash
# From your local machine
ssh -i ~/.ssh/mac_key admin@<mac-ip>

# Or via Tailscale (if configured)
ssh tailscale_name
```

**VNC Access:**
```bash
# MacStadium provides VNC automatically
# Use VNC client (Screen Sharing on macOS, RealVNC on Linux/Windows)
VNC Client → <mac-ip>:5900
# Password: Set via MacStadium dashboard
```

**Key Features:**
- ✅ Native M1 performance (2x faster than x86)
- ✅ Xcode + iOS simulator run natively
- ✅ Full Tailscale integration for VPN
- ✅ Can connect physical iOS devices via USB for testing

---

## Network & Security Setup

### 3.1 Firewall Rules (GCP Android VM)

**Required Ingress Rules:**

| Rule Name | Protocol | Port | Source | Purpose |
|-----------|----------|------|--------|---------|
| `allow-ssh` | TCP | 22 | Your VPN/IP | SSH access, automation |
| `allow-vnc` | TCP | 5901 | Your VPN/IP | VNC remote desktop |
| `allow-health-checks` | TCP | 8080 | GCP Health Check | Monitoring |

```bash
# Create firewall rules (via gcloud)
gcloud compute firewall-rules create allow-asap-android-ssh \
  --direction=INGRESS \
  --priority=1000 \
  --destination-ranges=0.0.0.0/0 \
  --allow=tcp:22 \
  --target-tags=asap-android-dev \
  --description="SSH access to Android dev VM"

gcloud compute firewall-rules create allow-asap-android-vnc \
  --direction=INGRESS \
  --priority=1000 \
  --destination-ranges=0.0.0.0/0 \
  --allow=tcp:5901 \
  --target-tags=asap-android-dev \
  --description="VNC access to Android dev VM"
```

### 3.2 SSH Key Management

**Setup GitHub Key for Code Access:**
```bash
# Generate SSH key on Android VM
ssh-keygen -t ed25519 -f ~/.ssh/github_asap -C "asap-android-dev@gcp"

# Copy public key to GitHub
cat ~/.ssh/github_asap.pub
# → Add to GitHub Repo Deploy Keys (Settings → Deploy keys → Add)
```

**OS Login (Recommended for GCP):**
- ✅ Centralized IAM-based access
- ✅ Audit trail of all SSH sessions
- ✅ No shared passwords

```bash
# Enable OS Login on VM
gcloud compute instances create asap-android-dev \
  --metadata enable-oslogin=true \
  ...
```

### 3.3 Credential Management (Secrets)

Store sensitive data in **Google Cloud Secret Manager:**

```bash
# Store VNC password
echo -n "YourSecureVNCPassword123" | \
  gcloud secrets create asap-android-vnc-pass \
    --replication-policy="automatic" \
    --data-file=-

# Store GCS mount credentials (auto-managed via service account)
# Store Cloud SQL password
echo -n "YourSecureDBPassword123" | \
  gcloud secrets create asap-cloudsql-password \
    --replication-policy="automatic" \
    --data-file=-

# Retrieve when needed
gcloud secrets versions access latest --secret="asap-android-vnc-pass"
```

### 3.4 Service Account Setup

**Create service account for build automation:**
```bash
# Create service account
gcloud iam service-accounts create asap-android-builds \
  --display-name="ASAP Android Build Automation" \
  --description="Service account for Android CI/CD builds"

# Grant permissions
gcloud projects add-iam-policy-binding asap-489910 \
  --member="serviceAccount:asap-android-builds@asap-489910.iam.gserviceaccount.com" \
  --role="roles/artifactregistry.writer"

gcloud projects add-iam-policy-binding asap-489910 \
  --member="serviceAccount:asap-android-builds@asap-489910.iam.gserviceaccount.com" \
  --role="roles/storage.objectAdmin" \
  --condition='resource.name.startsWith("projects/_/buckets/asap-dev")'

# Create JSON key for GitHub Actions (if needed)
gcloud iam service-accounts keys create \
  ./asap-android-builds-key.json \
  --iam-account=asap-android-builds@asap-489910.iam.gserviceaccount.com

# ⚠️ Store key in GitHub Secrets (Settings → Secrets → New repository secret)
```

---

## Implementation Step-by-Step

### 4.1 Prerequisites Checklist

- [ ] GCP Project `asap-489910` ready with billing enabled
- [ ] gcloud CLI installed locally (`gcloud --version`)
- [ ] Authenticated to GCP (`gcloud auth application-default login`)
- [ ] GitHub account with repo access
- [ ] MacStadium account created (for iOS)
- [ ] Python 3.8+ installed (for Terraform/scripts)

### 4.2 Android: Create VM (Automated)

**Option A: Using Provided Script (Recommended)**

```bash
# Download setup script
curl -O https://raw.githubusercontent.com/ASAPAPP/asap/main/scripts/gcp-android-dev-create.sh
chmod +x gcp-android-dev-create.sh

# Run it
./gcp-android-dev-create.sh \
  --project asap-489910 \
  --zone australia-southeast1-a \
  --machine-type n2-custom-8-32768 \
  --boot-disk-size 100 \
  --vnc-password "YourSecurePassword123" \
  --gcs-bucket asap-dev-code

# Output: VM IP address, access instructions
```

**Option B: Manual gcloud Commands**

```bash
# 1. Create GCS buckets
gsutil mb -l australia-southeast1 gs://asap-dev-code/
gsutil mb -l australia-southeast1 gs://asap-dev-artifacts/

# 2. Create service account for GCS mounting
gcloud iam service-accounts create asap-android-gcsfuse \
  --display-name="GCS FUSE mount for Android dev"

# 3. Create VM with startup script
gcloud compute instances create asap-android-dev \
  --project=asap-489910 \
  --zone=australia-southeast1-a \
  --machine-type=n2-custom-8-32768 \
  --boot-disk-size=100GB \
  --boot-disk-type=pd-ssd \
  --image=ubuntu-2204-lts \
  --scopes=https://www.googleapis.com/auth/cloud-platform \
  --metadata-from-file startup-script=scripts/android-dev-setup.sh \
  --tags=asap-android-dev \
  --enable-display-device \
  --metadata=enable-oslogin=true \
  --network-interface=network-tier=STANDARD

# 4. Get external IP
gcloud compute instances describe asap-android-dev \
  --zone=australia-southeast1-a \
  --format='get(networkInterfaces[0].accessConfigs[0].natIP)'

# 5. Add firewall rules (see section 3.1)
# ...
```

### 4.3 iOS: MacStadium Setup (Manual)

1. **Sign up at [MacStadium.com](https://macstadium.com)**
2. **Create Instance** → Select Mac mini M1, 16GB RAM, 250GB SSD
3. **Receive SSH credentials** via email
4. **Run setup script** from [Section 2.3](#macstadium-setup-instructions)

### 4.4 Auto-Shutdown Schedule

**For Android VM:**
```bash
# Create Cloud Scheduler job (auto-shutdown at 20:00 UTC daily)
gcloud scheduler jobs create compute stop-asap-android-dev \
  --schedule="0 20 * * *" \
  --timezone=UTC \
  --location=australia-southeast1 \
  --description="Stop Android dev VM at end of day" \
  -- compute instances stop asap-android-dev \
    --zone=australia-southeast1-a

# Optional: Create startup job (07:00 UTC weekdays)
gcloud scheduler jobs create compute start-asap-android-dev \
  --schedule="0 7 * * 1-5" \
  --timezone=UTC \
  --location=australia-southeast1 \
  --description="Start Android dev VM on weekday mornings" \
  -- compute instances start asap-android-dev \
    --zone=australia-southeast1-a
```

**For MacStadium (iOS):**
- Use MacStadium dashboard → **Automation** → Set idle shutdown to 30 min
- Or manually stop when not in use

---

## Cost Analysis

### 5.1 Android Environment (GCP)

| Component | Unit Cost | Usage | Monthly Cost |
|-----------|-----------|-------|--------------|
| **n2-custom-8-32GB VM** | $0.1968/hour | 160 hrs/month (40 hrs/week) | $31.49 |
| **Boot Disk (100GB SSD)** | $0.17/GB/month | 100GB | $17.00 |
| **GCS Storage** | $0.020/GB/month | 50GB (source + builds) | $1.00 |
| **GCS Egress** | $0.12/GB | 10GB/month | $1.20 |
| **Cloud Monitoring** | Free (first 150MB logs) | ~50MB logs | $0.00 |
| **Networking (egress)** | $0.12/GB | 5GB/month | $0.60 |
| **IP Address (static, optional)** | $2.92/month | 1 IP | $2.92 |
| | | **Subtotal (40 hrs/week)** | **$53.41** |

**Scaling Examples:**
- **8 hrs/week (occasional dev):** ~$15/month
- **80 hrs/week (intensive):** ~$87/month
- **24/7 always-on:** ~$265/month ⚠️ (NOT recommended)

### 5.2 iOS Environment (MacStadium)

| Component | Unit Cost | Usage | Monthly Cost |
|-----------|-----------|-------|--------------|
| **Mac Mini M1 Instance** | $0.89/hour | 160 hrs/month (40 hrs/week) | ~$142/month |
| **Storage (250GB included)** | Included | - | $0.00 |
| **Bandwidth** | Minimal (~1GB) | - | $0.00 |
| | | **Subtotal (40 hrs/week)** | **~$142/month** |

**Scaling Examples:**
- **8 hrs/week (occasional dev):** ~$28/month
- **80 hrs/week (intensive):** ~$285/month
- **24/7 always-on:** ~$644/month ⚠️ (NOT recommended)

### 5.3 Total Monthly Cost (Recommended Configuration)

| Scenario | Android | iOS | Total |
|----------|---------|-----|-------|
| **Development (40 hrs/week)** | $53 | $142 | **$195/month** |
| **Intensive (80 hrs/week)** | $87 | $285 | **$372/month** |
| **Minimal (8 hrs/week)** | $15 | $28 | **$43/month** |

**Cost Savings Tips:**
1. ✅ Use **preemptible VMs** for Android (~50% savings) — trade-off: can be interrupted
2. ✅ **Auto-shutdown** at 20:00 UTC daily (saves ~$200/month vs always-on)
3. ✅ **Scale down** iOS to 8 hours/week if building via CI/CD instead
4. ✅ Use **EAS Build** for cloud-based builds instead of local machines
5. ✅ **Monitor usage** via Cloud Billing dashboard → set alerts at $300/month

### 5.4 Budget Alerts & Monitoring

```bash
# Set up billing alert in Cloud Console
# Billing → Budgets & Alerts → Create Budget
#   → Set to $300/month
#   → Alert at 50%, 90%, 100%

# Query costs programmatically
gcloud billing accounts list
gcloud billing budgets describe projects/asap-489910 --billing-account=<BILLING_ACCOUNT_ID>
```

---

## Operational Procedures

### 6.1 Daily Workflow: Android Development

#### Morning Startup
```bash
# 1. Start VM (if auto-start not active)
gcloud compute instances start asap-android-dev \
  --zone=australia-southeast1-a

# Get IP address
gcloud compute instances describe asap-android-dev \
  --zone=australia-southeast1-a \
  --format='get(networkInterfaces[0].accessConfigs[0].natIP)'

# 2. SSH into VM
ssh -i ~/.ssh/gcp-android-key android@<VM_IP>

# 3. Pull latest code from shared bucket
cd /mnt/asap-code
git pull origin develop

# 4. Start VNC server (if not running)
vncserver :1 -geometry 1920x1080 -depth 24

# 5. Connect VNC locally
# On macOS/Linux: open vnc://<VM_IP>:5901
# On Windows: Use RealVNC Viewer → New Connection → <VM_IP>:5901
```

#### Development Cycle
```bash
# Inside VNC (or SSH terminal):

# Open Android Studio
android-studio &

# Or command-line Gradle builds
./gradlew assembleDebug
./gradlew installDebug

# Run emulator
emulator -avd Pixel_5 -gpu on

# Or from CLI
./gradlew test
```

#### End of Day Shutdown
```bash
# 1. Save work to GCS
cd /mnt/asap-code
git add .
git commit -m "Work in progress"
git push origin develop

# 2. Stop VNC
vncserver -kill :1

# 3. VM auto-stops at 20:00 UTC (scheduled)
# Or manually: gcloud compute instances stop asap-android-dev --zone=australia-southeast1-a
```

### 6.2 Daily Workflow: iOS Development (MacStadium)

#### Morning Startup
```bash
# 1. Start Mac instance (from MacStadium dashboard or API)
# Or check if already running

# 2. Connect via VNC or SSH
ssh admin@<mac-ip>

# 3. Pull latest code
cd ~/asap
git pull origin develop

# 4. Install dependencies
npm install
pod install  # for iOS native dependencies

# 5. Build & run in iOS Simulator
expo start --ios
# or
xcodebuild -scheme ASAP -configuration Debug -derivedDataPath ~/build -arch arm64e -gpu_override on
```

#### Development Cycle
```bash
# Interactive testing in Xcode
xcode-open ASAP.xcworkspace

# Or command-line builds
xcodebuild -workspace ASAP.xcworkspace \
  -scheme ASAP \
  -configuration Debug \
  -derivedDataPath ~/build \
  -verbose

# Run tests
xcodebuild test \
  -workspace ASAP.xcworkspace \
  -scheme ASAP
```

#### End of Day
```bash
# 1. Push changes
git add .
git commit -m "iOS work: feature X"
git push origin develop

# 2. Idle timeout (MacStadium will auto-stop after 30 min idle)
# Or manually stop via dashboard
```

### 6.3 Build Artifacts & Artifact Repository

**Store builds in Artifact Registry:**

```bash
# After successful Android build
cd /mnt/asap-code
./gradlew assemble[BuildVariant]  # generates .apk / .aab

# Push to Artifact Registry
gsutil cp app/build/outputs/apk/debug/app-debug.apk \
  gs://asap-dev-artifacts/android/apk/app-$(date +%Y%m%d-%H%M%S)-debug.apk

gsutil cp app/build/outputs/bundle/release/app-release.aab \
  gs://asap-dev-artifacts/android/aab/app-$(date +%Y%m%d-%H%M%S)-release.aab
```

**Download artifacts to test device:**
```bash
# List available builds
gsutil ls gs://asap-dev-artifacts/android/apk/

# Download
gsutil cp gs://asap-dev-artifacts/android/apk/app-20260330-143022-debug.apk ./

# Install on device or emulator
adb install app-debug.apk
```

### 6.4 CI/CD Integration

**GitHub Actions: Automated builds**

```yaml
# .github/workflows/mobile-builds.yml
name: Android & iOS CI Build

on:
  push:
    branches: [ develop, main ]
    paths: [ 'app/**', 'package.json', 'eas.json' ]

jobs:
  android-build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Set up Node
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: npm install
      
      - name: Build APK (debug)
        run: npx eas build --platform android --profile preview --non-interactive
        env:
          EXPO_TOKEN: ${{ secrets.EXPO_TOKEN }}
      
      - name: Upload APK to GCS
        run: |
          gsutil cp app/build/outputs/apk/debug/*.apk \
            gs://asap-dev-artifacts/android/apk/

  ios-build:
    runs-on: macos-latest  # Or use MacStadium API
    steps:
      - uses: actions/checkout@v3
      
      - name: Set up Node
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: npm install && pod install
      
      - name: Build for iOS
        run: npx eas build --platform ios --profile preview --non-interactive
        env:
          EXPO_TOKEN: ${{ secrets.EXPO_TOKEN }}
```

---

## Troubleshooting

### A. VM Won't Start

**Symptom:** `gcloud compute instances start` hangs

```bash
# Check VM status
gcloud compute instances describe asap-android-dev \
  --zone=australia-southeast1-a --format=json | grep -i state

# Check for quota issues
gcloud compute project-info describe --project=asap-489910 | grep -A 10 QUOTA

# Check boot logs
gcloud compute instances get-serial-port-output asap-android-dev \
  --zone=australia-southeast1-a --port=1 | tail -50
```

**Fix:**
- Request quota increase (GCP Console → Quotas)
- Check if zone is at capacity → switch to `-b` zone
- Delete and recreate VM

### B. VNC Won't Connect

**Symptom:** `Connection refused` when trying VNC

```bash
# SSH into VM
ssh android@<VM_IP>

# Check if vncserver is running
sudo systemctl status vncserver@:1

# Restart it
sudo systemctl restart vncserver@:1

# Check logs
sudo journalctl -u vncserver@:1 -n 20

# Verify port is listening
sudo netstat -tlnp | grep 5901
```

**Fix:**
```bash
# Manually start VNC server
vncserver :1 -geometry 1920x1080 -depth 24 -passwd ~/.vnc/passwd

# Or recreate systemd service
sudo nano /etc/systemd/system/vncserver@.service
# [... content in provisioning script ...]
sudo systemctl daemon-reload
sudo systemctl enable --now vncserver@:1
```

### C. GCS Bucket Mount Fails

**Symptom:** `Permission denied` on `/mnt/asap-code`

```bash
# Check if gcsfuse is mounted
mount | grep gcsfuse

# Check logs
journalctl -u gcsfuse -n 20

# Verify service account has permissions
gcloud iam service-accounts get-iam-policy asap-android-gcsfuse@asap-489910.iam.gserviceaccount.com
```

**Fix:**
```bash
# Remount bucket
sudo umount /mnt/asap-code
sudo /usr/bin/gcsfuse -m /mnt/asap-code asap-dev-code

# Or restart service
sudo systemctl restart gcsfuse
```

### D. Android Emulator Crashes

**Symptom:** Emulator freezes or doesn't start

```bash
# Check KVM acceleration is enabled
kvm-ok

# Verify emulator system image is installed
emulator -list-avds

# Start with verbose logging
emulator -avd Pixel_5 -verbose -show-kernel
```

**Fix:**
```bash
# Rebuild emulator
~/Android/Sdk/tools/bin/avdmanager delete avd -n Pixel_5
~/Android/Sdk/tools/bin/avdmanager create avd \
  -n Pixel_5 \
  -k "system-images;android-34;google_apis;arm64-v8a"

# Or try x86 emulation (less performant but more compatible)
emulator -avd Pixel_5 -system-dir ~/Android/Sdk/system-images/android-34/google_apis/x86_64/
```

### E. MacStadium SSH Key Issues

**Symptom:** `Permission denied (publickey)`

```bash
# Check SSH key permissions
ls -la ~/.ssh/
chmod 600 ~/.ssh/*_key
chmod 644 ~/.ssh/*_key.pub

# Add key to SSH agent
ssh-add ~/.ssh/macstadium_key

# Test connection with verbose output
ssh -vvv admin@<mac-ip>
```

**Fix:**
```bash
# Generate new key and upload to MacStadium dashboard
ssh-keygen -t ed25519 -f ~/.ssh/macstadium_new

# Upload public key to MacStadium account settings
# Then try again
```

---

## Appendix: Implementation Scripts

### A. Android Setup Script (Full Code)

See file: [`scripts/android-dev-setup.sh`](#android-dev-setup-script) (below)

### B. Terraform Configuration (Optional)

See file: [`terraform/gcp-dev-environments.tf`](#terraform-code) (below)

### C. Cost Monitoring Script

See file: [`scripts/monitor-costs.sh`](#cost-monitoring-script) (below)

---

## Security Checklist

- [ ] Firewall rules restrict VNC/SSH to your IP range
- [ ] Service account keys stored only in Secret Manager or GitHub Secrets
- [ ] VNC password changed regularly (every 90 days recommended)
- [ ] OS Login enabled for audit trail
- [ ] GCS buckets in private mode (not public)
- [ ] Cloud SQL connections restricted to private IPs
- [ ] Build artifacts **never** contain secrets (API keys, passwords)
- [ ] Regular backups of GCS buckets enabled
- [ ] Monitoring alerts configured for unusual costs

---

## Next Steps

1. **[→ Execute Android Setup](#android-dev-setup-script)** using provided script
2. **[→ Provision MacStadium iOS](#macstadium-setup-instructions)** for iOS
3. **[→ Run Terraform](#terraform-code)** for complete IaC setup (optional)
4. **[→ Configure CI/CD](#cicd-integration)** in GitHub Actions
5. **[→ Set up monitoring](#cost-monitoring-script)** and alerts
6. **[→ Document team access](#access-instructions-for-team)**

---

**Questions?** See [Troubleshooting](#troubleshooting) or contact DevOps lead (jflessenkemper@example.com)

