export const API_BASE = process.env.EXPO_PUBLIC_API_URL || (typeof window !== 'undefined' && /^http:\/\/localhost:\d+$/.test(window.location?.origin || '') ? 'http://localhost:3001' : '');

const FETCH_TIMEOUT_MS = 15000;

// ─── TYPES ──────────────────────────────────────────────────────────────────

export interface TimelineEntry {
  id: string;
  created_at: string;
  description: string;
  evidence_url?: string;
}

export interface Business {
  id: string;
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
  status?: string;
  client_name?: string;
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

export interface MapMarker {
  lat: number;
  lng: number;
  label: string;
  color: string;
}

// ─── UTILS ──────────────────────────────────────────────────────────────────

let authToken: string | null = null;
if (typeof localStorage !== 'undefined') {
  authToken = localStorage.getItem('asap_token');
}

export function setToken(token: string | null) {
  authToken = token;
  if (typeof localStorage !== 'undefined') {
    if (token) localStorage.setItem('asap_token', token);
    else localStorage.removeItem('asap_token');
  }
}

export function loadToken() { return authToken; }

async function request<T>(path: string, options: any = {}): Promise<T> {
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {}),
    ...(options.headers || {}),
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      const error = await res.json().catch(() => ({ message: 'API request failed' }));
      throw new Error(error.message || `Error ${res.status}`);
    }

    return res.json();
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') throw new Error('Request timed out');
    throw err;
  }
}

async function publicRequest<T>(path: string, options: any = {}): Promise<T> {
  return request<T>(path, options);
}

// ─── API FUNCTIONS ──────────────────────────────────────────────────────────

export function removeFavorite(itemId: string) {
  return request<any>(`/api/favorites/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
}

export function saveFavorite(itemId: string, type: 'business' | 'fuel' | 'shop') {
  return request<any>('/api/favorites', {
    method: 'POST',
    body: JSON.stringify({ itemId, type }),
  });
}

export function getFavorites() {
  return request<{ favorites: any[] }>('/api/favorites');
}

export function searchBusinesses(query: string, lat?: number, lng?: number) {
  return publicRequest<Business[]>(`/api/public/search?q=${encodeURIComponent(query)}&lat=${lat}&lng=${lng}`);
}

export function searchFuelPrices(latitude: number, longitude: number, fuelType: string, radius: number) {
  return request<FuelPriceCard[]>(`/api/public/fuel?lat=${latitude}&lng=${longitude}&type=${fuelType}`);
}

export function businessRegister(data: { name: string; email: string; password?: string; phone?: string; abn?: string; address?: string; service_categories?: string[]; access_code?: string }) {
  return request<{ token: string; business: BusinessProfile }>('/api/auth/business/register', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function businessLogin(email: string, password?: string, code?: string) {
  return request<{ token: string; business: BusinessProfile }>('/api/auth/business/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, code }),
  });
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

export function getMe() {
  return request<{ user: ClientUser | any; userType: 'client' | 'employee' | 'business' }>('/api/auth/me');
}

export function logout() {
  return request<any>('/api/auth/logout', { method: 'POST' });
}
