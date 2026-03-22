import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, ScrollView, Image, Platform } from 'react-native';
import { COLORS, FONTS, SPACING } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import * as api from '../../services/api';

const pickImage = async (): Promise<{ uri: string; name: string; type: string } | null> => {
  if (Platform.OS === 'web') {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = () => {
        const file = input.files?.[0];
        if (file) resolve({ uri: URL.createObjectURL(file), name: file.name, type: file.type });
        else resolve(null);
      };
      input.click();
    });
  }
  try {
    const ImagePicker = require('expo-image-picker');
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      return { uri: a.uri, name: a.fileName || 'photo.jpg', type: a.mimeType || 'image/jpeg' };
    }
  } catch {}
  return null;
};

export default function ProfileTab() {
  const auth = useAuth();
  const user = auth.user as api.EmployeeUser;

  const [bio, setBio] = useState(user.bio || '');
  const [rate, setRate] = useState(String(user.rate_per_minute));
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [message, setMessage] = useState('');
  const [profilePic, setProfilePic] = useState(user.profile_picture_url || '');
  const [bannerPic, setBannerPic] = useState(user.banner_url || '');

  const level = user.level ?? 0;
  const xp = user.xp ?? 0;
  const xpToNext = user.xpToNext ?? 1000;
  const taxRate = user.taxRate ?? 25;
  const totalMinutes = user.total_minutes ?? 0;

  const uploadProfile = async (field: 'profile_picture' | 'banner') => {
    const img = await pickImage();
    if (!img) return;
    const fd = new FormData();
    if (Platform.OS === 'web') {
      const resp = await fetch(img.uri);
      const blob = await resp.blob();
      fd.append(field, blob, img.name);
    } else {
      fd.append(field, { uri: img.uri, name: img.name, type: img.type } as any);
    }
    try {
      const data = await api.updateEmployeeProfile(fd);
      if (field === 'profile_picture') setProfilePic(data.profile_picture_url || img.uri);
      else setBannerPic(data.banner_url || img.uri);
      setMessage('Image updated!');
    } catch (err: any) {
      setMessage(err.message);
    }
  };

  const handleSaveBio = async () => {
    const fd = new FormData();
    fd.append('bio', bio);
    try {
      await api.updateEmployeeProfile(fd);
      setMessage('Bio saved!');
    } catch (err: any) {
      setMessage(err.message);
    }
  };

  const handleUpdateRate = async () => {
    const num = parseFloat(rate);
    if (isNaN(num) || num <= 0) { setMessage('Please enter a valid rate'); return; }
    try {
      await api.updateRate(num);
      setMessage('Rate updated!');
    } catch (err: any) { setMessage(err.message); }
  };

  const handleChangePassword = async () => {
    if (!currentPw || !newPw) { setMessage('Both current and new passwords are required'); return; }
    try {
      await api.changePassword(currentPw, newPw);
      setMessage('Password changed!');
      setCurrentPw('');
      setNewPw('');
    } catch (err: any) { setMessage(err.message); }
  };

  useEffect(() => {
    if (message) { const t = setTimeout(() => setMessage(''), 3000); return () => clearTimeout(t); }
  }, [message]);

  const xpProgress = xpToNext > 0 ? (xp / xpToNext) : 0;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* Banner */}
      <Pressable onPress={() => uploadProfile('banner')} style={styles.bannerWrap} accessibilityRole="button" accessibilityLabel="Upload banner image">
        {bannerPic ? (
          <Image source={{ uri: bannerPic }} style={styles.bannerImg} accessibilityLabel="Profile banner" />
        ) : (
          <View style={styles.bannerPlaceholder}>
            <Text style={styles.bannerPlaceholderText}>Tap to set banner</Text>
          </View>
        )}
      </Pressable>

      {/* Profile pic */}
      <Pressable onPress={() => uploadProfile('profile_picture')} style={styles.avatarWrap} accessibilityRole="button" accessibilityLabel="Upload profile picture">
        {profilePic ? (
          <Image source={{ uri: profilePic }} style={styles.avatarImg} accessibilityLabel={`${user.username}'s profile picture`} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarInitial}>{(user.username || '?')[0].toUpperCase()}</Text>
          </View>
        )}
      </Pressable>

      <Text style={styles.username}>{user.username}</Text>
      <Text style={styles.email}>{user.email}</Text>

      {/* Level & XP */}
      <View style={styles.levelCard} accessibilityRole="progressbar" accessibilityLabel={`Level ${level}, ${xp} of ${xpToNext} XP`} accessibilityValue={{ min: 0, max: xpToNext, now: xp }}>
        <View style={styles.levelHeader}>
          <Text style={styles.levelLabel}>Level {level}</Text>
          <Text style={styles.xpLabel}>{xp} / {xpToNext} XP</Text>
        </View>
        <View style={styles.xpBarBg}>
          <View style={[styles.xpBarFill, { width: `${Math.min(xpProgress * 100, 100)}%` as any }]} />
        </View>
        <View style={styles.levelFooter}>
          <Text style={styles.metaText}>Total XP: {totalMinutes} minutes</Text>
          <Text style={styles.metaText}>Tax rate: {taxRate.toFixed(1)}%</Text>
        </View>
      </View>

      {/* Bio */}
      <View style={styles.card}>
        <Text style={styles.label}>Bio</Text>
        <TextInput
          value={bio}
          onChangeText={setBio}
          multiline
          numberOfLines={3}
            placeholder="Tell clients about yourself…"
          placeholderTextColor="rgba(255,255,255,0.4)"
          style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
          accessibilityLabel="Bio"
        />
        <Pressable onPress={handleSaveBio} style={[styles.btn, { marginTop: 8, alignSelf: 'flex-start' }]} accessibilityRole="button" accessibilityLabel="Save bio">
          <Text style={styles.btnText}>Save Bio</Text>
        </Pressable>
      </View>

      {/* Rate */}
      <View style={styles.card}>
        <Text style={styles.label}>Rate per minute ($)</Text>
        <View style={styles.row}>
          <TextInput value={rate} onChangeText={setRate} keyboardType="numeric" style={styles.input} placeholderTextColor="rgba(255,255,255,0.4)" accessibilityLabel="Rate per minute" />
          <Pressable onPress={handleUpdateRate} style={styles.btn} accessibilityRole="button" accessibilityLabel="Update rate"><Text style={styles.btnText}>Update</Text></Pressable>
        </View>
      </View>

      {/* Change Password */}
      <View style={styles.card}>
        <Text style={styles.label}>Change Password</Text>
        <TextInput value={currentPw} onChangeText={setCurrentPw} secureTextEntry placeholder="Current password" placeholderTextColor="rgba(255,255,255,0.4)" style={[styles.input, { marginBottom: 10 }]} accessibilityLabel="Current password" />
        <TextInput value={newPw} onChangeText={setNewPw} secureTextEntry placeholder="New password" placeholderTextColor="rgba(255,255,255,0.4)" style={styles.input} accessibilityLabel="New password" />
        <Pressable onPress={handleChangePassword} style={[styles.btn, { marginTop: 12, alignSelf: 'flex-start' }]} accessibilityRole="button" accessibilityLabel="Change password"><Text style={styles.btnText}>Change Password</Text></Pressable>
      </View>

      {message !== '' && <Text style={styles.message} accessibilityRole="alert" aria-live="polite">{message}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingBottom: 80 },
  bannerWrap: { width: '100%', height: 160 },
  bannerImg: { width: '100%', height: '100%', resizeMode: 'cover' },
  bannerPlaceholder: { flex: 1, backgroundColor: 'rgba(0,188,212,0.1)', justifyContent: 'center', alignItems: 'center' },
  bannerPlaceholderText: { fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.6)' },
  avatarWrap: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignSelf: 'center',
    marginTop: -45,
    borderWidth: 3,
    borderColor: COLORS.background,
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarPlaceholder: { flex: 1, backgroundColor: 'rgba(0,188,212,0.2)', justifyContent: 'center', alignItems: 'center' },
  avatarInitial: { fontFamily: FONTS.bold, fontSize: 36, color: COLORS.accent },
  username: { fontFamily: FONTS.bold, fontSize: 22, color: COLORS.text, textAlign: 'center', marginTop: 8 },
  email: { fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.6)', textAlign: 'center', marginBottom: 16 },
  levelCard: {
    marginHorizontal: SPACING.lg,
    backgroundColor: 'rgba(0,188,212,0.08)',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
    marginBottom: 16,
  },
  levelHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  levelLabel: { fontFamily: FONTS.bold, fontSize: 20, color: COLORS.accent },
  xpLabel: { fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.7)' },
  xpBarBg: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  xpBarFill: { height: '100%', borderRadius: 4, backgroundColor: COLORS.accent },
  levelFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  metaText: { fontFamily: FONTS.regular, fontSize: 12, color: 'rgba(255,255,255,0.6)' },
  card: {
    marginHorizontal: SPACING.lg,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 6,
    marginBottom: 16,
  },
  label: { fontFamily: FONTS.bold, fontSize: 12, color: 'rgba(255,255,255,0.6)', letterSpacing: 1, marginTop: 8 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 6 },
  input: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: COLORS.text,
    fontFamily: FONTS.regular,
    fontSize: 15,
  },
  btn: { backgroundColor: COLORS.accentDark, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8 },
  btnText: { fontFamily: FONTS.bold, fontSize: 13, color: '#fff' },
  message: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.accent, textAlign: 'center', marginTop: 8 },
});
