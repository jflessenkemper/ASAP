import React, { useState, useRef, useEffect } from 'react';
import {
  Text,
  Animated,
  Pressable,
} from 'react-native';
import BottomInput from './BottomInput';
import GlassmorphicButton from './GlassmorphicButton';
import { useAuth } from '../contexts/AuthContext';
import { COLORS, FONTS } from '../constants/theme';

export default function EmployeeLogin({
  visible,
  onBack,
}: {
  visible: boolean;
  onBack: () => void;
}) {
  const auth = useAuth();
  const [step, setStep] = useState<'credentials' | '2fa'>('credentials');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [promptChar, setPromptChar] = useState(0);
  const fadeIn = useRef(new Animated.Value(0)).current;
  const prompt = step === 'credentials' ? 'Employee access' : 'Enter verification code';

  useEffect(() => {
    if (!visible) return;
    setPromptChar(0);
    fadeIn.setValue(0);
    let i = 0;
    const interval = setInterval(() => {
      i++;
      setPromptChar(i);
      if (i >= prompt.length) {
        clearInterval(interval);
        Animated.timing(fadeIn, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      }
    }, 50);
    return () => clearInterval(interval);
  }, [visible, step]);

  const handleLogin = async () => {
    if (!username || !password) { setError('Please enter your username and password'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await auth.loginEmployee(username, password);
      setEmployeeId(res.employee_id);
      setStep('2fa');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!code || code.length !== 6) { setError('Please enter the 6-digit code'); return; }
    setLoading(true);
    setError('');
    try {
      await auth.verifyEmployee2FA(employeeId, code);
      // Auth state updates via context → EmployeeDashboard renders
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!visible) return null;

  return (
    <>
      <Pressable onPress={onBack} style={{ position: 'absolute', top: 16, left: 20, zIndex: 10, minHeight: 44, justifyContent: 'center' }} accessibilityRole="button" accessibilityLabel="Go back">
        <Text style={{ fontFamily: FONTS.regular, fontSize: 16, color: COLORS.accent }}>← Back</Text>
      </Pressable>

      <div role="heading" aria-level={1} style={{
        position: 'absolute' as const, top: 60, left: 24, right: 24,
        fontFamily: FONTS.bold, fontSize: 32, color: '#FFFFFF',
        userSelect: 'none' as const,
      }}>
        {prompt.slice(0, promptChar)}
      </div>

      {step === 'credentials' ? (
        <>
          <Animated.View style={{ position: 'absolute', bottom: 150, left: 24, right: 24, opacity: fadeIn }}>
            <BottomInput value={username} onChangeText={setUsername} placeholder="Username" accessibilityLabel="Username" type="text" />
          </Animated.View>
          <Animated.View style={{ position: 'absolute', bottom: 90, left: 24, right: 24, opacity: fadeIn }}>
            <BottomInput value={password} onChangeText={setPassword} placeholder="Password" accessibilityLabel="Password" type="password" onSubmit={handleLogin} />
          </Animated.View>
        </>
      ) : (
        <>
          <div role="status" aria-live="polite" style={{
            position: 'absolute' as const, top: 110, left: 24, right: 24,
            fontFamily: FONTS.regular, fontSize: 15, color: 'rgba(255,255,255,0.7)',
          }}>
            A 6-digit code was sent to your email
          </div>
          <Animated.View style={{ position: 'absolute', bottom: 90, left: 24, right: 24, opacity: fadeIn }}>
            <BottomInput value={code} onChangeText={setCode} placeholder="000000" accessibilityLabel="6-digit verification code" type="text" onSubmit={handleVerify} />
          </Animated.View>
        </>
      )}

      {error ? (
        <Text accessibilityRole="alert" aria-live="assertive" style={{ position: 'absolute', bottom: 55, left: 24, fontFamily: FONTS.regular, color: '#EF5350', fontSize: 13 }}>
          {error}
        </Text>
      ) : null}

      <Animated.View style={{ position: 'absolute', bottom: 20, alignSelf: 'center', opacity: fadeIn }}>
        <GlassmorphicButton
          label={loading ? 'Verifying…' : step === 'credentials' ? 'Log in' : 'Verify'}
          onPress={step === 'credentials' ? handleLogin : handleVerify}
        />
      </Animated.View>
    </>
  );
}
