import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as api from '../services/api';

interface AuthState {
  isLoading: boolean;
  userType: 'client' | 'employee' | null;
  user: api.ClientUser | api.EmployeeUser | null;
  token: string | null;
}

interface AuthContextValue extends AuthState {
  registerClient: (data: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    password: string;
    gender?: string;
    date_of_birth?: string;
    latitude?: number;
    longitude?: number;
  }) => Promise<void>;
  loginClient: (email: string, password: string) => Promise<void>;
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

  // Restore session on mount
  useEffect(() => {
    const token = api.loadToken();
    if (!token) {
      setState(s => ({ ...s, isLoading: false }));
      return;
    }

    api.getMe()
      .then(({ userType, user }) => {
        setState({ isLoading: false, userType, user, token });
      })
      .catch(() => {
        api.setToken(null);
        setState({ isLoading: false, userType: null, user: null, token: null });
      });
  }, []);

  const registerClient = useCallback(async (data: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    password: string;
    gender?: string;
    date_of_birth?: string;
    latitude?: number;
    longitude?: number;
  }) => {
    const res = await api.registerClient(data);
    api.setToken(res.token);
    setState({ isLoading: false, userType: 'client', user: res.user, token: res.token });
  }, []);

  const loginClient = useCallback(async (email: string, password: string) => {
    const res = await api.loginClient(email, password);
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
      registerClient,
      loginClient,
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
