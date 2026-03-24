import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, TextInput, Animated } from 'react-native';

import { COLORS, FONTS, SPACING } from '../constants/theme';
import * as api from '../services/api';

type Screen = 'login' | 'register' | 'dashboard';

interface BusinessPortalProps {
  onClose: () => void;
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

// Needed for useRef in default export
import { useRef } from 'react';

function LoginScreen({ onSuccess, onRegister }: { onSuccess: (token: string, biz: api.BusinessProfile) => void; onRegister: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) return;
    setLoading(true);
    setError('');
    try {
      const result = await api.businessLogin(email.trim(), password);
      onSuccess(result.token, result.business);
    } catch (e: any) {
      setError(e.message || 'Login failed');
    }
    setLoading(false);
  };

  return (
    <ScrollView contentContainerStyle={styles.formContent}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Text style={styles.label}>Email</Text>
      <TextInput
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        placeholder="business@example.com"
        placeholderTextColor="rgba(255,255,255,0.35)"
        keyboardType="email-address"
        autoCapitalize="none"
        accessibilityLabel="Business email"
      />
      <Text style={styles.label}>Password</Text>
      <TextInput
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        placeholder="Password"
        placeholderTextColor="rgba(255,255,255,0.35)"
        secureTextEntry
        onSubmitEditing={handleLogin}
        accessibilityLabel="Password"
      />
      <Pressable
        onPress={handleLogin}
        style={[styles.primaryBtn, loading && { opacity: 0.5 }]}
        disabled={loading}
        accessibilityRole="button"
      >
        <Text style={styles.primaryBtnText}>{loading ? 'Signing in…' : 'Sign in'}</Text>
      </Pressable>
      <Pressable onPress={onRegister} style={styles.linkBtn} accessibilityRole="button">
        <Text style={styles.linkText}>Don't have an account? Register</Text>
      </Pressable>
    </ScrollView>
  );
}

function RegisterScreen({ onSuccess, onBack }: { onSuccess: (token: string, biz: api.BusinessProfile) => void; onBack: () => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [abn, setAbn] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || password.length < 8) {
      setError('Please fill in name, email, and password (min 8 chars)');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await api.businessRegister({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
        abn: abn.trim() || undefined,
      });
      onSuccess(result.token, result.business);
    } catch (e: any) {
      setError(e.message || 'Registration failed');
    }
    setLoading(false);
  };

  return (
    <ScrollView contentContainerStyle={styles.formContent}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Text style={styles.label}>Business name *</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="Your Business Pty Ltd"
        placeholderTextColor="rgba(255,255,255,0.35)"
        accessibilityLabel="Business name"
      />
      <Text style={styles.label}>Email *</Text>
      <TextInput
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        placeholder="business@example.com"
        placeholderTextColor="rgba(255,255,255,0.35)"
        keyboardType="email-address"
        autoCapitalize="none"
        accessibilityLabel="Business email"
      />
      <Text style={styles.label}>Password * (min 8 characters)</Text>
      <TextInput
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        placeholder="Password"
        placeholderTextColor="rgba(255,255,255,0.35)"
        secureTextEntry
        accessibilityLabel="Password"
      />
      <Text style={styles.label}>Phone</Text>
      <TextInput
        style={styles.input}
        value={phone}
        onChangeText={setPhone}
        placeholder="0412 345 678"
        placeholderTextColor="rgba(255,255,255,0.35)"
        keyboardType="phone-pad"
        accessibilityLabel="Phone number"
      />
      <Text style={styles.label}>ABN</Text>
      <TextInput
        style={styles.input}
        value={abn}
        onChangeText={setAbn}
        placeholder="12 345 678 901"
        placeholderTextColor="rgba(255,255,255,0.35)"
        accessibilityLabel="ABN"
      />
      <Pressable
        onPress={handleRegister}
        style={[styles.primaryBtn, loading && { opacity: 0.5 }]}
        disabled={loading}
        accessibilityRole="button"
      >
        <Text style={styles.primaryBtnText}>{loading ? 'Registering…' : 'Register'}</Text>
      </Pressable>
      <Pressable onPress={onBack} style={styles.linkBtn} accessibilityRole="button">
        <Text style={styles.linkText}>Already have an account? Sign in</Text>
      </Pressable>
    </ScrollView>
  );
}

function DashboardScreen({ business, onLogout }: { business: api.BusinessProfile; onLogout: () => void }) {
  const [quotes, setQuotes] = useState<api.QuoteRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [price, setPrice] = useState('');
  const [hours, setHours] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchQuotes();
  }, []);

  const fetchQuotes = async () => {
    try {
      const data = await api.getBusinessQuotes();
      setQuotes(data.quoteRequests || []);
    } catch {}
    setLoading(false);
  };

  const handleRespond = async (requestId: string) => {
    const priceNum = parseFloat(price);
    if (isNaN(priceNum) || priceNum <= 0) { setError('Enter a valid price'); return; }
    setError('');
    try {
      await api.respondToQuote(requestId, {
        price: priceNum,
        estimated_hours: hours ? parseFloat(hours) : undefined,
        notes: notes.trim() || undefined,
      });
      setRespondingId(null);
      setPrice('');
      setHours('');
      setNotes('');
      fetchQuotes();
    } catch (e: any) {
      setError(e.message || 'Failed to send quote');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.formContent}>
      {/* Access Code */}
      <View style={styles.codeCard}>
        <Text style={styles.codeLabel}>Your access code</Text>
        <Text style={styles.codeValue}>{business.access_code}</Text>
        <Text style={styles.codeHint}>Share this code with customers so they can add you to their jobs</Text>
      </View>

      {/* Quick stats */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNum}>{quotes.filter(q => q.status === 'pending').length}</Text>
          <Text style={styles.statLabel}>Pending</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNum}>{quotes.filter(q => q.status === 'quoted').length}</Text>
          <Text style={styles.statLabel}>Quoted</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNum}>{quotes.filter(q => q.status === 'accepted').length}</Text>
          <Text style={styles.statLabel}>Accepted</Text>
        </View>
      </View>

      {/* Quote Requests */}
      <Text style={styles.sectionTitle} accessibilityRole="header">Quote Requests</Text>

      {loading ? (
        <Text style={styles.loadingText}>Loading…</Text>
      ) : quotes.length === 0 ? (
        <Text style={styles.emptyText}>No quote requests yet</Text>
      ) : (
        quotes.map(q => (
          <View key={q.id} style={styles.quoteCard}>
            <View style={styles.quoteHeader}>
              <Text style={styles.quoteStatus}>{q.status.toUpperCase()}</Text>
              <Text style={styles.quoteDate}>{new Date(q.created_at).toLocaleDateString()}</Text>
            </View>
            <Text style={styles.quoteDesc}>{q.description}</Text>
            {q.client_name && <Text style={styles.quoteClient}>From: {q.client_name}</Text>}
            {q.quote_price != null && (
              <Text style={styles.quotePrice}>Your quote: ${Number(q.quote_price).toFixed(2)}</Text>
            )}

            {q.status === 'pending' && respondingId !== q.id && (
              <Pressable
                onPress={() => setRespondingId(q.id)}
                style={styles.respondBtn}
                accessibilityRole="button"
              >
                <Text style={styles.respondBtnText}>Respond with quote</Text>
              </Pressable>
            )}

            {respondingId === q.id && (
              <View style={styles.respondForm}>
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <TextInput
                  style={styles.input}
                  value={price}
                  onChangeText={setPrice}
                  placeholder="Price ($)"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  keyboardType="decimal-pad"
                  accessibilityLabel="Quote price"
                />
                <TextInput
                  style={styles.input}
                  value={hours}
                  onChangeText={setHours}
                  placeholder="Estimated hours (optional)"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  keyboardType="decimal-pad"
                  accessibilityLabel="Estimated hours"
                />
                <TextInput
                  style={[styles.input, { minHeight: 60 }]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Notes (optional)"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  multiline
                  accessibilityLabel="Quote notes"
                />
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                  <Pressable
                    onPress={() => setRespondingId(null)}
                    style={styles.cancelBtn}
                    accessibilityRole="button"
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleRespond(q.id)}
                    style={styles.primaryBtn}
                    accessibilityRole="button"
                  >
                    <Text style={styles.primaryBtnText}>Send quote</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        ))
      )}

      {/* Logout */}
      <Pressable onPress={onLogout} style={styles.logoutBtn} accessibilityRole="button">
        <Text style={styles.logoutText}>Log out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdrop: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  modal: {
    backgroundColor: 'rgba(25,25,25,0.95)',
    borderRadius: 20,
    width: '92%',
    maxWidth: 480,
    maxHeight: '85%',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    // @ts-ignore
    backdropFilter: 'blur(24px)',
    // @ts-ignore
    WebkitBackdropFilter: 'blur(24px)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  headerTitle: {
    fontFamily: FONTS.bold,
    fontSize: 20,
    color: COLORS.text,
    letterSpacing: 0.5,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  formContent: {
    padding: 20,
    gap: 12,
  },
  label: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: 'rgba(255,255,255,0.55)',
    letterSpacing: 0.5,
    textTransform: 'uppercase' as const,
  },
  input: {
    fontFamily: FONTS.regular,
    fontSize: 16,
    color: COLORS.text,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 44,
  },
  error: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: '#EF5350',
    textAlign: 'center',
  },
  primaryBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#388E3C',
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    color: '#fff',
  },
  linkBtn: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  linkText: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.accent,
  },
  codeCard: {
    backgroundColor: 'rgba(107,158,255,0.1)',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(107,158,255,0.25)',
    marginBottom: 8,
  },
  codeLabel: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 6,
  },
  codeValue: {
    fontFamily: FONTS.bold,
    fontSize: 32,
    color: COLORS.accent,
    letterSpacing: 4,
  },
  codeHint: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
    marginTop: 8,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  statNum: {
    fontFamily: FONTS.bold,
    fontSize: 24,
    color: COLORS.text,
  },
  statLabel: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: 'rgba(255,255,255,0.55)',
    marginTop: 2,
  },
  sectionTitle: {
    fontFamily: FONTS.bold,
    fontSize: 18,
    color: COLORS.text,
    marginTop: 8,
    marginBottom: 4,
  },
  loadingText: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
  },
  emptyText: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
    paddingVertical: 20,
  },
  quoteCard: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  quoteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  quoteStatus: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: '#FFB300',
    letterSpacing: 1,
  },
  quoteDate: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
  },
  quoteDesc: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 6,
  },
  quoteClient: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 4,
  },
  quotePrice: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: '#66BB6A',
    marginTop: 4,
  },
  respondBtn: {
    marginTop: 10,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(56,142,60,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(56,142,60,0.4)',
    alignItems: 'center',
  },
  respondBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: '#66BB6A',
  },
  respondForm: {
    marginTop: 10,
    gap: 8,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
  },
  logoutBtn: {
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
  },
  logoutText: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.text,
  },
});
