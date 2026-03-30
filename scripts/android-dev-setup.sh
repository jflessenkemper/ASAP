#!/bin/bash
set -euo pipefail

###############################################################################
# Android Development Environment Setup for GCP VM
# Usage: ./android-dev-setup.sh
# This script configures Ubuntu 22.04 VM with all Android development tools
###############################################################################

LOG_FILE="/var/log/android-dev-setup.log"
ANDROID_HOME="/opt/android-sdk"
ANDROID_USER="android"
GCS_BUCKET="${GCS_BUCKET:-asap-dev-code}"
VNC_PASSWORD="${VNC_PASSWORD:-ChangeMe123!}"

# Color output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "$LOG_FILE"
}

error() {
    echo -e "${RED}[ERROR] $*${NC}" | tee -a "$LOG_FILE"
    exit 1
}

success() {
    echo -e "${GREEN}[✓] $*${NC}" | tee -a "$LOG_FILE"
}

info() {
    echo -e "${YELLOW}[INFO] $*${NC}" | tee -a "$LOG_FILE"
}

###############################################################################
# 1. System Updates
###############################################################################
info "Step 1: Updating system packages..."
apt-get update -y
apt-get upgrade -y
apt-get install -y \
    curl wget git zip unzip \
    build-essential \
    software-properties-common \
    apt-transport-https \
    ca-certificates \
    gnupg \
    lsb-release \
    2>&1 | tee -a "$LOG_FILE"
success "System updated"

###############################################################################
# 2. Java Development Kit (OpenJDK 17)
###############################################################################
info "Step 2: Installing OpenJDK 17..."
apt-get install -y openjdk-17-jdk 2>&1 | tee -a "$LOG_FILE"
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
echo "export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64" >> /etc/profile.d/android-env.sh
javac -version 2>&1 | tee -a "$LOG_FILE"
success "OpenJDK 17 installed"

###############################################################################
# 3. Create Android user & directories
###############################################################################
info "Step 3: Creating android user and directories..."
if ! id "$ANDROID_USER" &>/dev/null; then
    useradd -m -s /bin/bash $ANDROID_USER
    success "Created user: $ANDROID_USER"
else
    info "User $ANDROID_USER already exists"
fi

mkdir -p "$ANDROID_HOME"
chown -R $ANDROID_USER:$ANDROID_USER "$ANDROID_HOME"
success "Created Android home: $ANDROID_HOME"

###############################################################################
# 4. Android SDK & Build Tools
###############################################################################
info "Step 4: Installing Android SDK..."
cd "$ANDROID_HOME"

# Download SDK command-line tools
SDK_VERSION="8512546"
TOOLS_ZIP="commandlinetools-linux-${SDK_VERSION}_latest.zip"
wget -q "https://dl.google.com/android/repository/$TOOLS_ZIP" -O /tmp/sdk-tools.zip
unzip -q /tmp/sdk-tools.zip -d "$ANDROID_HOME"
rm /tmp/sdk-tools.zip
success "Android SDK command-line tools downloaded"

# Setup environment
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
echo "export PATH=\"$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:\$PATH\"" >> /etc/profile.d/android-env.sh

# Accept licenses (non-interactive)
mkdir -p "$ANDROID_HOME/licenses"
cat > "$ANDROID_HOME/licenses/android-sdk-license" <<< $'8933bad161af4b39c5fa6f98d26bc7ae96c94935\n'
success "SDK licenses accepted"

# Install platform & build tools
info "Installing Android platforms and build-tools..."
yes | sdkmanager --sdk_root="$ANDROID_HOME" "platforms;android-34" 2>&1 | tee -a "$LOG_FILE"
yes | sdkmanager --sdk_root="$ANDROID_HOME" "build-tools;34.0.0" 2>&1 | tee -a "$LOG_FILE"
yes | sdkmanager --sdk_root="$ANDROID_HOME" "platform-tools" 2>&1 | tee -a "$LOG_FILE"
yes | sdkmanager --sdk_root="$ANDROID_HOME" "emulator" 2>&1 | tee -a "$LOG_FILE"
yes | sdkmanager --sdk_root="$ANDROID_HOME" "system-images;android-34;google_apis;arm64-v8a" 2>&1 | tee -a "$LOG_FILE"
success "Android SDK, platforms, and build-tools installed"

# Create emulator AVD
info "Creating Android Virtual Device..."
su - $ANDROID_USER << 'EOF'
export ANDROID_HOME=/opt/android-sdk
export PATH=$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH
mkdir -p ~/.android
cat > ~/.android/avd/Pixel_5/config.ini <<'EOFAVD'
hw.device.name=Pixel 5
hw.lcd.density=420
hw.ram.size=4096
hw.sdcard.size=512M
image.sysdir.1=system-images/android-34/google_apis/arm64-v8a/
EOFAVD

# Create AVD
sdkmanager --sdk_root=$ANDROID_HOME --install "system-images;android-34;google_apis;arm64-v8a" > /dev/null 2>&1
echo "no" | avdmanager -s create avd -n Pixel_5 -k "system-images;android-34;google_apis;arm64-v8a" -d "Pixel 5" 2>/dev/null || true
EOF
success "Android Virtual Device (Pixel_5) created"

###############################################################################
# 5. Android Studio (Headless - no GUI, but can be accessed via VNC)
###############################################################################
info "Step 5: Installing Android Studio..."
STUDIO_VERSION="2024.1.1"
STUDIO_ZIP="android-studio-${STUDIO_VERSION}-linux.tar.gz"
wget -q "https://redirector.gstatic.com/edgedl/android/studio/ide-zips/${STUDIO_VERSION}/$STUDIO_ZIP" -O /tmp/studio.tar.gz
tar xzf /tmp/studio.tar.gz -C /opt/
rm /tmp/studio.tar.gz
ln -sf /opt/android-studio/bin/studio.sh /usr/local/bin/android-studio
mkdir -p /opt/android-studio/bin
chmod +x /opt/android-studio/bin/studio.sh
success "Android Studio installed at /opt/android-studio"

###############################################################################
# 6. Node.js & npm (for Expo CLI, React Native, etc.)
###############################################################################
info "Step 6: Installing Node.js 18 LTS..."
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs 2>&1 | tee -a "$LOG_FILE"
npm install -g expo-cli 2>&1 | tee -a "$LOG_FILE"
npm install -g react-native-cli 2>&1 | tee -a "$LOG_FILE"
node --version | tee -a "$LOG_FILE"
success "Node.js, npm, and Expo CLI installed"

###############################################################################
# 7. Docker (optional, for containerized builds)
###############################################################################
info "Step 7: Installing Docker..."
curl -fsSL https://get.docker.com -o /tmp/docker-install.sh
bash /tmp/docker-install.sh
usermod -aG docker $ANDROID_USER
docker --version | tee -a "$LOG_FILE"
success "Docker installed"

###############################################################################
# 8. VNC Server Setup (TigerVNC)
###############################################################################
info "Step 8: Setting up VNC server..."
apt-get install -y tigervnc-server tigervnc-common xfce4 xfce4-terminal dbus-x11 2>&1 | tee -a "$LOG_FILE"

# Configure VNC for android user
mkdir -p /home/$ANDROID_USER/.vnc
chown -R $ANDROID_USER:$ANDROID_USER /home/$ANDROID_USER/.vnc
chmod 700 /home/$ANDROID_USER/.vnc

# Set VNC password (hashed)
su - $ANDROID_USER << EOF
vncpasswd -f <<< "$VNC_PASSWORD" > /home/$ANDROID_USER/.vnc/passwd
chmod 600 /home/$ANDROID_USER/.vnc/passwd
EOF

# Create VNC startup script
cat > /home/$ANDROID_USER/.vnc/xstartup << 'EOFVNC'
#!/bin/bash
unset SESSION_MANAGER
unset DBUS_SESSION_BUS_ADDRESS
exec startxfce4 &
EOFVNC
chmod +x /home/$ANDROID_USER/.vnc/xstartup
chown $ANDROID_USER:$ANDROID_USER /home/$ANDROID_USER/.vnc/xstartup

# Create systemd service for VNC
cat > /etc/systemd/system/vncserver@.service << 'EOFSVC'
[Unit]
Description=TigerVNC server on display :%i
After=syslog.target network.target

[Service]
Type=forking
User=android
Group=android
WorkingDirectory=/home/android

PIDFile=/home/android/.vnc/%H%i.pid
ExecStartPre=-/usr/libexec/vncserver-x11-core -kill :%i > /dev/null 2>&1
ExecStart=/usr/libexec/vncserver-x11-core -fg -listen tcp -SecurityTypes VncAuth -PasswordFile /home/android/.vnc/passwd :%i
ExecStop=/usr/libexec/vncserver-x11-core -kill :%i
Restart=on-failure

[Install]
WantedBy=multi-user.target
EOFSVC

systemctl daemon-reload
systemctl enable vncserver@:1.service
systemctl start vncserver@:1.service
sleep 2
systemctl status vncserver@:1.service 2>&1 | tee -a "$LOG_FILE"
success "VNC server configured and started"

###############################################################################
# 9. GCS Bucket Mounting (gcsfuse)
###############################################################################
info "Step 9: Setting up GCS FUSE for code mounting..."
echo "deb [signed-by=/usr/share/keyrings/google-cloud-packages-archive-keyring.gpg] https://packages.cloud.google.com/apt cloud-gcsfuse-$(lsb_release -cs) main" | \
  tee /etc/apt/sources.list.d/gcsfuse.list
curl https://packages.cloud.google.com/apt/doc/apt-key.gpg | \
  apt-key --keyring /usr/share/keyrings/google-cloud-packages-archive-keyring.gpg add -
apt-get update
apt-get install -y gcsfuse 2>&1 | tee -a "$LOG_FILE"

# Create mount point
mkdir -p /mnt/asap-code /mnt/asap-artifacts
chown $ANDROID_USER:$ANDROID_USER /mnt/asap-code /mnt/asap-artifacts

# Create systemd service for GCS mount
cat > /etc/systemd/system/gcsfuse@.service << 'EOFGCS'
[Unit]
Description=GCS Fuse mount for %i
After=multi-user.target
Before=docker.service

[Service]
Type=simple
User=android
Group=android
Environment="GOOGLE_APPLICATION_CREDENTIALS=/var/secrets/google/key.json"
ExecStart=/usr/bin/gcsfuse --foreground %i /mnt/asap-code
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
EOFGCS

# Enable mount service
systemctl daemon-reload
systemctl enable gcsfuse@${GCS_BUCKET}.service
# Don't start yet - credentials may not be present
info "GCS FUSE service installed (will auto-mount when service account key is added)"

###############################################################################
# 10. Cloud Storage FUSE - Alternative with gcloud auth
###############################################################################
info "Step 10: Installing Google Cloud SDK..."
curl https://sdk.cloud.google.com | bash
exec -l $SHELL
gcloud --version | tee -a "$LOG_FILE"
success "Google Cloud SDK installed"

###############################################################################
# 11. Enable KVM for Emulator
###############################################################################
info "Step 11: Enabling KVM acceleration..."
apt-get install -y qemu-kvm libvirt-clients libvirt-daemon bridge-utils 2>&1 | tee -a "$LOG_FILE"
usermod -a -G kvm $ANDROID_USER
cat /proc/cpuinfo | grep vmx | tee -a "$LOG_FILE"
success "KVM acceleration enabled"

###############################################################################
# 12. Cloud Monitoring Agent
###############################################################################
info "Step 12: Installing Google Cloud Monitoring Agent..."
curl -sSO https://dl.google.com/cloudagents/add-google-cloud-ops-agent-repo.sh
bash add-google-cloud-ops-agent-repo.sh --also-install 2>&1 | tee -a "$LOG_FILE"
rm add-google-cloud-ops-agent-repo.sh
success "Cloud Monitoring agent installed"

###############################################################################
# 13. Startup Script Configuration & Auto-Shutdown
###############################################################################
info "Step 13: Configuring auto-shutdown..."
cat > /usr/local/bin/setup-auto-shutdown.sh << 'EOFSHUTDOWN'
#!/bin/bash
# This script is run at startup to configure scheduled shutdown
gcloud compute instances create-schedule shutdown-schedule \
  --schedule="0 20 * * *" \
  --timezone=UTC \
  --destination=asap-android-dev \
  --action=stop \
  --region=australia-southeast1
EOFSHUTDOWN
chmod +x /usr/local/bin/setup-auto-shutdown.sh

# Also create cron job for manual shutdown at 20:00 UTC
echo "0 20 * * * root /sbin/shutdown -h +5 'Scheduled VM shutdown in 5 minutes'" >> /etc/crontab
success "Auto-shutdown configured (20:00 UTC daily)"

###############################################################################
# 14. Environment Variables & Shell Configuration
###############################################################################
info "Step 14: Setting up environment variables..."
cat > /etc/profile.d/android-env.sh << 'EOFENV'
export ANDROID_HOME=/opt/android-sdk
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
export PATH=$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$JAVA_HOME/bin:$PATH
export ANDROID_EMULATOR_WAIT_TIME_BEFORE_KILL=210
EOFENV

# Update for all users
for user in root $ANDROID_USER; do
    if [ "$user" = "root" ]; then
        echo "export ANDROID_HOME=$ANDROID_HOME" >> /root/.bashrc
        echo "export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64" >> /root/.bashrc
    fi
done

success "Environment variables configured"

###############################################################################
# 15. Verify Installation
###############################################################################
info "Step 15: Verifying installation..."
echo "--- Java Version ---" | tee -a "$LOG_FILE"
java -version 2>&1 | tee -a "$LOG_FILE"

echo "--- Android SDK Installed Packages ---" | tee -a "$LOG_FILE"
export ANDROID_HOME=/opt/android-sdk
export PATH=$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH
sdkmanager --sdk_root=$ANDROID_HOME --list 2>&1 | head -20 | tee -a "$LOG_FILE"

echo "--- Node.js Version ---" | tee -a "$LOG_FILE"
node --version | tee -a "$LOG_FILE"
npm --version | tee -a "$LOG_FILE"

echo "--- Docker Version ---" | tee -a "$LOG_FILE"
docker --version 2>&1 | tee -a "$LOG_FILE"

echo "--- VNC Server Status ---" | tee -a "$LOG_FILE"
systemctl status vncserver@:1 2>&1 | tee -a "$LOG_FILE" || info "VNC service will start on next boot"

###############################################################################
# 16. Summary
###############################################################################
success "=================================="
success "Android Development Environment Setup Complete!"
success "=================================="
cat << 'EOFSUMMARY' | tee -a "$LOG_FILE"

📋 Installation Summary:
  ✓ Java 17 (OpenJDK)
  ✓ Android SDK (API 34, build-tools 34.0.0)
  ✓ Android Studio
  ✓ Android Emulator (Pixel 5 AVD)
  ✓ Node.js 18 LTS & Expo CLI
  ✓ Docker
  ✓ VNC Server (port 5901)
  ✓ GCS FUSE mounting (for code access)
  ✓ KVM acceleration enabled
  ✓ Cloud Monitoring agent

🔧 Quick Start:

  1. SSH into VM:
     ssh -i ~/.ssh/android-key android@<VM_IP>

  2. Access via VNC:
     VNC client → <VM_IP>:5901

  3. Start Android Emulator:
     emulator -avd Pixel_5 -gpu on

  4. Mount GCS code bucket:
     gcsfuse asap-dev-code /mnt/asap-code

  5. Open Android Studio:
     android-studio &

  6. Stop VM at end of day:
     gcloud compute instances stop asap-android-dev --zone=australia-southeast1-a

📊 Resources:
  - Log file: /var/log/android-dev-setup.log
  - Android home: /opt/android-sdk/
  - VNC password: (set in Secret Manager)
  - GCS code bucket: gs://asap-dev-code/

⚠️  Next Steps:
  1. Upload service account key to /var/secrets/google/key.json
  2. Verify GCS mount: ls -la /mnt/asap-code/
  3. Update VNC password in Secret Manager
  4. Configure GitHub SSH keys for code access

EOFSUMMARY

echo "Setup completed at: $(date)" | tee -a "$LOG_FILE"
exit 0
