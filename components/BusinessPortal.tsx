import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, TextInput, Animated } from 'react-native';
import { COLORS, FONTS, SPACING } from '../constants/theme';
import * as api from '../services/api';

type Screen = 'login' | 'register' | 'dashboard';

interface BusinessPortalProps {
  onClose: () => void;
}

function Spinner({ size = 32, color = '#388E3C' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{
        width: size, height: size,
        border: `3px solid rgba(255,255,255,0.12)`,
        borderTopColor: color,
        borderRadius: '50%',
        animation: 'dash-spin 0.8s linear infinite',
      } as any} />
      <style>{`@keyframes dash-spin { to { transform: rotate(360deg); } }`}</style>
    </View>
  );
}

function Badge({ status }: { status: string }) {
  const badgeStyle = [styles.badge, { backgroundColor: '#444'}];
  if (status === 'pending') badgeStyle.push({ backgroundColor: '#FFA000' });
  if (status === 'responded') badgeStyle.push({ backgroundColor: '#1976D2' });
  if (status === 'completed') badgeStyle.push({ backgroundColor: '#388E3C' });
  return (
    <View style={badgeStyle}>
      <Text style={styles.badgeText}>{status.toUpperCase()}</Text>
    </View>
  );
}

export default function BusinessPortal({ onClose }: BusinessPortalProps) {
  const [screen, setScreen] = useState<Screen>('login');
  const [token, setToken] = useState<string | null>(null);
  const [business, setBusiness] = useState<api.BusinessProfile | null>(null);
  const fadeIn = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeIn, { toValue: 1, duration: 400, useNativeDriver: true }).start();
  }, []);

  return (
    <Animated.View style={[styles.overlay, { opacity: fadeIn }]}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close business portal" />
      <View style={styles.modal}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            {screen === 'login' ? 'Business Login' : screen === 'register' ? 'Register Business' : business?.name || 'Dashboard'}
          </Text>
          <Pressable onPress={onClose} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel="Close">
            <Text style={{ fontSize: 18, color: 'rgba(255,255,255,0.7)', fontFamily: FONTS.bold }}>✕</Text>
          </Pressable>
        </View>

        {screen === 'login' && (
          <LoginScreen
            onSuccess={(t, b) => { setToken(t); setBusiness(b); setScreen('dashboard'); }}
            onRegister={() => setScreen('register')}
          />
        )}
        {screen === 'register' && (
          <RegisterScreen
            onSuccess={(t, b) => { setToken(t); setBusiness(b); setScreen('dashboard'); }}
            onBack={() => setScreen('login')}
          />
        )}
        {screen === 'dashboard' && business && (
          <DashboardScreen
            business={business}
            onLogout={() => { setToken(null); setBusiness(null); setScreen('login'); }}
          />
        )}
      </View>
    </Animated.View>
  );
}


function LoginScreen({ onSuccess, onRegister }: { onSuccess: (token: string, biz: api.BusinessProfile) => void; onRegister: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      setError('Please enter email and password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await api.businessLogin(email, password);
      onSuccess(result.token, result.business);
    } catch (err: any) {
      setError(err?.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.formContainer}>
      {!!error && <Text style={styles.errorText}>{error}</Text>}
      <TextInput style={styles.input} placeholder="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <TextInput style={styles.input} placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry />
      <Pressable style={[styles.button, loading && styles.buttonDisabled]} onPress={handleLogin} disabled={loading}>
        <Text style={styles.buttonText}>{loading ? 'Logging in...' : 'Login'}</Text>
      </Pressable>
      <Pressable style={styles.linkButton} onPress={onRegister}>
        <Text style={styles.linkText}>Don't have a business account? Register</Text>
      </Pressable>
    </View>
  );
}

function RegisterScreen({ onSuccess, onBack }: { onSuccess: (token: string, biz: api.BusinessProfile) => void; onBack: () => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!name || !email || !password) {
      setError('Name, email, and password are required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      // Corrected object structure for businessRegister
      const result = await api.businessRegister({ name, email, password, phone, address, service_categories: [] });
      onSuccess(result.token, result.business);
    } catch (err: any) {
      setError(err?.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.formContainer}>
      {!!error && <Text style={styles.errorText}>{error}</Text>}
      <TextInput style={styles.input} placeholder="Business Name" value={name} onChangeText={setName} />
      <TextInput style={styles.input} placeholder="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <TextInput style={styles.input} placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry />
      <TextInput style={styles.input} placeholder="Phone (optional)" value={phone} onChangeText={setPhone} />
      <TextInput style={styles.input} placeholder="Address (optional)" value={address} onChangeText={setAddress} />
      <Pressable style={[styles.button, loading && styles.buttonDisabled]} onPress={handleRegister} disabled={loading}>
        <Text style={styles.buttonText}>{loading ? 'Registering...' : 'Register'}</Text>
      </Pressable>
      <Pressable style={styles.linkButton} onPress={onBack}>
        <Text style={styles.linkText}>Already have an account? Login</Text>
      </Pressable>
    </View>
  );
}


function DashboardScreen({ business, onLogout }: { business: api.BusinessProfile; onLogout: () => void; }) {
  const [quotes, setQuotes] = useState<api.QuoteRequest[]>([]);
  const [activeTab, setActiveTab] = useState('pending');

  useEffect(() => {
    api.getBusinessQuotes().then(res => setQuotes(res.quoteRequests));
  }, []);
  
  const pendingQuotes = quotes.filter(q => (q.status || 'pending') === 'pending');
  const respondedQuotes = quotes.filter(q => (q.status || 'pending') === 'responded');
  const completedQuotes = quotes.filter(q => (q.status || 'pending') === 'completed');

  return (
    <ScrollView>
      {/* ... tabs ... */}
      {quotes.filter(q => (q.status || 'pending') === activeTab).map(q => (
        <View key={q.id} style={styles.quoteCard}>
          <Text style={styles.quoteClient}>{q.client_name || 'Unknown Client'}</Text>
          <Text style={styles.quoteDesc}>{q.description || 'No description'}</Text>
          <Badge status={q.status || 'pending'} />
        </View>
      ))}
       <Pressable style={styles.logoutBtn} onPress={onLogout}>
        <Text style={styles.logoutText}>Logout</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFillObject },
  modal: { width: '90%', maxWidth: 800, height: '80%', backgroundColor: COLORS.backgroundLight, borderRadius: SPACING.m, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: SPACING.m, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  headerTitle: { fontFamily: FONTS.bold, fontSize: 20, color: COLORS.text },
  closeBtn: { padding: 8 },
  formContainer: { padding: SPACING.m },
  input: { backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: 12, color: 'white', marginBottom: 12 },
  button: { backgroundColor: COLORS.accent, padding: 16, borderRadius: 8, alignItems: 'center' },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: 'white', fontFamily: FONTS.bold },
  linkButton: { marginTop: 16 },
  linkText: { color: COLORS.accent, textAlign: 'center' },
  errorText: { color: '#EF5350', marginBottom: 12, textAlign: 'center' },
  logoutBtn: { margin: SPACING.m, padding: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', borderRadius: 8, alignItems: 'center' },
  logoutText: { color: 'white' },
  quoteCard: { padding: SPACING.m, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  quoteClient: { fontFamily: FONTS.bold, color: 'white', fontSize: 16 },
  quoteDesc: { color: 'rgba(255,255,255,0.7)', marginTop: 4 },
  badge: { alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgeText: { color: 'white', fontSize: 10, fontFamily: FONTS.bold }
});