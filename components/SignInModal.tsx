import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, Animated, Pressable, Platform } from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { COLORS, FONTS } from '../constants/theme';
import { GOOGLE_CLIENT_ID } from '../utils/helpers';

interface SignInModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  message?: string;
}

export default function SignInModal({ visible, onClose, onSuccess, message }: SignInModalProps) {
  const auth = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const backdropFade = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.9)).current;
  const loginInProgressRef = useRef(false);

  useEffect(() => {
    if (visible) {
      setError('');
      setLoading(false);
      setSigningIn(false);
      loginInProgressRef.current = false;
      Animated.parallel([
        Animated.timing(backdropFade, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.timing(cardScale, { toValue: 1, duration: 250, useNativeDriver: true }),
      ]).start();

      // Load Google + Facebook SDKs
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        if (!(window as any).google?.accounts?.id && !document.querySelector('script[src*="accounts.google.com/gsi/client"]')) {
          const s = document.createElement('script');
          s.src = 'https://accounts.google.com/gsi/client';
          s.async = true;
          document.head.appendChild(s);
        }
        if (!(window as any).FB && !document.querySelector('script[src*="connect.facebook.net"]')) {
          (window as any).fbAsyncInit = () => {
            (window as any).FB.init({ appId: process.env.EXPO_PUBLIC_FACEBOOK_APP_ID || '', cookie: true, xfbml: false, version: 'v19.0' });
          };
          const s = document.createElement('script');
          s.src = 'https://connect.facebook.net/en_US/sdk.js';
          s.async = true;
          document.head.appendChild(s);
        }
      }
    } else {
      Animated.parallel([
        Animated.timing(backdropFade, { toValue: 0, duration: 150, useNativeDriver: true }),
        Animated.timing(cardScale, { toValue: 0.9, duration: 150, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  // Escape key closes
  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [visible, onClose]);

  const performSocialLogin = useCallback(async (
    provider: 'apple' | 'google' | 'facebook',
    idToken: string,
    firstName?: string,
    lastName?: string,
    accessToken?: string,
  ) => {
    setSigningIn(true);
    try {
      await auth.socialLogin(provider, idToken, firstName, lastName, accessToken);
      setLoading(false);
      setSigningIn(false);
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Sign-in failed');
      setLoading(false);
      setSigningIn(false);
      loginInProgressRef.current = false;
    }
  }, [auth, onClose, onSuccess]);

  const handleGoogle = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const google = (window as any).google;
      if (!google?.accounts?.oauth2) throw new Error('Google not loaded yet');
      const tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: 'openid email profile',
        callback: async (r: any) => {
          if (r.error) { setError('Sign-in failed'); setLoading(false); return; }
          if (r.access_token && !loginInProgressRef.current) {
            loginInProgressRef.current = true;
            await performSocialLogin('google', '', undefined, undefined, r.access_token);
          }
        },
        error_callback: () => setLoading(false),
      });
      tokenClient.requestAccessToken();
    } catch (err: any) {
      setError(err.message || 'Sign-in failed');
      setLoading(false);
    }
  }, [performSocialLogin]);

  const handleApple = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const AppleAuth = await import('expo-apple-authentication');
      const credential = await AppleAuth.signInAsync({
        requestedScopes: [AppleAuth.AppleAuthenticationScope.FULL_NAME, AppleAuth.AppleAuthenticationScope.EMAIL],
      });
      if (!credential.identityToken) throw new Error('No identity token');
      await performSocialLogin('apple', credential.identityToken, credential.fullName?.givenName || undefined, credential.fullName?.familyName || undefined);
    } catch (err: any) {
      if (err.code !== 'ERR_REQUEST_CANCELED') setError(err.message || 'Sign-in failed');
      setLoading(false);
    }
  }, [performSocialLogin]);

  const handleFacebook = useCallback(async () => {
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
      await performSocialLogin('facebook', '', undefined, undefined, loginResponse.authResponse.accessToken);
    } catch (err: any) {
      if (err.message !== 'Sign-in cancelled') setError(err.message || 'Sign-in failed');
      setLoading(false);
    }
  }, [performSocialLogin]);

  if (!visible) return null;

  return (
    <>
      <style>{`
        .modal-signin-btn {
          position: relative;
          display: flex; align-items: center; justify-content: center; gap: 10px;
          padding: 14px 24px; min-height: 48px; border-radius: 12px;
          font-family: ${FONTS.bold}; font-size: 16px; letter-spacing: 0.5px;
          cursor: pointer; width: 100%; transition: transform 0.15s;
        }
        .modal-signin-btn:hover { transform: scale(1.02); }
        .modal-signin-btn:active { transform: scale(0.98); }
        .modal-signin-btn:focus-visible { outline: 2px solid #6B9EFF; outline-offset: 2px; }
        .modal-google { background: #fff; border: 1px solid rgba(0,0,0,0.1); color: #1f1f1f; }
        .modal-apple { background: #000; border: 1px solid rgba(255,255,255,0.2); color: #fff; }
        .modal-facebook { background: #1877F2; border: 1px solid rgba(255,255,255,0.1); color: #fff; }
        @media (prefers-reduced-motion: reduce) { .modal-signin-btn { transition: none; } }
      `}</style>

      <Animated.View style={{
        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100,
        justifyContent: 'center', alignItems: 'center',
        opacity: backdropFade,
      } as any}>
        <Pressable
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)' } as any}
          onPress={onClose}
          accessibilityLabel="Close sign-in"
        />

        <Animated.View style={{
          backgroundColor: 'rgba(30,30,30,0.95)',
          borderRadius: 20, padding: 28, marginHorizontal: 24,
          maxWidth: 380, width: '100%',
          borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
          transform: [{ scale: cardScale }],
        }}>
          {signingIn ? (
            <View style={{ alignItems: 'center', paddingVertical: 32 }}>
              <div style={{
                width: 48, height: 48,
                border: '3px solid rgba(255,255,255,0.15)',
                borderTopColor: '#388E3C',
                borderRadius: '50%',
                animation: 'modal-spin 0.8s linear infinite',
              } as any} />
              <style>{`@keyframes modal-spin { to { transform: rotate(360deg); } }`}</style>
              <Text style={{ fontFamily: FONTS.regular, fontSize: 15, color: 'rgba(255,255,255,0.7)', marginTop: 16 }}>Signing you in…</Text>
            </View>
          ) : (
            <>
              <Text style={{ fontFamily: FONTS.bold, fontSize: 22, color: '#fff', textAlign: 'center', marginBottom: 8 }}>Sign in</Text>
              {message ? (
                <Text style={{ fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginBottom: 20, lineHeight: 20 }}>{message}</Text>
              ) : null}

              <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 10, width: '100%' }}>
                <div style={{ display: 'flex', gap: 10, width: '100%' }}>
                  <button className="modal-signin-btn modal-google" onClick={handleGoogle} disabled={loading} aria-label="Sign in with Google" style={{ flex: 1, fontSize: 14, padding: '14px 12px' }}>
                    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                    </svg>
                    {loading ? '…' : 'Google'}
                  </button>
                  <button className="modal-signin-btn modal-facebook" onClick={handleFacebook} disabled={loading} aria-label="Sign in with Facebook" style={{ flex: 1, fontSize: 14, padding: '14px 12px' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                    </svg>
                    {loading ? '…' : 'Facebook'}
                  </button>
                </div>
                <button className="modal-signin-btn modal-apple" onClick={handleApple} disabled={loading} aria-label="Sign in with Apple">
                  <svg width="18" height="22" viewBox="0 0 384 512" fill="#fff" aria-hidden="true">
                    <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/>
                  </svg>
                  {loading ? 'Signing in…' : 'Sign in with Apple'}
                </button>
              </div>

              {error ? (
                <Text style={{ marginTop: 12, fontFamily: FONTS.regular, color: '#EF5350', fontSize: 13, textAlign: 'center' }} accessibilityRole="alert">{error}</Text>
              ) : null}
            </>
          )}
        </Animated.View>
      </Animated.View>
    </>
  );
}
