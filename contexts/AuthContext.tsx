import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as api from '../services/api';

interface AuthState {
  isLoading: boolean;
  userType: 'client' | 'employee' | 'business' | null;
  user: api.ClientUser | api.EmployeeUser | api.BusinessProfile | null;
  token: string | null;
}

interface AuthContextValue extends AuthState {
  socialLogin: (provider: 'apple' | 'google' | 'facebook', idToken: string, firstName?: string, lastName?: string, accessToken?: string) => Promise<void>;
  emailSignup: (firstName: string, lastName: string, email: string, address?: string, latitude?: number, longitude?: number) => Promise<void>;
  loginEmployee: (username: string, password: string) => Promise<{ employee_id: string }>;
  verifyEmployee2FA: (employee_id: string, code: string) => Promise<void>;
  testLogin: (username: string, password: string) => Promise<void>;
  updateUserLocation: (latitude: number, longitude: number) => Promise<void>;
  setUser: (user: api.ClientUser | api.EmployeeUser | api.BusinessProfile) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    isLoading: true,
    userType: null,
    user: null,
    token: null,
  });

  // On mount: try to restore existing session via cookie / stored token
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (__DEV__) {
        // DEV only: reset session to test new-user experience
        try { await api.logout(); } catch {}
        api.setToken(null);
        try { localStorage.removeItem('asap_visited'); } catch {}
        if (!cancelled) {
          setState({ isLoading: false, userType: null, user: null, token: null });
        }
        return;
      }
      // Production: restore session if valid cookie/token exists
      try {
        const me = await api.getMe();
        if (!cancelled) {
          setState({ isLoading: false, userType: me.userType, user: me.user, token: api.loadToken() });
        }
      } catch {
        // No valid session — show hero
        api.setToken(null);
        if (!cancelled) {
          setState({ isLoading: false, userType: null, user: null, token: null });
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const socialLogin = useCallback(async (provider: 'apple' | 'google' | 'facebook', idToken: string, firstName?: string, lastName?: string, accessToken?: string) => {
    const res = await api.socialLogin(provider, idToken, firstName, lastName, accessToken);
    api.setToken(res.token);
    try { localStorage.setItem('asap_visited', '1'); } catch {}
    setState({ isLoading: false, userType: 'client', user: res.user, token: res.token });
  }, []);

  const emailSignup = useCallback(async (firstName: string, lastName: string, email: string, address?: string, latitude?: number, longitude?: number) => {
    const res = await api.emailSignup(firstName, lastName, email, address, latitude, longitude);
    api.setToken(res.token);
    try { localStorage.setItem('asap_visited', '1'); } catch {}
    setState({ isLoading: false, userType: 'client', user: res.user, token: res.token });
  }, []);

  const loginEmployee = useCallback(async (username: string, password: string) => {
    const res = await api.loginEmployee(username, password);
    return { employee_id: res.employee_id };
  }, []);

  const verifyEmployee2FA = useCallback(async (employee_id: string, code: string) => {
    const res = await api.verifyEmployee2FA(employee_id, code);
    api.setToken(res.token);
    setState({ isLoading: false, userType: 'employee', user: res.user, token: res.token });
  }, []);

  const testLogin = useCallback(async (username: string, password: string) => {
    const res = await api.testLogin(username, password);
    api.setToken(res.token);
    try { localStorage.setItem('asap_visited', '1'); } catch {}
    setState({ isLoading: false, userType: 'client', user: res.user, token: res.token });
  }, []);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch {}
    api.setToken(null);
    setState({ isLoading: false, userType: null, user: null, token: null });
  }, []);

  const updateUserLocation = useCallback(async (latitude: number, longitude: number) => {
    // Optimistic: update local state immediately so tabs see coordinates right away
    setState(prev => {
      if (!prev.user) return prev;
      return { ...prev, user: { ...prev.user, latitude, longitude } as any };
    });
    // Persist to DB in background
    try { await api.updateLocation(latitude, longitude); } catch {}
  }, []);

  const setUser = useCallback((user: api.ClientUser | api.EmployeeUser | api.BusinessProfile) => {
    setState(prev => ({ ...prev, user }));
  }, []);

  return (
    <AuthContext.Provider value={{
      ...state,
      socialLogin,
      emailSignup,
      loginEmployee,
      verifyEmployee2FA,
      testLogin,
      updateUserLocation,
      setUser,
      logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
