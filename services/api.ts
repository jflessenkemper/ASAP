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

// ─── Public API (anonymous browsing) ───
export function getPublicFuelPrices(lat: number, lng: number, radius: number = 15) {
  return publicRequest<{ prices: FuelPriceCard[]; summary: string }>(
    `/api/public/fuel?lat=${lat}&lng=${lng}&radius=${radius}`
  );
}

export function searchPublicProducts(query: string) {
  return publicRequest<{ results: ProductResult[] }>('/api/public/shop', {
    method: 'POST',
    body: JSON.stringify({ query }),
  });
}

export function findPublicBusinesses(description: string, lat: number, lng: number) {
  return publicRequest<{ businesses: Business[]; query: string }>('/api/public/businesses', {
    method: 'POST',
    body: JSON.stringify({ description, lat, lng }),
  });
}

export function geocodePublic(query: string) {
  return publicRequest<{ results: GeocodeResult[] }>(`/api/public/geocode?q=${encodeURIComponent(query)}`);
}

// ─── Auth ───
export interface ClientUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  address: string;
  gender: string;
  date_of_birth: string;
  latitude: number | null;
  longitude: number | null;
  first_job_used: boolean;
  created_at: string;
}

export interface EmployeeUser {
  id: string;
  username: string;
  email: string;
  rate_per_minute: number;
  is_active: boolean;
  total_minutes: number;
  profile_picture_url: string | null;
  banner_url: string | null;
  bio: string | null;
  latitude: number | null;
  longitude: number | null;
  level: number;
  xp: number;
  xpToNext: number;
  taxRate: number;
  created_at: string;
}

export interface AuthResponse {
  token: string;
  user: ClientUser | EmployeeUser;
}

export function socialLogin(provider: 'apple' | 'google' | 'facebook', id_token: string, first_name?: string, last_name?: string, access_token?: string) {
  return request<AuthResponse>('/api/auth/social', {
    method: 'POST',
    body: JSON.stringify({ provider, id_token, access_token, first_name, last_name }),
  });
}

export function emailSignup(first_name: string, last_name: string, email: string, address?: string, latitude?: number, longitude?: number) {
  return request<AuthResponse>('/api/auth/email-signup', {
    method: 'POST',
    body: JSON.stringify({ first_name, last_name, email, address, latitude, longitude }),
  });
}

export function loginEmployee(username: string, password: string) {
  return request<{ message: string; employee_id: string }>('/api/auth/employee/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function verifyEmployee2FA(employee_id: string, code: string) {
  return request<AuthResponse>('/api/auth/employee/verify-2fa', {
    method: 'POST',
    body: JSON.stringify({ employee_id, code }),
  });
}

export function logout() {
  return request<{ message: string }>('/api/auth/logout', { method: 'POST' });
}

export function getMe() {
  return request<{ userType: 'client' | 'employee'; user: ClientUser | EmployeeUser }>('/api/auth/me');
}

export function testLogin(username: string, password: string) {
  return request<AuthResponse>('/api/auth/test-login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

// ─── Location ───
export function updateLocation(latitude: number, longitude: number) {
  return request<{ message: string }>('/api/location', {
    method: 'POST',
    body: JSON.stringify({ latitude, longitude }),
  });
}

export interface GeocodeResult {
  formatted_address: string;
  latitude: number;
  longitude: number;
}

export function geocodeLocation(query: string) {
  return request<{ results: GeocodeResult[] }>(`/api/location/geocode?q=${encodeURIComponent(query)}`);
}

// ─── Fuel ───
export interface FuelPriceCard {
  fuelType: string;
  fuelLabel: string;
  pricePerLitre: number;
  stationName: string;
  stationBrand: string;
  stationAddress: string;
  stationLat: number;
  stationLng: number;
  distanceKm: number;
}

export function getFuelPrices(lat: number, lng: number, radius: number = 15) {
  return request<{ prices: FuelPriceCard[]; summary: string }>(
    `/api/fuel/best-prices?lat=${lat}&lng=${lng}&radius=${radius}`
  );
}

// ─── Jobs ───
export interface JobPhoto {
  id: string;
  job_id: string;
  photo_url: string;
  caption: string;
  uploaded_by: string;
  uploaded_by_type: 'client' | 'employee';
  created_at: string;
}

export interface Business {
  name: string;
  rating: number;
  totalRatings: number;
  address: string;
  lat: number;
  lng: number;
  distanceKm: number;
  placeId: string;
  icon: string;
  openNow: boolean | null;
}

export interface Job {
  id: string;
  client_id: string;
  employee_id: string | null;
  description: string;
  status: 'pending' | 'assigned' | 'in_progress' | 'paused' | 'completed' | 'cancelled';
  rate_per_minute: number;
  total_seconds: number;
  total_cost: number;
  is_free: boolean;
  callout_free: boolean;
  difficulty_rating: number | null;
  estimated_duration_minutes: number | null;
  fuel_cost: number | null;
  fuel_distance_km: number | null;
  created_at: string;
  assigned_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  employee_name?: string;
  client_name?: string;
  client_phone?: string;
  client_address?: string;
  client_latitude?: number;
  client_longitude?: number;
  distance_km?: number;
  timeline?: TimelineEntry[];
  photos?: JobPhoto[];
}

export interface TimelineEntry {
  id: string;
  job_id: string;
  event_type: string;
  description: string;
  evidence_url: string | null;
  created_by_type: 'client' | 'employee' | 'system';
  created_by_id: string;
  created_at: string;
}

export function createJob(description: string, business?: { name: string; placeId: string; address: string }) {
  return request<Job>('/api/jobs', {
    method: 'POST',
    body: JSON.stringify({
      description,
      business_name: business?.name,
      business_place_id: business?.placeId,
      business_address: business?.address,
    }),
  });
}

export async function getClientJobs(limit = 50, offset = 0) {
  const { jobs } = await request<{ jobs: Job[] }>(`/api/jobs/client?limit=${limit}&offset=${offset}`);
  return jobs;
}

export async function getEmployeeJobs(limit = 50, offset = 0) {
  const { jobs } = await request<{ jobs: Job[] }>(`/api/jobs/employee?limit=${limit}&offset=${offset}`);
  return jobs;
}

export function getJob(id: string) {
  return request<Job>(`/api/jobs/${encodeURIComponent(id)}`);
}

export function acceptJob(jobId: string) {
  return request<{ message: string; fuel_cost: number | null; fuel_distance_km: number | null }>(
    `/api/jobs/${encodeURIComponent(jobId)}/accept`,
    { method: 'POST' }
  );
}

export function uploadJobPhoto(jobId: string, file: File | Blob, caption?: string) {
  const formData = new FormData();
  formData.append('file', file);
  if (caption) formData.append('caption', caption);
  return request<JobPhoto>(`/api/jobs/${encodeURIComponent(jobId)}/photos`, {
    method: 'POST',
    body: formData,
  });
}

export async function getJobPhotos(jobId: string) {
  const { photos } = await request<{ photos: JobPhoto[] }>(`/api/jobs/${encodeURIComponent(jobId)}/photos`);
  return photos;
}

export function startTimer(jobId: string) {
  return request<{ message: string }>(`/api/jobs/${encodeURIComponent(jobId)}/timer/start`, { method: 'POST' });
}

export function pauseTimer(jobId: string, elapsed_seconds: number) {
  return request<{ message: string }>(`/api/jobs/${encodeURIComponent(jobId)}/timer/pause`, {
    method: 'POST',
    body: JSON.stringify({ elapsed_seconds }),
  });
}

export function stopTimer(jobId: string, elapsed_seconds: number) {
  return request<{ message: string; total_seconds: number; total_cost: number; xp_earned: number }>(
    `/api/jobs/${encodeURIComponent(jobId)}/timer/stop`,
    { method: 'POST', body: JSON.stringify({ elapsed_seconds }) }
  );
}

export function addTimelineEntry(jobId: string, description: string, event_type?: string, evidence_url?: string) {
  return request<TimelineEntry>(`/api/jobs/${encodeURIComponent(jobId)}/timeline`, {
    method: 'POST',
    body: JSON.stringify({ description, event_type: event_type || 'note', evidence_url }),
  });
}

export async function getTimeline(jobId: string) {
  const { timeline } = await request<{ timeline: TimelineEntry[] }>(`/api/jobs/${encodeURIComponent(jobId)}/timeline`);
  return timeline;
}

export function transcribeAudio(audioBlob: Blob) {
  const formData = new FormData();
  formData.append('audio', audioBlob);
  return request<{ text: string }>('/api/jobs/transcribe', {
    method: 'POST',
    body: formData,
  });
}

export function findBusinesses(description: string, lat: number, lng: number) {
  return request<{ businesses: Business[]; query: string }>('/api/jobs/find-businesses', {
    method: 'POST',
    body: JSON.stringify({ description, lat, lng }),
  });
}

// ─── Shop ───
export interface ProductResult {
  title: string;
  price: number | null;
  priceText: string;
  source: string;
  sourceUrl: string;
}

export function searchProducts(query: string) {
  return request<{ results: ProductResult[] }>('/api/shop/search', {
    method: 'POST',
    body: JSON.stringify({ query }),
  });
}

export interface SearchHistoryEntry {
  id: string;
  query: string;
  results: ProductResult[];
  created_at: string;
}

export function getSearchHistory() {
  return request<{ history: SearchHistoryEntry[] }>('/api/shop/history');
}

// ─── Employees ───
export interface Earnings {
  today: number;
  this_week: number;
  this_month: number;
  all_time_gross: number;
  all_time_tax: number;
  all_time_net: number;
  tax_rate_percent: number;
  total_jobs: number;
  level: number;
  recent_jobs: (Job & { tax_amount: number; net_earnings: number })[];
}

export function getEmployeeProfile() {
  return request<EmployeeUser>('/api/employees/profile');
}

export function updateEmployeeProfile(data: FormData) {
  return request<{ message: string; profile_picture_url?: string; banner_url?: string }>('/api/employees/profile', {
    method: 'PATCH',
    body: data,
  });
}

export function updateRate(rate_per_minute: number) {
  return request<{ message: string }>('/api/employees/rate', {
    method: 'PATCH',
    body: JSON.stringify({ rate_per_minute }),
  });
}

export function changePassword(current_password: string, new_password: string) {
  return request<{ message: string }>('/api/employees/change-password', {
    method: 'POST',
    body: JSON.stringify({ current_password, new_password }),
  });
}

export function getEarnings() {
  return request<Earnings>('/api/employees/earnings');
}

// ─── Favorites ───
export interface SavedItem {
  id: string;
  item_type: 'fuel' | 'shop' | 'business';
  item_data: FuelPriceCard | ProductResult | Business;
  created_at: string;
}

export function getFavorites() {
  return request<{ items: SavedItem[] }>('/api/favorites');
}

export function saveFavorite(item_type: 'fuel' | 'shop' | 'business', item_data: FuelPriceCard | ProductResult | Business) {
  return request<SavedItem>('/api/favorites', {
    method: 'POST',
    body: JSON.stringify({ item_type, item_data }),
  });
}

export function removeFavorite(id: string) {
  return request<{ success: boolean }>(`/api/favorites/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// ─── Client Profile ───
export function updateProfile(data: { first_name?: string; last_name?: string; phone?: string }) {
  return request<{ user: ClientUser }>('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function deleteAccount() {
  return request<{ message: string }>('/api/auth/account', {
    method: 'DELETE',
  });
}

// ─── Unified AI Search ───
export type SearchIntent = 'service' | 'fuel' | 'shop' | 'general';

export interface UnifiedSearchResult {
  intent: SearchIntent;
  searchQuery: string;
  results: any[];
  summary?: string;
  directAnswer?: string;
}

export interface VoiceSearchResult extends UnifiedSearchResult {
  transcript: string;
}

export function unifiedSearch(query: string, lat?: number, lng?: number) {
  return publicRequest<UnifiedSearchResult>('/api/search', {
    method: 'POST',
    body: JSON.stringify({ query, lat, lng }),
  });
}

export function voiceSearch(audioBlob: Blob, lat?: number, lng?: number) {
  const formData = new FormData();
  formData.append('audio', audioBlob);
  if (lat != null) formData.append('lat', String(lat));
  if (lng != null) formData.append('lng', String(lng));
  const headers: Record<string, string> = {};
  return publicRequest<VoiceSearchResult>('/api/search/voice', {
    method: 'POST',
    body: formData,
    headers,
  });
}

export function getVoiceResponse(text: string, voiceId?: string): Promise<Response> {
  return fetch(`${API_BASE}/api/search/voice-response`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voiceId }),
  });
}

export function requestQuote(data: {
  business_place_id: string;
  description: string;
  client_name?: string;
  client_email?: string;
  client_phone?: string;
  lat?: number;
  lng?: number;
}) {
  return publicRequest<{ sent: boolean; requestId?: string; message: string }>('/api/search/request-quote', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function notifyOwner(data: {
  searchQuery: string;
  businessName: string;
  businessAddress: string;
  businessRating: number;
  clientName?: string;
}) {
  return publicRequest<{ sent: boolean; message: string }>('/api/search/notify-owner', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ─── Business Portal ───
export interface BusinessProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  abn: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  service_categories: string[];
  access_code: string;
  is_verified: boolean;
  place_id: string | null;
  created_at: string;
}

export interface QuoteRequest {
  id: string;
  business_id: string;
  description: string;
  status: 'pending' | 'quoted' | 'accepted' | 'declined' | 'expired';
  client_name: string;
  client_email: string;
  client_phone: string;
  client_lat: number | null;
  client_lng: number | null;
  created_at: string;
  expires_at: string;
  quote_id?: string;
  quote_price?: number;
  quote_hours?: number;
  quote_notes?: string;
  quote_created_at?: string;
}

export function businessRegister(data: {
  name: string;
  email: string;
  password: string;
  phone?: string;
  abn?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  service_categories?: string[];
  place_id?: string;
}) {
  return request<{ token: string; business: BusinessProfile }>('/api/business/register', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function businessLogin(email: string, password: string) {
  return request<{ token: string; business: BusinessProfile }>('/api/business/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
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

export function businessCodeLookup(code: string) {
  return publicRequest<{ business: { id: string; name: string; email: string; phone: string; address: string; service_categories: string[]; is_verified: boolean } }>('/api/business/code-lookup', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}
