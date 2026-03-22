import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Animated,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { COLORS, FONTS } from '../constants/theme';
import { GOOGLE_CLIENT_ID } from '../utils/helpers';

export default function SupportIntake({
  visible,
  onComplete,
  onBack,
  onLocationUpdate,
}: {
  visible: boolean;
  onComplete: (location?: { lat: number; lng: number } | null) => void;
  onBack?: () => void;
  onLocationUpdate?: (loc: { lat: number; lng: number }) => void;
}) {
  const auth = useAuth();
  const { height: vh, width: vw } = useWindowDimensions();
  const vScale = Math.min(vh / 900, 1);
  const hScale = Math.min(vw / 600, 1);
  const hour = new Date().getHours();
  let word: string, emoji: string, greetingColor: string;
  if (hour < 12) { word = 'Morning'; emoji = ' ☀️'; greetingColor = '#FF9800'; }
  else if (hour < 18) { word = 'Afternoon'; emoji = ' ⛅'; greetingColor = '#2196F3'; }
  else { word = 'Evening'; emoji = ' 🌙'; greetingColor = '#CE93D8'; }

  // ── Phase: 'pitch' or 'loggingIn' ──
  const [phase, setPhase] = useState<'pitch' | 'loggingIn'>('pitch');
  const pitchFade = useRef(new Animated.Value(1)).current;
  const loggingInFade = useRef(new Animated.Value(0)).current;
  const signInFade = useRef(new Animated.Value(0)).current;
  const card1Fade = useRef(new Animated.Value(0)).current;
  const card2Fade = useRef(new Animated.Value(0)).current;
  const card3Fade = useRef(new Animated.Value(0)).current;
  const card4Fade = useRef(new Animated.Value(0)).current;
  const card5Fade = useRef(new Animated.Value(0)).current;

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loggingInDots, setLoggingInDots] = useState('');
  const [locationPrompt, setLocationPrompt] = useState(false);

  const loginInProgressRef = useRef(false);
  const preciseLocationRef = useRef<{ lat: number; lng: number } | null>(null);

  // ── Fade in sign-in buttons and benefit cards when visible ──
  useEffect(() => {
    if (!visible) return;
    signInFade.setValue(0);
    card1Fade.setValue(0);
    card2Fade.setValue(0);
    card3Fade.setValue(0);
    card4Fade.setValue(0);
    card5Fade.setValue(0);
    Animated.timing(signInFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    Animated.stagger(150, [
      Animated.timing(card1Fade, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.timing(card2Fade, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.timing(card3Fade, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.timing(card4Fade, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.timing(card5Fade, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]).start();
  }, [visible]);

  // ── Defer 3rd-party SDK loading until component is visible ──
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (!visible) return;

    // Google Identity Services
    if (!(window as any).google?.accounts?.id && !document.querySelector('script[src*="accounts.google.com/gsi/client"]')) {
      const gScript = document.createElement('script');
      gScript.src = 'https://accounts.google.com/gsi/client';
      gScript.async = true;
      document.head.appendChild(gScript);
    }

    // Facebook SDK
    if (!(window as any).FB && !document.querySelector('script[src*="connect.facebook.net"]')) {
      (window as any).fbAsyncInit = () => {
        (window as any).FB.init({
          appId: process.env.EXPO_PUBLIC_FACEBOOK_APP_ID || '',
          cookie: true,
          xfbml: false,
          version: 'v19.0',
        });
      };
      const fbScript = document.createElement('script');
      fbScript.src = 'https://connect.facebook.net/en_US/sdk.js';
      fbScript.async = true;
      document.head.appendChild(fbScript);
    }
  }, [visible]);

  // ── Google Sign-In (web) — opens Google popup directly ──
  const handleGoogleSignIn = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const google = (window as any).google;
        if (!google?.accounts?.oauth2) {
          throw new Error('Google Identity Services not loaded');
        }
        const tokenClient = google.accounts.oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: 'openid email profile',
          callback: async (tokenResponse: any) => {
            if (tokenResponse.error) {
              setError('Sign-in failed');
              setLoading(false);
              return;
            }
            if (tokenResponse.access_token && !loginInProgressRef.current) {
              loginInProgressRef.current = true;
              await performSocialLogin('google', '', undefined, undefined, tokenResponse.access_token);
            }
          },
          error_callback: () => {
            setLoading(false);
          },
        });
        tokenClient.requestAccessToken();
      } else {
        // Native (Android) — use expo-auth-session
        const { makeRedirectUri } = await import('expo-auth-session');
        const WebBrowser = await import('expo-web-browser');
        const AuthSession = await import('expo-auth-session');
        WebBrowser.maybeCompleteAuthSession();

        const redirectUri = makeRedirectUri({ scheme: 'asap' });
        const discovery = {
          authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
          tokenEndpoint: 'https://oauth2.googleapis.com/token',
        };

        const request = new AuthSession.AuthRequest({
          clientId: GOOGLE_CLIENT_ID,
          redirectUri,
          scopes: ['openid', 'profile', 'email'],
          responseType: AuthSession.ResponseType.Code,
        });

        const result = await request.promptAsync(discovery);
        if (result.type === 'success' && result.params?.id_token) {
          await performSocialLogin('google', result.params.id_token);
        } else {
          throw new Error('Sign-in cancelled');
        }
      }
    } catch (err: any) {
      if (err.message !== 'Sign-in cancelled') {
        setError(err.message || 'Sign-in failed');
      }
      setLoading(false);
    }
  }, []);

  // ── Apple Sign-In (iOS) ──
  const handleAppleSignIn = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const AppleAuth = await import('expo-apple-authentication');
      const credential = await AppleAuth.signInAsync({
        requestedScopes: [
          AppleAuth.AppleAuthenticationScope.FULL_NAME,
          AppleAuth.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (!credential.identityToken) {
        throw new Error('No identity token received');
      }

      await performSocialLogin(
        'apple',
        credential.identityToken,
        credential.fullName?.givenName || undefined,
        credential.fullName?.familyName || undefined,
      );
    } catch (err: any) {
      if (err.code !== 'ERR_REQUEST_CANCELED') {
        setError(err.message || 'Sign-in failed');
      }
      setLoading(false);
    }
  }, []);

  // ── Common: send token to server, show logging-in animation ──
  const performSocialLogin = useCallback(async (
    provider: 'apple' | 'google' | 'facebook',
    idToken: string,
    firstName?: string,
    lastName?: string,
    accessToken?: string,
  ) => {
    Animated.timing(pitchFade, { toValue: 0, duration: 400, useNativeDriver: true }).start(() => {
      setPhase('loggingIn');
      Animated.timing(loggingInFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    });

    try {
      await auth.socialLogin(provider, idToken, firstName, lastName, accessToken);
      setLoading(false);
      // Success — loggingIn timer will call onComplete()
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
      loginInProgressRef.current = false;
      setPhase('pitch');
      Animated.timing(pitchFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      Animated.timing(loggingInFade, { toValue: 0, duration: 300, useNativeDriver: true }).start();
    }
  }, [auth]);

  // ── Facebook Sign-In ──
  const handleFacebookSignIn = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const FB = (window as any).FB;
      if (!FB) throw new Error('Facebook SDK not loaded');
      const loginResponse: any = await new Promise((resolve, reject) => {
        FB.login((res: any) => {
          if (res.status === 'connected') resolve(res);
          else reject(new Error('Sign-in cancelled'));
        }, { scope: 'public_profile,email' });
      });
      const accessToken = loginResponse.authResponse.accessToken;
      await performSocialLogin('facebook', '', undefined, undefined, accessToken);
    } catch (err: any) {
      if (err.message !== 'Sign-in cancelled') {
        setError(err.message || 'Sign-in failed');
      }
      setLoading(false);
    }
  }, []);

  // ── "Logging in" animation ──
  useEffect(() => {
    if (phase !== 'loggingIn') return;
    let cancelled = false;
    let count = 0;
    const interval = setInterval(() => {
      count = (count + 1) % 4;
      setLoggingInDots('.'.repeat(count));
    }, 500);
    const timeout = setTimeout(() => {
      clearInterval(interval);
      if (cancelled) return;
      // Request location on the loading screen
      setLocationPrompt(true);
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (cancelled) return;
            const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            preciseLocationRef.current = loc;
            onLocationUpdate?.(loc);
            auth.updateUserLocation(loc.lat, loc.lng);
            setLocationPrompt(false);
            onComplete(loc);
          },
          async () => {
            if (cancelled) return;
            // Rejected — proceed without location (degraded mode)
            setLocationPrompt(false);
            loginInProgressRef.current = false;
            onComplete(null as any);
          },
          { enableHighAccuracy: true, timeout: 15000 }
        );
      } else {
        // No geolocation API — proceed without location
        setLocationPrompt(false);
        loginInProgressRef.current = false;
        onComplete(null as any);
      }
    }, 2500);
    return () => { cancelled = true; clearInterval(interval); clearTimeout(timeout); };
  }, [phase]);

  if (!visible) return null;

  return (
    <>
      <style>{`
        .social-signin-btn {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          padding: 16px 36px;
          min-height: 48px;
          border-radius: 12px;
          font-family: ${FONTS.bold};
          font-size: 18px;
          letter-spacing: 0.5px;
          cursor: pointer;
          overflow: hidden;
          transition: background 0.2s, transform 0.15s;
          width: 100%;
        }
        .social-signin-btn:hover { transform: scale(1.02); }
        .social-signin-btn:active { transform: scale(0.98); }
        .social-signin-btn:focus-visible { outline: 2px solid #6B9EFF; outline-offset: 2px; }
        .social-signin-btn:focus:not(:focus-visible) { outline: none; }
        .social-signin-btn::after {
          content: '';
          position: absolute;
          top: 0; left: -100%; width: 50%; height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent);
          animation: glass-shine-social 6s ease-in-out infinite;
        }
        @keyframes glass-shine-social {
          0% { left: -100%; }
          100% { left: 200%; }
        }
        .google-btn {
          background: #FFFFFF;
          border: 1px solid rgba(0,0,0,0.1);
          color: #1f1f1f;
        }
        .google-btn:hover { background: #f5f5f5; }
        .apple-btn {
          background: #000000;
          border: 1px solid rgba(255,255,255,0.2);
          color: #FFFFFF;
        }
        .apple-btn:hover { background: #1a1a1a; }
        .facebook-btn {
          background: #1877F2;
          border: 1px solid rgba(255,255,255,0.1);
          color: #FFFFFF;
        }
        .facebook-btn:hover { background: #1565C0; }
        @media (prefers-reduced-motion: reduce) {
          .social-signin-btn::after { animation: none; }
          .social-signin-btn { transition: none; }
          .social-signin-btn:focus-visible { outline-offset: 2px; }
        }
      `}</style>

      {/* ════ PITCH PHASE ════ */}
      <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: pitchFade, pointerEvents: phase === 'pitch' ? 'auto' : 'none' } as any}>

        <div style={{ paddingTop: '5%', paddingLeft: 24, paddingRight: 24 }}>
          <div style={{
            fontFamily: FONTS.bold, fontSize: Math.max(24, 42 * vScale), fontWeight: 700,
            color: '#FFFFFF', userSelect: 'none' as const,
            textAlign: 'center' as const,
          }} role="heading" aria-level={1}>
            Good <span style={{ color: greetingColor }}>{word}</span>{emoji}
          </div>
        </div>

        {/* ════ BENEFIT CARDS ════ */}
        <div style={{
          display: 'flex', flexWrap: 'wrap' as const, justifyContent: 'center' as const, gap: 10,
          paddingLeft: 20, paddingRight: 20, paddingTop: 16,
          maxWidth: 380, marginLeft: 'auto', marginRight: 'auto', width: '100%',
        }}>
          {[
            { fade: card1Fade, icon: '⚡', title: 'Services', desc: 'Plumbers, sparkies & more — booked in seconds', color: '#FFB300', bg: 'rgba(255,179,0,0.1)' },
            { fade: card2Fade, icon: '⛽', title: 'Fuel prices', desc: 'Live prices from every servo, sorted cheapest first', color: '#4CAF50', bg: 'rgba(76,175,80,0.1)' },
            { fade: card3Fade, icon: '🛒', title: 'Deal finder', desc: 'AI compares prices across stores instantly', color: '#6B9EFF', bg: 'rgba(107,158,255,0.1)' },
            { fade: card4Fade, icon: '🎙️', title: 'Voice AI', desc: 'Say what you need — we handle the rest', color: '#CE93D8', bg: 'rgba(206,147,216,0.1)' },
            { fade: card5Fade, icon: '🇦🇺', title: 'Aussie made', desc: 'Local tradies, local prices, real results', color: '#FF8A65', bg: 'rgba(255,138,101,0.1)' },
          ].map((card, i) => (
            <Animated.View key={i} style={{ width: i < 4 ? 'calc(50% - 5px)' : '100%', opacity: card.fade, transform: [{ translateY: card.fade.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] } as any}>
              <div style={{
                display: 'flex', flexDirection: 'column' as const, alignItems: 'center' as const,
                padding: '16px 12px', borderRadius: 14,
                background: card.bg, border: `1px solid ${card.color}33`,
                textAlign: 'center' as const, height: '100%',
                boxSizing: 'border-box' as const,
              }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 10, background: `${card.color}22`,
                  display: 'flex', alignItems: 'center' as const, justifyContent: 'center' as const,
                  marginBottom: 8,
                }}>
                  <span style={{ fontSize: 20 }} aria-hidden="true">{card.icon}</span>
                </div>
                <div style={{ fontFamily: FONTS.bold, fontSize: 15, color: card.color, marginBottom: 4 }}>{card.title}</div>
                <div style={{ fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.65)', lineHeight: '18px' }}>{card.desc}</div>
              </div>
            </Animated.View>
          ))}
        </div>

        {/* ════ SIGN-IN BUTTONS ════ */}
        <Animated.View style={{
          position: 'absolute', bottom: 80, left: 24, right: 24,
          opacity: signInFade,
          alignItems: 'center',
        }}>
          <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 10, width: '100%', maxWidth: 320 }}>
            <div style={{ display: 'flex', gap: 10, width: '100%' }}>
              <button
                className="social-signin-btn google-btn"
                onClick={handleGoogleSignIn}
                disabled={loading}
                aria-label="Sign in with Google"
                style={{ flex: 1, fontSize: 14, padding: '16px 12px' }}
              >
                <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                </svg>
                {loading ? '…' : 'Google'}
              </button>
              <button
                className="social-signin-btn facebook-btn"
                onClick={handleFacebookSignIn}
                disabled={loading}
                aria-label="Sign in with Facebook"
                style={{ flex: 1, fontSize: 14, padding: '16px 12px' }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="#FFFFFF" aria-hidden="true">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
                {loading ? '…' : 'Facebook'}
              </button>
            </div>
            <button
              className="social-signin-btn apple-btn"
              onClick={handleAppleSignIn}
              disabled={loading}
              aria-label="Sign in with Apple"
            >
              <svg width="20" height="24" viewBox="0 0 384 512" fill="#FFFFFF" aria-hidden="true">
                <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/>
              </svg>
              {loading ? 'Signing in\u2026' : 'Sign in with Apple'}
            </button>
          </div>
          {error ? (
            <Text style={{ marginTop: 12, fontFamily: FONTS.regular, color: '#EF5350', fontSize: 13, textAlign: 'center' }} accessibilityRole="alert">{error}</Text>
          ) : null}
        </Animated.View>
      </Animated.View>

      {/* ════ LOGGING IN ANIMATION ════ */}
      <Animated.View
        aria-live="polite"
        aria-atomic="true"
        accessibilityLabel={locationPrompt ? 'Location access needed' : 'Signing you in, please wait'}
        style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          opacity: loggingInFade,
          justifyContent: 'center', alignItems: 'center',
          pointerEvents: phase === 'loggingIn' ? 'auto' : 'none',
        } as any}
      >
        {locationPrompt ? (
          <View style={{ alignItems: 'center', paddingHorizontal: 32 }}>
            <Text style={{ fontSize: 48, marginBottom: 16 }}>📍</Text>
            <Text style={{ fontFamily: FONTS.bold, fontSize: 20, color: '#fff', textAlign: 'center', marginBottom: 8 }}>
              Location access needed
            </Text>
            <Text style={{ fontFamily: FONTS.regular, fontSize: 15, color: 'rgba(255,255,255,0.7)', textAlign: 'center', lineHeight: 22 }}>
              Allow location access so we can show you the best prices and services nearby.
            </Text>
          </View>
        ) : (
          <View style={{ width: 48, height: 48 }}>
            <div style={{
              width: 48, height: 48,
              border: '3px solid rgba(255,255,255,0.15)',
              borderTopColor: '#388E3C',
              borderRadius: '50%',
              animation: 'login-spin 0.8s linear infinite',
            } as any} />
            <style>{`@keyframes login-spin { to { transform: rotate(360deg); } }
              @media (prefers-reduced-motion: reduce) { [style*="login-spin"] { animation: none !important; } }`}</style>
          </View>
        )}
      </Animated.View>

    </>
  );
}
