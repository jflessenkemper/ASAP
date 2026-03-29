export const API_BASE = process.env.EXPO_PUBLIC_API_URL || (typeof window !== 'undefined' && /^http:\/\/localhost:\d+$/.test(window.location?.origin || '') ? 'http://localhost:3001' : '');

const FETCH_TIMEOUT_MS = 15000;

// In-memory token for native platforms; web uses httpOnly cookies
let authToken: string | null = null;

export function setToken(token: string | null) {
  authToken = token;
}

export function loadToken(): string | null {
  return authToken;
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {}),
  };

  // Only set Content-Type for non-FormData bodies
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  // Native platforms use Bearer token; web relies on httpOnly cookies
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  // AbortController for timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: 'include',
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(body.error || `Request failed: ${res.status}`);
    }

    return res.json();
  } catch (err: any) {
    if (err.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

// ─── Public (no auth) requests ───
async function publicRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(body.error || `Request failed: ${res.status}`);
    }

    return res.json();
  } catch (err: any) {
    if (err.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

// ─── Public API (anonymous) ───

export function getProblemTypes() {
  return publicRequest<{ problem_types: ProblemType[] }>('/api/public/problem-types');
}

export function getGlobalStats() {
  return publicRequest<{ jobs_completed: number, active_employees: number, avg_rating: number }>('/api/public/stats');
}

// ─── Types ───

export interface User {
  id: string;
  email: string;
  username: string;
  created_at: string;
  avatar_url?: string;
  role: 'client' | 'employee';
}

export interface ClientProfile {
  id: string;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  address: string;
  avatar_url?: string;
}

export interface Employee {
  id: string;
  username: string;
  email: string;
  rate_per_minute: number;
  is_active: boolean;
  total_minutes: number;
  profile_picture_url?: string;
  banner_url?: string;
  bio: string;
  latitude?: number;
  longitude?: number;
  created_at: string;
  avg_rating: number;
  total_reviews: number;
  level: number;
  xp: number;
  xpToNext: number;
  taxRate: number;
}

export interface Job {
  id: string;
  client_id: string;
  employee_id?: string;
  problem_type: string;
  description: string;
  address: string;
  latitude: number;
  longitude: number;
  status: 'pending' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';
  price: number;
  created_at: string;
  client_username: string;
  employee_username?: string;
  photos: { id: string; url: string; type: string }[];
}

export interface ProblemType {
  id: string;
  name: string;
  description: string;
  icon_name: string;
  estimated_minutes: number;
}

export interface QuoteRequest {
  id: string;
  client_id: string;
  problem_type: string;
  description: string;
  address: string;
  created_at: string;
  client_name: string;
  quotes_count: number;
  status: string;
}

export interface BusinessProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  abn: string;
  is_verified: boolean;
  service_categories: string[];
  website_url?: string;
  banner_url?: string;
  logo_url?: string;
}


// ─── Authentication ───

export function login(email: string, password: string, mfaCode?: string) {
  return request<{ token: string; user: User; mfa_required?: boolean }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, mfaCode }),
  });
}

export function clientSignup(data: any) {
  return request<{ token: string; user: User }>('/api/auth/signup/client', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function employeeSignup(data: any) {
  return request<{ token: string; user: User }>('/api/auth/signup/employee', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function businessSignup(data: any) {
  return request<{ token: string; user: User }>('/api/auth/signup/business', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function requestPasswordReset(email: string) {
  return request<void>('/api/auth/request-password-reset', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(token: string, password: string) {
  return request<void>('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
  });
}

export function verifyMfa(mfaCode: string) {
  return request<{ token: string; user: User }>('/api/auth/verify-mfa', {
    method: 'POST',
    body: JSON.stringify({ mfaCode }),
  });
}

export function getSession() {
  return request<{ user: User }>('/api/auth/session').catch(err => {
    // If we get a 401, it's not an "error" we need to show the user
    // It just means they aren't logged in.
    if (err.message?.includes('401')) {
      return { user: null };
    }
    throw err;
  });
}

export function logout() {
  return request<void>('/api/auth/logout', { method: 'POST' });
}

// ─── Jobs ───

export function getClientJobs() {
  return request<Job[]>('/api/jobs/client');
}

export function getEmployeeJobs() {
  return request<Job[]>('/api/jobs/employee');
}

export function createJob(data: {
  problem_type: string;
  description: string;
  address: string;
}) {
  return request<Job>('/api/jobs', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function getJobDetails(id: string) {
  return request<Job>(`/api/jobs/${encodeURIComponent(id)}`);
}

export function updateJobStatus(id: string, status: string, note?: string) {
  return request<Job>(`/api/jobs/${encodeURIComponent(id)}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status, note }),
  });
}

export function uploadJobEvidence(jobId: string, file: File) {
  const formData = new FormData();
  formData.append('evidence', file);
  return request<Job>(`/api/jobs/${encodeURIComponent(jobId)}/evidence`, {
    method: 'POST',
    body: formData,
  });
}

export function getNearbyJobs() {
  return request<Job[]>('/api/jobs/nearby');
}

// ─── Employee Profile ───

export function getEmployeeProfile() {
  return request<Employee>('/api/employees/profile');
}

export function updateEmployeeProfile(data: { bio?: string }) {
  const formData = new FormData();
  if (data.bio) formData.append('bio', data.bio);
  // Note: for file uploads, use uploadEmployeeFile
  return request<Employee>('/api/employees/profile', {
    method: 'PATCH',
    body: formData,
  });
}

export function updateLocation(latitude: number, longitude: number) {
  return request<void>('/api/employees/profile/location', {
    method: 'PATCH',
    body: JSON.stringify({ latitude, longitude }),
  });
}

export function uploadEmployeeFile(
  type: 'profile_picture' | 'banner',
  file: File
) {
  const formData = new FormData();
  formData.append(type, file);
  return request<Employee>('/api/employees/profile', {
    method: 'PATCH',
    body: formData,
  });
}

export function getEmployeeEarnings() {
  return request<any>('/api/employees/earnings');
}

// ─── Fuel Price API ───

export function getFuelPrices(lat: number, lng: number, fuelType: string) {
  return request<any>(`/api/fuel?lat=${lat}&lng=${lng}&fuelType=${fuelType}`);
}

// ─── Client Profile ───

export function getClientProfile() {
  return request<ClientProfile>('/api/clients/profile');
}

export function updateClientProfile(data: Partial<ClientProfile>) {
  return request<ClientProfile>('/api/clients/profile', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

// ─── Business Portal ───

export function getBusinessProfile() {
  return request<BusinessProfile>('/api/business/profile');
}

export function updateBusinessProfile(data: Partial<BusinessProfile>) {
  return request<BusinessProfile>('/api/business/profile', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function getBusinessQuotes(limit = 50, offset = 0) {
  return request<{ quoteRequests: QuoteRequest[] }>(`/api/business/quotes?limit=${limit}&offset=${offset}`);
}

export function respondToQuote( requestId: string, data: { price: number; estimated_hours?: number; notes?: string }) {
  return request<any>(`/api/business/quotes/${encodeURIComponent(requestId)}/respond`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function businessCodeLookup(code: string) {
  return publicRequest<{ business: { id: string; name: string; email: string; phone: string; address: string; service_categories: string[]; is_verified: boolean } }>('/api/business/code-lookup', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}
