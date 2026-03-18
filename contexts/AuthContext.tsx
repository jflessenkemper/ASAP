import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as api from '../services/api';

interface AuthState {
  isLoading: boolean;
  userType: 'client' | 'employee' | null;
  user: api.ClientUser | api.EmployeeUser | null;
  token: string | null;
}

interface AuthContextValue extends AuthState {
  socialLogin: (provider: 'apple' | 'google', idToken: string, firstName?: string, lastName?: string, accessToken?: string) => Promise<void>;
  emailSignup: (firstName: string, lastName: string, email: string, address?: string, latitude?: number, longitude?: number) => Promise<void>;
  loginEmployee: (username: string, password: string) => Promise<{ employee_id: string }>;
  verifyEmployee2FA: (employee_id: string, code: string) => Promise<void>;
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

  // Restore session on mount (uses httpOnly cookie automatically)
  useEffect(() => {
    api.getMe()
      .then(({ userType, user }) => {
        setState({ isLoading: false, userType, user, token: null });
      })
      .catch(() => {
        api.setToken(null);
        setState({ isLoading: false, userType: null, user: null, token: null });
      });
  }, []);

  const socialLogin = useCallback(async (provider: 'apple' | 'google', idToken: string, firstName?: string, lastName?: string, accessToken?: string) => {
    const res = await api.socialLogin(provider, idToken, firstName, lastName, accessToken);
    api.setToken(res.token);
    setState({ isLoading: false, userType: 'client', user: res.user, token: res.token });
  }, []);

  const emailSignup = useCallback(async (firstName: string, lastName: string, email: string, address?: string, latitude?: number, longitude?: number) => {
    const res = await api.emailSignup(firstName, lastName, email, address, latitude, longitude);
    api.setToken(res.token);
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

  const logout = useCallback(async () => {
    try { await api.logout(); } catch {}
    api.setToken(null);
    setState({ isLoading: false, userType: null, user: null, token: null });
  }, []);

  return (
    <AuthContext.Provider value={{
      ...state,
      socialLogin,
      emailSignup,
      loginEmployee,
      verifyEmployee2FA,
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
