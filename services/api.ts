export const API_BASE = process.env.EXPO_PUBLIC_API_URL || (typeof window !== 'undefined' && /^http:\/\/localhost:\d+$/.test(window.location?.origin || '') ? 'http://localhost:3001' : '');

const FETCH_TIMEOUT_MS = 15000;

// ─── TYPES ──────────────────────────────────────────────────────────────────
// Added by Ace to fix build errors from incomplete file reconstruction (Round 5)

export interface TimelineEntry {
  id: string;
  created_at: string;
  description: string;
  evidence_url?: string;
}

export interface Business {
  id:string;
  name: string;
  email: string;
  phone: string;
  address: string;
  service_categories: string[];
  is_verified: boolean;
  average_rating?: number;
  review_count?: number;
  lat?: number;
  lng?: number;
  distanceKm?: number;
  placeId?: string | null;
  rating?: number;
  totalRatings?: number;
  openNow?: boolean;
}

export interface ClientUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  avatar_url?: string;
  latitude?: number;
  longitude?: number;
}

export interface Job {
  id: string;
  client_id: string;
  employee_id?: string;
  problem_type: string;
  description: string;
  address: string;
  status: 'pending' | 'assigned' | 'in_progress' | 'paused' | 'completed' | 'cancelled';
  price: number;
  created_at: string;
  updated_at: string;
  completed_at?: string;
  is_free?: boolean;
  total_cost?: number;
}

export interface FuelPrice {
    station: string;
    address: string;
    price: number;
    type: string;
    distance: number;
}

export interface FuelPriceCard extends FuelPrice {
  stationLat?: number;
  stationLng?: number;
  fuelLabel?: string;
  station_name?: string;
  fuel_type?: string;
  station_brand?: string;
  pricePerLitre?: number;
  station_address?: string;
  distanceKm?: number;
}

export interface QuoteRequest {
    id: string;
    job_id: string;
    client_id: string;
    created_at: string;
    description?: string;
    quote_price?: number;
}

export interface BusinessProfile {
    id: string;
    name: string;
    email: string;
    phone: string;
    address: string;
    service_categories: string[];
    is_verified: boolean;
    access_code?: string;
}


// ─── API FUNCTIONS ──────────────────────────────────────────────────────────
// Added by Ace to fix build errors (Round 5)

export function removeFavorite(itemId: string) {
  return request<any>(`/api/favorites/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
}

export function saveFavorite(itemId: string, itemType: string) {
  return request<any>('/api/favorites', {
    method: 'POST',
    body: JSON.stringify({ itemId, itemType }),
  });
}

export function getClientJobs() {
  return request<Job[]>('/api/jobs/client');
}

export function getTimeline(jobId: string) {
  return request<TimelineEntry[]>(`/api/jobs/${encodeURIComponent(jobId)}/timeline`);
}

export function transcribeAudio(formData: Blob | FormData) {
  return request<{ text: string }>('/api/transcribe', {
    method: 'POST',
    body: formData,
  });
}

export function findBusinesses(query: string, location: string | number, radius?: number) {
  return request<{ businesses: Business[] }>(`/api/search/businesses?query=${encodeURIComponent(query)}&location=${encodeURIComponent(location.toString())}&radius=${radius}`);
}

export function findPublicBusinesses(query: string, location: string, radius?: number) {
  return publicRequest<{ businesses: Business[], query: string }>(`/api/public/businesses?query=${encodeURIComponent(query)}&location=${encodeURIComponent(location)}&radius=${radius}`);
}

export function geocodeLocation(lat: number | string, lng?: number) {
  return request<any>(`/api/location/geocode?lat=${lat}&lng=${lng}`);
}

export function geocodePublic(address: string) {
  return publicRequest<any>(`/api/public/geocode?address=${encodeURIComponent(address)}`);
}

export function getSavedBusinesses() {
  return request<Business[]>('/api/favorites/businesses');
}

export function getFuelPrices(lat: string | number, lng: string | number, fuelType: string) {
  return request<FuelPriceCard[]>(`/api/fuel?lat=${lat}&lng=${lng}&type=${fuelType}`);
}

export function getPublicFuelPrices(lat: string | number, lng?: number, fuelType?: string) {
  return publicRequest<FuelPriceCard[]>(`/api/public/fuel?lat=${lat}&lng=${lng}&type=${fuelType}`);
}

export function businessLogin(email: string, accessCode: string) {
  return request<{ token: string; business: BusinessProfile }>('/api/auth/business/login', {
    method: 'POST',
    body: JSON.stringify({ email, accessCode }),
  });
}

export function businessRegister(data: { name: string; email: string; phone: string; address: string; service_categories: string[] }) {
    return request<BusinessProfile>('/api/auth/business/register', {
        method: 'POST',
        body: JSON.stringify(data),
    });
}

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

export interface ProblemType {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export function getProblemTypes() {
  return publicRequest<{ problem_types: ProblemType[] }>('/api/public/problem-types');
}

export interface FuelPrice {
  fuel_type: string;
  price: number;
  station_name: string;
  station_brand: string;
  station_address: string;
  updated_at: string;
  distance: number;
}

export function searchFuelPrices(latitude: number, longitude: number, fuelType: string, radius: number) {
  return publicRequest<{ prices: FuelPrice[] }>(`/api/public/fuel-prices?latitude=${latitude}&longitude=${longitude}&fuelType=${fuelType}&radius=${radius}`);
}

// ─── User / Auth ───

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar_url: string;
  address: string;
  user_type: 'client' | 'employee';
  // Employee-specific
  skills?: string[];
  abn?: string;
  is_verified?: boolean;
}

export function getMyProfile() {
  return request<UserProfile>('/api/auth/me');
}

export function updateLocation(data: { latitude: number; longitude: number; consentTimestamp?: string; privacyPolicyVersion?: string; }) {
  return request<any>('/api/location', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateMyProfile(data: Partial<UserProfile>) {
  return request<UserProfile>('/api/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function uploadAvatar(formData: FormData) {
  return request<{ avatar_url: string }>('/api/auth/avatar', {
    method: 'POST',
    body: formData,
  });
}

// ─── Jobs ───

export interface Job {
  id: string;
  client_id: string;
  employee_id: string | null;
  problem_type: string;
  description: string;
  address: string;
  latitude: number;
  longitude: number;
  status: 'pending' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';
  price: number;
  created_at: string;
  client_name?: string;
  client_avatar_url?: string;
  employee_name?: string;
  employee_avatar_url?: string;
}

export function getJobs(status?: Job['status']) {
  const url = status ? `/api/jobs?status=${status}` : '/api/jobs';
  return request<{ jobs: Job[] }>(url);
}

export function getJob(id: string) {
  return request<{ job: Job }>(`/api/jobs/${encodeURIComponent(id)}`);
}

export function createJob(data: { problem_type: string; description: string; address: string; latitude: number; longitude: number; price: number }) {
  return request<Job>('/api/jobs', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function acceptJob(id: string) {
  return request<Job>(`/api/jobs/${encodeURIComponent(id)}/accept`, { method: 'POST' });
}

export function updateJobStatus(id: string, status: Job['status']) {
  return request<Job>(`/api/jobs/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function uploadJobPhoto(jobId: string, formData: FormData) {
  return request<{ photo_url: string }>(`/api/jobs/${encodeURIComponent(jobId)}/photos`, {
    method: 'POST',
    body: formData,
  });
}

// ─── Employee Specific ───

export function getAvailableJobs() {
  return request<{ jobs: Job[] }>('/api/employees/jobs/available');
}

export function getMyJobs() {
  return request<{ jobs: Job[] }>('/api/employees/jobs/mine');
}


// ─── Quote Requests ───

export interface QuoteRequest {
  id: string;
  client_id: string;
  client_name: string;
  client_avatar_url: string;
  job_description: string;
  job_address: string;
  created_at: string;
  status: 'pending' | 'quoted' | 'accepted' | 'cancelled';
}

export interface Quote {
  id: string;
  employee_id: string;
  employee_name: string;
  price: number;
  estimated_hours: number;
  notes: string;
  created_at: string;
}


// ─── Business Portal ───

export interface BusinessProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  service_categories: string[];
  is_verified: boolean;
}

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

export function respondToQuote(requestId: string, data: { price: number; estimated_hours?: number; notes?: string }) {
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
