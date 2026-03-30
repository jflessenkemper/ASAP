export const API_BASE = process.env.EXPO_PUBLIC_API_URL || (typeof window !== 'undefined' && /^http:\/\/localhost:\d+$/.test(window.location?.origin || '') ? 'http://localhost:3001' : '');

const FETCH_TIMEOUT_MS = 15000;

let authToken: string | null = null;

export function setToken(token: string | null) {
  authToken = token;
}

export function loadToken(): string | null {
  return authToken;
}

function buildHeaders(options: RequestInit = {}): Record<string, string> {
  const headers: Record<string, string> = {
    ...((options.headers as Record<string, string>) || {}),
  };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  return headers;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: buildHeaders(options),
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

async function publicRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...((options.headers as Record<string, string>) || {}),
  };
  delete headers.Authorization;

  return request<T>(path, { ...options, headers });
}

async function rawRequest(path: string, options: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: buildHeaders(options),
      credentials: 'include',
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(body.error || `Request failed: ${res.status}`);
    }

    return res;
  } catch (err: any) {
    if (err.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

export type SocialProvider = 'apple' | 'google' | 'facebook';
export type SearchIntent = 'service' | 'fuel' | 'shop' | 'general';

export interface ProblemType {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export interface ClientUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  address?: string;
  gender?: string | null;
  date_of_birth?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  first_job_used?: boolean;
  created_at?: string;
}

export interface EmployeeUser {
  id: string;
  username: string;
  email: string;
  rate_per_minute: number;
  is_active: boolean;
  total_minutes?: number;
  profile_picture_url?: string | null;
  banner_url?: string | null;
  bio?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  created_at?: string;
  level?: number;
  xp?: number;
  xpToNext?: number;
  taxRate?: number;
}

export interface UserProfile extends ClientUser {
  name?: string;
  avatar_url?: string;
  user_type?: 'client' | 'employee';
  skills?: string[];
  abn?: string;
  is_verified?: boolean;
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
  icon?: string;
  openNow: boolean | null;
}

export interface TimelineEntry {
  id: string;
  job_id: string;
  event_type: string;
  description: string;
  evidence_url?: string | null;
  created_by_type?: string;
  created_by_id?: string;
  created_at: string;
}

export interface Job {
  id: string;
  client_id: string;
  employee_id: string | null;
  problem_type?: string;
  description: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  status: 'pending' | 'assigned' | 'in_progress' | 'paused' | 'completed' | 'cancelled';
  price?: number;
  rate_per_minute?: number;
  total_seconds?: number;
  total_cost?: number;
  is_free?: boolean;
  callout_free?: boolean;
  started_at?: string | null;
  completed_at?: string | null;
  fuel_cost?: number | null;
  fuel_distance_km?: number | null;
  difficulty_rating?: number | null;
  estimated_duration_minutes?: number | null;
  business_name?: string | null;
  business_place_id?: string | null;
  business_address?: string | null;
  created_at: string;
  client_name?: string;
  client_phone?: string;
  client_address?: string;
  client_avatar_url?: string;
  employee_name?: string;
  employee_avatar_url?: string;
  distance_km?: number;
}

export interface QuoteRequest {
  id: string;
  client_id: string;
  client_name?: string;
  client_avatar_url?: string;
  job_description?: string;
  job_address?: string;
  created_at: string;
  status: 'pending' | 'quoted' | 'accepted' | 'cancelled';
  quote_id?: string | null;
  quote_price?: number | null;
  quote_hours?: number | null;
  quote_notes?: string | null;
  quote_created_at?: string | null;
  description?: string;
}

export interface Quote {
  id: string;
  employee_id: string;
  employee_name: string;
  price: number;
  estimated_hours?: number;
  notes?: string;
  created_at: string;
}

export interface BusinessProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  abn?: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  access_code?: string;
  service_categories: string[];
  is_verified?: boolean;
  place_id?: string | null;
  created_at?: string;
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

export interface FuelPriceCard {
  fuelType: string;
  fuelLabel: string;
  pricePerLitre: number;
  stationName: string;
  stationBrand: string;
  stationAddress: string;
  stationLat?: number | null;
  stationLng?: number | null;
  distanceKm: number;
}

export interface ProductResult {
  title: string;
  price: number | null;
  priceText: string;
  source: string;
  sourceUrl: string;
}

export interface SavedItem<T = unknown> {
  id: string;
  item_type: 'fuel' | 'shop' | 'business';
  item_data: T;
  created_at: string;
}

export interface GeocodeResult {
  formatted_address: string;
  latitude: number;
  longitude: number;
}

export interface UnifiedSearchResult {
  intent: SearchIntent;
  searchQuery: string;
  results: Array<Business | FuelPriceCard | ProductResult>;
  summary?: string;
  directAnswer?: string;
  transcript?: string;
}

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
  recent_jobs: Array<{
    id: string;
    description: string;
    total_seconds: number;
    total_cost: number;
    is_free: boolean;
    completed_at: string;
    fuel_cost?: number | null;
    difficulty_rating?: number | null;
    client_name: string;
    tax_amount?: number | null;
    net_earnings?: number | null;
  }>;
}

type AuthResponse<TUser> = { token: string; user: TUser };

export function getProblemTypes() {
  return publicRequest<{ problem_types: ProblemType[] }>('/api/public/problem-types');
}

export function searchFuelPrices(latitude: number, longitude: number, fuelType: string, radius: number) {
  return publicRequest<{ prices: FuelPrice[] }>(`/api/public/fuel-prices?latitude=${latitude}&longitude=${longitude}&fuelType=${encodeURIComponent(fuelType)}&radius=${radius}`);
}

export function getMyProfile() {
  return getMe().then((res) => res.user as ClientUser);
}

export function updateMyProfile(data: Partial<UserProfile>) {
  return updateProfile(data as Partial<ClientUser>).then((res) => res.user);
}

export function uploadAvatar(formData: FormData) {
  return request<{ avatar_url: string }>('/api/auth/avatar', {
    method: 'POST',
    body: formData,
  });
}

export function getJobs(status?: Job['status']) {
  const url = status ? `/api/jobs?status=${encodeURIComponent(status)}` : '/api/jobs';
  return request<{ jobs: Job[] }>(url);
}

export function getJob(id: string) {
  return request<Job>(`/api/jobs/${encodeURIComponent(id)}`);
}

export function createJob(
  description: string,
  business?: { name?: string; placeId?: string; address?: string }
): Promise<Job>;
export function createJob(data: { problem_type?: string; description: string; address?: string; latitude?: number; longitude?: number; price?: number }): Promise<Job>;
export function createJob(
  dataOrDescription: string | { problem_type?: string; description: string; address?: string; latitude?: number; longitude?: number; price?: number },
  business?: { name?: string; placeId?: string; address?: string }
) {
  if (typeof dataOrDescription === 'string') {
    return request<Job>('/api/jobs', {
      method: 'POST',
      body: JSON.stringify({
        description: dataOrDescription,
        business_name: business?.name,
        business_place_id: business?.placeId,
        business_address: business?.address,
      }),
    });
  }

  return request<Job>('/api/jobs', {
    method: 'POST',
    body: JSON.stringify({
      description: dataOrDescription.description,
      business_address: dataOrDescription.address,
      latitude: dataOrDescription.latitude,
      longitude: dataOrDescription.longitude,
      price: dataOrDescription.price,
      problem_type: dataOrDescription.problem_type,
    }),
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

export function uploadJobPhoto(jobId: string, fileOrFormData: File | Blob | FormData) {
  const formData = fileOrFormData instanceof FormData
    ? fileOrFormData
    : (() => {
        const fd = new FormData();
        fd.append('photo', fileOrFormData, (fileOrFormData as File).name || 'photo');
        return fd;
      })();

  return request<{ photo_url: string }>(`/api/jobs/${encodeURIComponent(jobId)}/photos`, {
    method: 'POST',
    body: formData,
  });
}

export function getAvailableJobs() {
  return request<{ jobs: Job[] }>('/api/employees/jobs/available');
}

export function getMyJobs() {
  return request<{ jobs: Job[] }>('/api/employees/jobs/mine');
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
  return request<Quote>(`/api/business/quotes/${encodeURIComponent(requestId)}/respond`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function businessCodeLookup(code: string) {
  return publicRequest<{ business: BusinessProfile }>('/api/business/code-lookup', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export function getMe() {
  return request<{ userType: 'client' | 'employee' | 'business'; user: ClientUser | EmployeeUser | BusinessProfile }>('/api/auth/me');
}

export function socialLogin(provider: SocialProvider, idToken: string, firstName?: string, lastName?: string, accessToken?: string) {
  return request<AuthResponse<ClientUser>>('/api/auth/social', {
    method: 'POST',
    body: JSON.stringify({
      provider,
      id_token: idToken,
      access_token: accessToken,
      first_name: firstName,
      last_name: lastName,
    }),
  });
}

export function emailSignup(firstName: string, lastName: string, email: string, address?: string, latitude?: number, longitude?: number) {
  return request<AuthResponse<ClientUser>>('/api/auth/email-signup', {
    method: 'POST',
    body: JSON.stringify({
      first_name: firstName,
      last_name: lastName,
      email,
      address,
      latitude,
      longitude,
    }),
  });
}

export function loginEmployee(username: string, password: string) {
  return request<{ message: string; employee_id: string }>('/api/auth/employee/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function verifyEmployee2FA(employee_id: string, code: string) {
  return request<AuthResponse<EmployeeUser>>('/api/auth/employee/verify-2fa', {
    method: 'POST',
    body: JSON.stringify({ employee_id, code }),
  });
}

export function testLogin(username: string, password: string) {
  return request<AuthResponse<ClientUser>>('/api/auth/test-login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function logout() {
  return request<{ message: string }>('/api/auth/logout', { method: 'POST' });
}

type UpdateLocationPayload = {
  latitude: number;
  longitude: number;
  consentGiven?: boolean;
  privacyPolicyVersion?: string;
  consentTimestamp?: string;
};

export function updateLocation(latitude: number, longitude: number): Promise<{ message: string }>;
export function updateLocation(data: UpdateLocationPayload): Promise<{ message: string }>;
export function updateLocation(
  latitudeOrData: number | UpdateLocationPayload,
  longitude?: number
) {
  const payload: UpdateLocationPayload = typeof latitudeOrData === 'number'
    ? { latitude: latitudeOrData, longitude: longitude ?? 0 }
    : latitudeOrData;

  return request<{ message: string }>('/api/location', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateProfile(data: Partial<ClientUser>) {
  return request<{ user: ClientUser }>('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function deleteAccount() {
  return request<{ message: string }>('/api/auth/account', { method: 'DELETE' });
}

export function transcribeAudio(blob: Blob) {
  const formData = new FormData();
  formData.append('audio', blob, 'recording.webm');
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

export function findPublicBusinesses(description: string, lat: number, lng: number) {
  return publicRequest<{ businesses: Business[]; query: string }>('/api/public/businesses', {
    method: 'POST',
    body: JSON.stringify({ description, lat, lng }),
  });
}

export function getClientJobs() {
  return request<{ jobs: Job[] }>('/api/jobs/client').then((res) => res.jobs);
}

export function getEmployeeJobs() {
  return request<{ jobs: Job[] }>('/api/jobs/employee').then((res) => res.jobs);
}

export function getTimeline(jobId: string) {
  return request<{ timeline: TimelineEntry[] }>(`/api/jobs/${encodeURIComponent(jobId)}/timeline`).then((res) => res.timeline);
}

export function geocodeLocation(query: string) {
  return request<{ results: GeocodeResult[] }>(`/api/location/geocode?q=${encodeURIComponent(query)}`);
}

export function geocodePublic(query: string) {
  return publicRequest<{ results: GeocodeResult[] }>(`/api/public/geocode?q=${encodeURIComponent(query)}`);
}

export function getFuelPrices(lat: number, lng: number, radius = 15) {
  return request<{ prices: FuelPriceCard[]; summary?: string }>(`/api/fuel/best-prices?lat=${lat}&lng=${lng}&radius=${radius}`);
}

export function getPublicFuelPrices(lat: number, lng: number, radius = 15) {
  return publicRequest<{ prices: FuelPriceCard[]; summary?: string }>(`/api/public/fuel?lat=${lat}&lng=${lng}&radius=${radius}`);
}

export function searchProducts(query: string) {
  return request<{ results: ProductResult[] }>('/api/shop/search', {
    method: 'POST',
    body: JSON.stringify({ query }),
  });
}

export function searchPublicProducts(query: string) {
  return publicRequest<{ results: ProductResult[] }>('/api/public/shop', {
    method: 'POST',
    body: JSON.stringify({ query }),
  });
}

export function getFavorites() {
  return request<{ items: SavedItem[] }>('/api/favorites');
}

export function saveFavorite(itemType: SavedItem['item_type'], itemData: unknown) {
  return request<SavedItem>('/api/favorites', {
    method: 'POST',
    body: JSON.stringify({ item_type: itemType, item_data: itemData }),
  });
}

export function removeFavorite(id: string) {
  return request<{ success: boolean }>(`/api/favorites/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function businessLogin(email: string, password: string) {
  return request<{ token: string; business: BusinessProfile }>('/api/business/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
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

export function unifiedSearch(query: string, lat?: number, lng?: number) {
  return request<UnifiedSearchResult>('/api/search', {
    method: 'POST',
    body: JSON.stringify({ query, lat, lng }),
  });
}

export function voiceSearch(blob: Blob, lat?: number, lng?: number) {
  const formData = new FormData();
  formData.append('audio', blob, 'voice-search.webm');
  if (lat != null) formData.append('lat', String(lat));
  if (lng != null) formData.append('lng', String(lng));

  return request<UnifiedSearchResult>('/api/search/voice', {
    method: 'POST',
    body: formData,
  });
}

export function getVoiceResponse(text: string, voiceId?: string) {
  return rawRequest('/api/search/voice-response', {
    method: 'POST',
    body: JSON.stringify({ text, voiceId }),
  });
}

export function notifyOwner(data: {
  searchQuery: string;
  businessName: string;
  businessAddress?: string;
  businessRating?: number;
  clientName?: string;
}) {
  return request<{ success: boolean; message?: string }>('/api/search/notify-owner', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function startTimer(jobId: string) {
  return request<{ message: string }>(`/api/jobs/${encodeURIComponent(jobId)}/timer/start`, { method: 'POST' });
}

export function pauseTimer(jobId: string, elapsedSeconds: number) {
  return request<{ message: string }>(`/api/jobs/${encodeURIComponent(jobId)}/timer/pause`, {
    method: 'POST',
    body: JSON.stringify({ elapsed_seconds: elapsedSeconds }),
  });
}

export function stopTimer(jobId: string, elapsedSeconds: number) {
  return request<{ message: string; total_seconds: number; total_cost: number; xp_earned: number }>(`/api/jobs/${encodeURIComponent(jobId)}/timer/stop`, {
    method: 'POST',
    body: JSON.stringify({ elapsed_seconds: elapsedSeconds }),
  });
}

export function addTimelineEntry(jobId: string, description: string, eventType?: string) {
  return request<TimelineEntry>(`/api/jobs/${encodeURIComponent(jobId)}/timeline`, {
    method: 'POST',
    body: JSON.stringify({ description, event_type: eventType }),
  });
}

export function updateEmployeeProfile(formData: FormData) {
  return request<{ message: string; profile_picture_url?: string; banner_url?: string; bio?: string }>('/api/employees/profile', {
    method: 'PATCH',
    body: formData,
  });
}

export function updateRate(ratePerMinute: number) {
  return request<{ message: string; rate_per_minute: number }>('/api/employees/rate', {
    method: 'PATCH',
    body: JSON.stringify({ rate_per_minute: ratePerMinute }),
  });
}

export function changePassword(currentPassword: string, newPassword: string) {
  return request<{ message: string }>('/api/employees/change-password', {
    method: 'POST',
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });
}

export function getEarnings() {
  return request<Earnings>('/api/employees/earnings');
}
