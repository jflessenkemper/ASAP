# Deployment Checklist

**ASAP Development Environments Deployment**  
**Estimated Duration:** 2-3 weeks (development time)  
**Ready to Deploy:** ✅ Yes

---

## 📋 Pre-Deployment (Week 0)

### Prerequisites Verification
- [ ] GCP project `asap-489910` created
- [ ] Billing account linked & active
- [ ] Team members have GCP IAM access
- [ ] gcloud CLI installed on local machines (`gcloud --version`)
- [ ] GitHub repository access confirmed
- [ ] Terminal access (bash/zsh, not Windows CMD)

### Skip If Already Done
- [ ] MacStadium account created (for iOS)
- [ ] Credit card for MacStadium added
- [ ] Team SSH keys generated (`ssh-keygen -t ed25519`)

### Documentation Review
- [ ] Read: `infrastructure/DEV_ENVIRONMENTS.md` (architecture section)
- [ ] Read: `infrastructure/QUICK_START.md` (overview)
- [ ] Skim: `scripts/gcp-android-dev-create.sh` (understand workflow)

---

## ⚙️ Week 1: Deployment

### Monday: Android VM Creation

- [ ] SSH into your local machine (or VM with gcloud installed)
- [ ] Verify gcloud auth:
  ```bash
  gcloud auth application-default login
  gcloud config get-value project  # Should show asap-489910
  ```
- [ ] Download scripts:
  ```bash
  cd ~/ASAP
  git pull origin main
  ```
- [ ] Make scripts executable:
  ```bash
  chmod +x scripts/gcp-android-dev-create.sh
  chmod +x scripts/android-dev-setup.sh
  chmod +x scripts/monitor-costs.sh
  chmod +x scripts/cleanup-dev-environment.sh
  ```
- [ ] Review configuration (optional):
  ```bash
  cat scripts/gcp-android-dev-create.sh | head -50
  ```
- [ ] Execute VM creation:
  ```bash
  ./scripts/gcp-android-dev-create.sh \
    --project asap-489910 \
    --zone australia-southeast1-a \
    --vnc-password YourSecurePassword \
    --execute
  ```
- [ ] **Expected time:** 15-20 minutes (mostly waiting)
- [ ] Document output (IP address, project ID, etc.)

### Tuesday: Android VM Validation

- [ ] Check VM is running:
  ```bash
  gcloud compute instances describe asap-android-dev \
    --zone=australia-southeast1-a --format='get(status)'
  ```
- [ ] SSH test (command-line):
  ```bash
  gcloud compute ssh asap-android-dev --zone=australia-southeast1-a \
    -- echo "SSH works!"
  ```
- [ ] VNC connectivity test:
  ```bash
  IP=$(gcloud compute instances describe asap-android-dev \
    --zone=australia-southeast1-a \
    --format='get(networkInterfaces[0].accessConfigs[0].natIP)')
  echo "VNC IP: $IP:5901"
  # Use VNC viewer to connect (see credentials below)
  ```
- [ ] Retrieve VNC password:
  ```bash
  gcloud secrets versions access latest --secret="asap-android-vnc-pass"
  ```
- [ ] Verify GCS bucket mounting:
  ```bash
  gcloud compute ssh asap-android-dev --zone=australia-southeast1-a \
    -- ls -la /mnt/asap-code/
  ```
- [ ] Verify Android SDK installed:
  ```bash
  gcloud compute ssh asap-android-dev --zone=australia-southeast1-a \
    -- which android-studio
  ```
- [ ] Check startup logs:
  ```bash
  gcloud compute ssh asap-android-dev --zone=australia-southeast1-a \
    -- sudo tail -50 /var/log/android-dev-setup.log
  ```
- [ ] **Record:** External IP, internal IP, VNC password in team wiki

### Wednesday: iOS Mac Provisioning

- [ ] Go to macstadium.com and log in
  - [ ] Or create account if not done
  - [ ] Verify billing info is valid
- [ ] Provision Mac Mini M1 instance:
  - [ ] Click "Create Instance"
  - [ ] Select: Mac Mini M1, 16GB RAM, 250GB SSD
  - [ ] Select: macOS 14.x (latest Sonoma)
  - [ ] Click "Create"
  - [ ] **Wait:** Provisioning takes 2-5 minutes
- [ ] Receive SSH credentials via email
- [ ] SSH into Mac and run initial setup:
  ```bash
  ssh admin@<mac-ip>
  # Follow setup steps from DEV_ENVIRONMENTS.md Section 2.3
  ```
- [ ] **Expected time for Xcode:** 30-45 minutes
- [ ] Record Mac IP in team wiki

### Thursday: iOS Validation

- [ ] Verify Xcode installed:
  ```bash
  ssh admin@<mac-ip> -- xcodebuild -version
  ```
- [ ] Check iOS Simulators available:
  ```bash
  ssh admin@<mac-ip> -- xcrun simctl list devices
  ```
- [ ] Verify Node.js + Expo CLI:
  ```bash
  ssh admin@<mac-ip> -- node --version && expo --version
  ```
- [ ] Test git clone:
  ```bash
  ssh admin@<mac-ip> -- git clone git@github.com:yourorg/asap.git ~/asap-test
  ```
- [ ] Clean up test clone:
  ```bash
  ssh admin@<mac-ip> -- rm -rf ~/asap-test
  ```

### Friday: Cost Baseline & Team Training

- [ ] Run cost analysis:
  ```bash
  ./scripts/monitor-costs.sh --project asap-489910
  ```
- [ ] Document baseline costs
- [ ] Set up GCP billing alerts:
  - [ ] Log into GCP Console
  - [ ] Billing → Budgets & Alerts
  - [ ] Create budget: $300/month
  - [ ] Alert at 50%, 90%, 100%
- [ ] Schedule team training session (30 min)
- [ ] Create team documentation:
  - [ ] VM access instructions
  - [ ] VNC connection guide
  - [ ] Auto-shutdown policy (20:00 UTC)
  - [ ] Emergency contact info

---

## ✅ Week 2: First Build & Integration

### Monday: Android Build Test

- [ ] SSH into Android VM:
  ```bash
  gcloud compute ssh asap-android-dev --zone=australia-southeast1-a
  ```
- [ ] Clone or update ASAP repo:
  ```bash
  cd /mnt/asap-code
  git clone git@github.com:yourorg/asap.git .  # or git pull
  ```
- [ ] Build debug APK:
  ```bash
  ./gradlew clean assembleDebug
  ```
- [ ] **Expected time:** 5-10 minutes first build (slower due to gradle downloads)
- [ ] Verify APK created:
  ```bash
  ls -lh app/build/outputs/apk/debug/app-debug.apk
  ```
- [ ] Upload to GCS:
  ```bash
  gsutil cp app/build/outputs/apk/debug/app-debug.apk \
    gs://asap-dev-artifacts/android/apk/app-debug-$(date +%Y%m%d).apk
  ```

### Tuesday: Android Emulator Test

- [ ] Start Android Emulator:
  ```bash
  gcloud compute ssh asap-android-dev --zone=australia-southeast1-a
  # Inside VM:
  emulator -avd Pixel_5 -gpu on &
  # Takes 30-60 sec to boot
  ```
- [ ] Install debug APK on emulator:
  ```bash
  adb install app/build/outputs/apk/debug/app-debug.apk
  ```
- [ ] Verify app launches in emulator
- [ ] View logs:
  ```bash
  adb logcat | grep -i asap
  ```
- [ ] Test core functionality (location, map, etc. per your app)
- [ ] Stop emulator:
  ```bash
  emulator -avd Pixel_5 -kill
  ```

### Wednesday: iOS Build Test

- [ ] SSH into Mac:
  ```bash
  ssh admin@<mac-ip>
  ```
- [ ] Pull ASAP code:
  ```bash
  cd ~/asap
  git pull origin develop
  ```
- [ ] Install dependencies:
  ```bash
  npm install
  pod install
  ```
- [ ] Build for simulator:
  ```bash
  xcodebuild -workspace ASAP.xcworkspace \
    -scheme ASAP \
    -configuration Debug \
    -derivedDataPath ~/build \
    -sdk iphonesimulator \
    -arch arm64
  ```
- [ ] Launch in simulator:
  ```bash
  open ~/build/Build/Products/Debug-iphonesimulator/ASAP.app
  ```
- [ ] Verify app runs, test basic features
- [ ] Check logs (Console.app)

### Thursday: Team Dry-Run

- [ ] Onboard first developer:
  - [ ] Provide Android VM access instructions
  - [ ] Have them SSH in
  - [ ] Have them build APK
  - [ ] Have them open VNC desktop
  - [ ] Have them run emulator
- [ ] Onboard iOS developer:
  - [ ] Provide Mac SSH access
  - [ ] Have them pull code
  - [ ] Have them build for simulator
- [ ] Collect feedback
- [ ] Document any custom setup needed

### Friday: Monitoring & Handoff

- [ ] Verify auto-shutdown works:
  ```bash
  # Check at 20:05 UTC
  gcloud compute instances describe asap-android-dev \
    --zone=australia-southeast1-a --format='get(status)'
  # Should be TERMINATED
  ```
- [ ] Test startup:
  ```bash
  gcloud compute instances start asap-android-dev \
    --zone=australia-southeast1-a
  ```
- [ ] Verify VNC + Android Studio still work
- [ ] Document any issues found
- [ ] Schedule DevOps on-call rotation

---

## 🔄 Week 3: Optimization & Ops Handoff

### Monday: CI/CD Integration (Optional)

- [ ] Review `.github/workflows/` for mobile builds
- [ ] Configure EAS Build if using (can reduce local VM usage)
- [ ] Test automated builds via GitHub Actions
- [ ] Document build artifact locations

### Tuesday: Cost Optimization

- [ ] Run cost monitoring:
  ```bash
  ./scripts/monitor-costs.sh --format json > cost-baseline.json
  ```
- [ ] Review billing dashboard in GCP Console
- [ ] Identify any anomalies
- [ ] Confirm auto-shutdown is reducing costs
- [ ] Document monthly forecast

### Wednesday: Backup & Disaster Recovery

- [ ] Verify GCS bucket backups:
  ```bash
  gsutil ls gs://asap-dev-artifacts/
  gsutil ls gs://asap-dev-code/
  ```
- [ ] Create boot disk snapshot (Android):
  ```bash
  DISK=$(gcloud compute instances describe asap-android-dev \
    --zone=australia-southeast1-a --format='get(disks[0].source)' | grep -o '[^/]*$')
  gcloud compute disks create "asap-android-backup-$(date +%Y%m%d)" \
    --source-disk="$DISK" --source-disk-zone=australia-southeast1-a
  ```
- [ ] Document restore procedure
- [ ] Test restore from snapshot (optional, in dev env)

### Thursday: Documentation Updates

- [ ] Update `infrastructure/QUICK_START.md` with team-specific info:
  - [ ] Actual VM IP addresses (or IP ranges)
  - [ ] MacStadium IP address
  - [ ] Team VPN details
  - [ ] On-call contact info
- [ ] Create team wiki pages
- [ ] Record demo videos (optional):
  - [ ] VM startup & SSH
  - [ ] VNC connection
  - [ ] Building APK
  - [ ] Running emulator
  - [ ] iOS simulator

### Friday: Ops Handoff & Training

- [ ] Final team training (1 hour):
  - [ ] Daily startup/shutdown procedure
  - [ ] Emergency stops
  - [ ] Cost monitoring
  - [ ] Troubleshooting basics
- [ ] Assign DevOps on-call
- [ ] Document escalation path
- [ ] Store credentials securely:
  - [ ] VNC passwords in Secret Manager ✅ (auto-done)
  - [ ] SSH keys in 1Password/LastPass
  - [ ] GitHub SSH keys backed up
- [ ] Schedule monthly cost review meeting
- [ ] **Handoff complete!** 🎉

---

## 🚀 Post-Deployment (Ongoing)

### Daily (Automated)
- ✅ VM auto-stops at 20:00 UTC
- ✅ Monitoring agents collect metrics
- ✅ Backups created (GCS versioning)

### Weekly
- [ ] Run cost analysis: `./scripts/monitor-costs.sh`
- [ ] Check for anomalies in Cloud Monitoring
- [ ] Verify auto-shutdown happened
- [ ] No manual action needed if all green

### Monthly
- [ ] Review costs vs budget
- [ ] Check storage usage (clean if needed)
- [ ] Rotate credentials (90-day policy)
- [ ] Update team documentation
- [ ] Plan next month's resource needs

### Quarterly
- [ ] Review infrastructure performance
- [ ] Evaluate optimization opportunities
- [ ] Plan Phase 2 enhancements
- [ ] Team feedback & suggestions

---

## ⚠️ Critical Reminders

### DO ✅
- [ ] **STOP VM** at end of day (saves $$$)
- [ ] **BACKUP CODE** regularly (git push)
- [ ] **MONITOR COSTS** weekly
- [ ] **ROTATE CREDENTIALS** every 90 days
- [ ] **TEST BACKUPS** quarterly

### DON'T ❌
- ❌ Leave VM running 24/7 (costs $3k/month!)
- ❌ Store secrets in code
- ❌ Share service account keys in chat
- ❌ Delete GCS buckets without backup
- ❌ Modify startup scripts without testing

---

## 📞 Troubleshooting During Deployment

### Issue: "Quota exceeded" during VM creation
**Solution:**
1. Run: `gcloud compute project-info describe --project=asap-489910 | grep -i quota`
2. Visit GCP Console → Quotas
3. Request increase for `N2_CPUS` (Asia region)
4. Wait 5-10 minutes
5. Retry: `./scripts/gcp-android-dev-create.sh --execute`

### Issue: "Permission denied" when running scripts
**Solution:**
```bash
chmod +x scripts/*.sh
# Verify:
ls -la scripts/*.sh | grep '^-rwx'
```

### Issue: VM starts but setup takes > 15 minutes
**Solution:**
1. This is normal! First startup can take 12-15 minutes
2. Check logs: `gcloud compute instances get-serial-port-output asap-android-dev --zone=australia-southeast1-a --port=1 | tail -20`
3. Wait 5 more minutes and check again

### Issue: macOS setup hangs at Xcode
**Solution:**
1. This is normal! Xcode can take 30-45 minutes to download
2. Check: `ssh admin@<mac-ip> -- ps aux | grep -i xcode`
3. SSH window may timeout; reconnect to check progress
4. Once complete, run setup commands again

### Issue: "Cannot mount GCS bucket"
**Solution:**
1. Check credentials: `gcloud auth application-default login`
2. Verify service account has Storage Admin role
3. Manually remount: `gcsfuse asap-dev-code /mnt/asap-code`
4. Or restart: `systemctl restart gcsfuse`

---

## ✅ Deployment Complete Checklist

After finishing all 3 weeks, verify:

- [ ] Android VM running & accessible via SSH + VNC
- [ ] iOS Mac running & accessible via SSH
- [ ] Both can clone ASAP repo via git
- [ ] Android: Can build APK via ./gradlew
- [ ] iOS: Can build app via xcodebuild
- [ ] Emulator works (Android)
- [ ] Simulator works (iOS)
- [ ] Auto-shutdown triggers at 20:00 UTC
- [ ] Cost monitoring shows ~$196/month
- [ ] Team trained on daily procedures
- [ ] DevOps on-call established
- [ ] Backup restore tested (optional)
- [ ] Monthly cost review scheduled

---

## 🎉 Success Criteria

✅ **All of the above completed?**

**Congratulations!** You now have a production-ready iOS + Android development environment infrastructure. 

**Next steps:**
1. Start using daily (follow QUICK_START.md)
2. Monitor costs weekly (run `./scripts/monitor-costs.sh`)
3. Report any issues to DevOps on-call
4. Provide feedback for Phase 2 improvements

---

**Deployment Checklist Complete**  
**Status:** Ready to deploy  
**Estimated Cost:** ~$196/month (40 hrs/week)  
**Support:** See infrastructure/DEV_ENVIRONMENTS.md → Troubleshooting
