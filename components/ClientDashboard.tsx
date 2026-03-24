import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Animated, Pressable, ScrollView, TextInput, useWindowDimensions, Platform, Alert } from 'react-native';
import { COLORS, FONTS, SPACING } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import * as api from '../services/api';
import usePageVisible from '../hooks/usePageVisible';
import SignInModal from './SignInModal';
import FloatingSearchBar from './FloatingSearchBar';
import SuggestionChips from './SuggestionChips';
import ProfileIcon from './ProfileIcon';

// In-app browser for external links
let WebBrowser: { openBrowserAsync: (url: string) => Promise<any> } | null = null;
try { WebBrowser = require('expo-web-browser'); } catch {}
function openLink(url: string) {
  if (WebBrowser && /^https?:\/\//.test(url)) {
    WebBrowser.openBrowserAsync(url);
  }
}

const BOTTOM_BAR_HEIGHT = 64;

// ── Reusable spinner ──
function Spinner({ size = 32, color = '#388E3C' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{
        width: size, height: size,
        border: `3px solid rgba(255,255,255,0.12)`,
        borderTopColor: color,
        borderRadius: '50%',
        animation: 'dash-spin 0.8s linear infinite',
      } as any} />
      <style>{`@keyframes dash-spin { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) { [style*="dash-spin"] { animation: none !important; } }`}</style>
    </View>
  );
}

const STATUS_COLORS: Record<string, string> = {
  pending: '#FF9800',
  assigned: '#2196F3',
  in_progress: '#012169',
  paused: '#FF9800',
  completed: '#66BB6A',
  cancelled: '#EF5350',
};

function StatusBadge({ status }: { status: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: STATUS_COLORS[status] || '#666' }]}>
      <Text style={styles.badgeText}>{status.replace(/_/g, ' ').toUpperCase()}</Text>
    </View>
  );
}

function TimelineView({ timeline }: { timeline: api.TimelineEntry[] }) {
  return (
    <View style={styles.timeline}>
      {timeline.map((entry, i) => (
        <View key={entry.id} style={styles.timelineEntry}>
          <View style={styles.timelineDot} />
          {i < timeline.length - 1 && <View style={styles.timelineLine} />}
          <View style={styles.timelineContent}>
            <Text style={styles.timelineDesc}>{entry.description}</Text>
            <Text style={styles.timelineTime}>
              {new Date(entry.created_at).toLocaleString()}
            </Text>
            {entry.evidence_url && /^https:\/\//.test(entry.evidence_url) && (
              <Pressable
                onPress={() => openLink(entry.evidence_url!)}
                accessibilityRole="link"
                accessibilityLabel="View photo evidence"
                style={{ minHeight: 44, justifyContent: 'center' }}
              >
                <Text style={styles.timelinePhoto}>📷 View Photo</Text>
              </Pressable>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

type TabName = 'Jobs' | 'Fuel' | 'Shop' | 'Track' | 'Profile';

function TabIcon({ name, active }: { name: TabName; active: boolean }) {
  const color = active ? '#fff' : 'rgba(255,255,255,0.62)';
  const glow = active ? 'drop-shadow(0 0 6px rgba(56,142,60,0.6))' : 'none';
  const svgStyle = { width: 22, height: 22, filter: glow } as any;
  switch (name) {
    case 'Jobs':
      return (
        <svg viewBox="0 0 24 24" style={svgStyle} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      );
    case 'Fuel':
      return (
        <svg viewBox="0 0 24 24" style={svgStyle} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 22V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v17" />
          <path d="M15 11h2a2 2 0 0 1 2 2v4a1 1 0 0 0 2 0V9l-3-3" />
          <path d="M3 22h12" />
          <rect x="6" y="9" width="6" height="4" rx="1" />
        </svg>
      );
    case 'Shop':
      return (
        <svg viewBox="0 0 24 24" style={svgStyle} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="9" cy="21" r="1" />
          <circle cx="20" cy="21" r="1" />
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
        </svg>
      );
    case 'Track':
      return (
        <svg viewBox="0 0 24 24" style={svgStyle} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'Profile':
      return (
        <svg viewBox="0 0 24 24" style={svgStyle} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
  }
}

// ── Save Bookmark Button ──
function SaveBookmarkButton({ itemType, itemData, onSignInRequest }: { itemType: 'fuel' | 'shop' | 'business'; itemData: any; onSignInRequest?: () => void }) {
  const { user } = useAuth();
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleToggle = async () => {
    if (!user) {
      onSignInRequest?.();
      return;
    }
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      if (saved && savedId) {
        await api.removeFavorite(savedId);
        setSaved(false);
        setSavedId(null);
      } else {
        const result = await api.saveFavorite(itemType, itemData);
        setSaved(true);
        setSavedId(result.id);
      }
    } catch (e: any) {
      setError(saved ? 'Couldn\u2019t remove. Try again.' : 'Couldn\u2019t save. Try again.');
      setTimeout(() => setError(''), 2000);
    }
    setSaving(false);
  };

  return (
    <View style={{ alignItems: 'center' }}>
      <Pressable
        onPress={handleToggle}
        style={{ padding: 12, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: saving ? 0.5 : 1 }}
        accessibilityRole="button"
        accessibilityLabel={saved ? 'Remove from favourites' : 'Save to favourites'}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill={saved ? '#66BB6A' : 'none'} stroke={saved ? '#66BB6A' : 'rgba(255,255,255,0.5)'} strokeWidth="2">
          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
        </svg>
      </Pressable>
      {error ? <Text style={{ fontSize: 12, color: '#EF5350', fontFamily: FONTS.regular }}>{error}</Text> : null}
    </View>
  );
}

// ── Jobs Tab — Voice → Transcribe → Business Cards ──
type JobStep = 'idle' | 'recording' | 'transcribing' | 'confirm' | 'searching' | 'results';

function JobsTab({ onSelectBusiness, onMarkersChange, mapLocation, onSignInRequest }: { onSelectBusiness?: (b: api.Business) => void; onMarkersChange?: (markers: MapMarker[]) => void; mapLocation?: { lat: number; lng: number } | null; onSignInRequest?: () => void }) {
  const { user, updateUserLocation } = useAuth();
  const clientUser = user as api.ClientUser | null;
  const [step, setStep] = useState<JobStep>('idle');
  const [transcript, setTranscript] = useState('');
  const [businesses, setBusinesses] = useState<api.Business[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const [locationQuery, setLocationQuery] = useState('');
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState('');

  // Booking state for biz cards
  const [bookingBiz, setBookingBiz] = useState<string | null>(null);
  const [bookedBiz, setBookedBiz] = useState<Record<string, string>>({}); // placeId → biz name

  // Also keep existing jobs view
  const [jobs, setJobs] = useState<api.Job[]>([]);
  const [expandedJob, setExpandedJob] = useState<string | null>(null);
  const [jobTimelines, setJobTimelines] = useState<Record<string, api.TimelineEntry[]>>({});
  const [showJobs, setShowJobs] = useState(false);
  const [jobsError, setJobsError] = useState('');
  const pageVisible = usePageVisible();

  useEffect(() => {
    fetchJobs();
  }, []);

  // Polling: pause when page is hidden
  useEffect(() => {
    if (!pageVisible) return;
    const interval = setInterval(fetchJobs, 300000);
    return () => clearInterval(interval);
  }, [pageVisible]);

  const fetchJobs = async () => {
    if (!clientUser) return; // Anonymous — no jobs to fetch
    try {
      const data = await api.getClientJobs();
      setJobs(data || []);
      setJobsError('');
    } catch (e: any) {
      setJobsError(e.message || 'Couldn\u2019t load your jobs. Pull down to retry.');
    }
  };

  const toggleTimeline = async (jobId: string) => {
    if (expandedJob === jobId) { setExpandedJob(null); return; }
    setExpandedJob(jobId);
    if (!jobTimelines[jobId]) {
      try {
        const tl = await api.getTimeline(jobId);
        setJobTimelines(prev => ({ ...prev, [jobId]: tl }));
      } catch {}
    }
  };

  const startRecording = useCallback(async () => {
    try {
      setError('');
      if (typeof MediaRecorder === 'undefined') { setError('Voice recording is not supported on this device'); return; }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : 'audio/wav';
      const rec = new MediaRecorder(stream, { mimeType });
      chunks.current = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.current.push(e.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks.current, { type: mimeType });
        setStep('transcribing');
        try {
          const result = await api.transcribeAudio(blob);
          setTranscript(result.text);
          setStep('confirm');
        } catch (e: any) {
          setError(e.message || 'Transcription failed');
          setStep('idle');
        }
      };
      rec.start();
      mediaRecorder.current = rec;
      setStep('recording');
    } catch (e: any) {
      setError('Microphone access denied');
    }
  }, []);

  const stopRecording = useCallback(() => {
    mediaRecorder.current?.stop();
    mediaRecorder.current = null;
  }, []);

  const findBusinesses = useCallback(async (query?: string) => {
    const q = (query ?? transcript).trim();
    if (!q) return;
    const lat = clientUser?.latitude != null ? Number(clientUser.latitude) : mapLocation?.lat ?? null;
    const lng = clientUser?.longitude != null ? Number(clientUser.longitude) : mapLocation?.lng ?? null;
    if (lat == null || lng == null || isNaN(lat) || isNaN(lng)) { setError('Location not available'); return; }
    setStep('searching');
    setError('');
    try {
      const result = clientUser
        ? await api.findBusinesses(q, lat, lng)
        : await api.findPublicBusinesses(q, lat, lng);
      setBusinesses(result.businesses);
      setSearchQuery(result.query);
      onMarkersChange?.(result.businesses.map((b: api.Business) => ({ lat: b.lat, lng: b.lng, label: `${b.name} (${b.distanceKm} km)`, color: '#6B9EFF' })));
      setStep('results');
    } catch (e: any) {
      setError(e.message || 'Search failed');
      setStep('confirm');
    }
  }, [transcript, clientUser, mapLocation]);

  const reset = useCallback(() => {
    setStep('idle');
    setTranscript('');
    setBusinesses([]);
    setSearchQuery('');
    setError('');
    setBookedBiz({});
    onMarkersChange?.([]);
  }, [onMarkersChange]);

  const handleBookBiz = useCallback(async (biz: api.Business) => {
    if (!clientUser) {
      onSignInRequest?.();
      return;
    }
    if (bookingBiz) return;
    setBookingBiz(biz.placeId);
    try {
      const desc = `"${transcript || searchQuery}" — ${biz.name}, ${biz.address}`;
      await api.createJob(desc, { name: biz.name, placeId: biz.placeId, address: biz.address });
      setBookedBiz(prev => ({ ...prev, [biz.placeId]: biz.name }));
    } catch (e: any) {
      setError(e.message || 'Couldn\u2019t create job');
    }
    setBookingBiz(null);
  }, [bookingBiz, transcript, searchQuery]);

  const lat = clientUser?.latitude != null ? Number(clientUser.latitude) : mapLocation?.lat ?? null;
  const lng = clientUser?.longitude != null ? Number(clientUser.longitude) : mapLocation?.lng ?? null;
  const hasLocation = lat != null && lng != null && !isNaN(lat) && !isNaN(lng);

  const handleGeocode = async () => {
    if (!locationQuery.trim() || geocoding) return;
    setGeocoding(true);
    setGeocodeError('');
    try {
      const data = clientUser
        ? await api.geocodeLocation(locationQuery.trim())
        : await api.geocodePublic(locationQuery.trim());
      if (data.results.length === 0) {
        setGeocodeError('No locations found. Try a suburb name or postcode.');
        setGeocoding(false);
        return;
      }
      const { latitude, longitude } = data.results[0];
      if (clientUser) {
        await updateUserLocation(latitude, longitude);
      }
    } catch (e: any) {
      setGeocodeError(e.message || 'Location search failed');
    }
    setGeocoding(false);
  };

  const activeJobs = jobs.filter(j => !['completed', 'cancelled'].includes(j.status));
  const pastJobs = jobs.filter(j => ['completed', 'cancelled'].includes(j.status));

  return (
    <>
    <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, step === 'idle' && { paddingBottom: BOTTOM_BAR_HEIGHT + 24 }]}>
      {/* Voice Recording Flow */}
      {step === 'idle' && (
        <View style={styles.voiceSection}>
          <Text style={styles.voiceTitle}>What do you need done?</Text>
          {!hasLocation && (
            <>
              <Text style={[styles.voiceHint, { marginBottom: 8 }]}>Set your location first, then search</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%', paddingHorizontal: 8, marginBottom: 16 }}>
                <TextInput
                  style={[styles.transcriptInput, { flex: 1, minHeight: 44, paddingVertical: 10 }]}
                  placeholder="📍 Suburb or postcode"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  value={locationQuery}
                  onChangeText={setLocationQuery}
                  onSubmitEditing={handleGeocode}
                  returnKeyType="search"
                  accessibilityLabel="Enter suburb or postcode"
                />
                <Pressable
                  onPress={handleGeocode}
                  style={[styles.submitBtn, (!locationQuery.trim() || geocoding) && { opacity: 0.4 }, { paddingHorizontal: 16, paddingVertical: 10, minHeight: 44 }]}
                  disabled={!locationQuery.trim() || geocoding}
                  accessibilityRole="button"
                  accessibilityLabel="Set location"
                >
                  <Text style={styles.submitText}>{geocoding ? '…' : 'Set'}</Text>
                </Pressable>
              </View>
              {geocodeError ? <Text style={[styles.voiceError, { marginBottom: 12 }]}>{geocodeError}</Text> : null}
            </>
          )}
          <Text style={styles.voiceHint}>Type your request or tap the mic</Text>
          {error ? <Text style={styles.voiceError}>{error}</Text> : null}
        </View>
      )}

      {step === 'recording' && (
        <View style={styles.voiceSection}>
          <Text style={styles.voiceTitle}>Listening…</Text>
          <View style={styles.recordingPulse}>
            <Text style={styles.recordingDot}>🔴</Text>
          </View>
          <Pressable onPress={stopRecording} style={styles.stopBtn} accessibilityRole="button" accessibilityLabel="Stop recording">
            <Text style={styles.stopText}>⏹ Stop</Text>
          </Pressable>
        </View>
      )}

      {step === 'transcribing' && (
        <View style={styles.voiceSection}>
          <Text style={styles.voiceTitle}>Transcribing…</Text>
          <Text style={styles.fuelLoading}>Processing your recording</Text>
        </View>
      )}

      {step === 'confirm' && (
        <View style={styles.voiceSection}>
          <Text style={styles.voiceTitle}>Your request</Text>
          <View style={styles.transcriptBox}>
            <TextInput
              style={styles.transcriptInput}
              value={transcript}
              onChangeText={setTranscript}
              multiline
              placeholderTextColor="rgba(255,255,255,0.4)"
              accessibilityLabel="Transcribed text"
            />
          </View>
          {error ? <Text style={styles.voiceError}>{error}</Text> : null}
          <View style={styles.confirmActions}>
            <Pressable onPress={reset} style={styles.cancelBtn} accessibilityRole="button" accessibilityLabel="Start over">
              <Text style={styles.cancelText}>Start Over</Text>
            </Pressable>
            <Pressable onPress={() => findBusinesses()} style={[styles.submitBtn, !transcript.trim() && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel="Find businesses">
              <Text style={styles.submitText}>Find Businesses</Text>
            </Pressable>
          </View>
        </View>
      )}

      {step === 'searching' && (
        <View style={styles.voiceSection}>
          <Text style={styles.voiceTitle}>Finding businesses…</Text>
          <Text style={styles.fuelLoading}>Searching nearby professionals</Text>
        </View>
      )}

      {step === 'results' && (
        <>
          <View style={styles.resultsHeader}>
            <Text style={styles.voiceTitle}>Recommended businesses</Text>
            {searchQuery ? <Text style={styles.fuelSubtitle}>Searched: "{searchQuery}"</Text> : null}
          </View>
          {businesses.length === 0 ? (
            <Text style={styles.emptyText}>No businesses found nearby</Text>
          ) : (
            businesses.map((biz, i) => {
              const isBooked = !!bookedBiz[biz.placeId];
              const isBooking = bookingBiz === biz.placeId;
              return (
              <View
                key={biz.placeId || i}
                style={styles.bizCard}
              >
                {isBooked ? (
                  <View style={{ backgroundColor: 'rgba(76,175,80,0.08)', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: 'rgba(76,175,80,0.2)' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <Text style={{ fontSize: 20 }}>✅</Text>
                      <Text style={{ fontFamily: FONTS.bold, fontSize: 16, color: '#66BB6A' }}>Booked</Text>
                    </View>
                    <Text style={{ fontFamily: FONTS.bold, fontSize: 15, color: '#fff', marginBottom: 4 }}>{biz.name}</Text>
                    <Text style={{ fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.65)', marginBottom: 4 }}>{biz.address}</Text>
                    <Text style={{ fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.5)', marginBottom: 12 }}>Expected response: within 1 hour</Text>
                    <Pressable
                      onPress={() => setBookedBiz(prev => { const next = { ...prev }; delete next[biz.placeId]; return next; })}
                      style={{ alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, backgroundColor: 'rgba(239,83,80,0.12)', borderWidth: 1, borderColor: 'rgba(239,83,80,0.3)' }}
                      accessibilityRole="button"
                      accessibilityLabel="Cancel booking"
                    >
                      <Text style={{ fontFamily: FONTS.bold, fontSize: 13, color: '#EF5350' }}>Cancel</Text>
                    </Pressable>
                  </View>
                ) : (
                  <>
                <View style={styles.bizCardHeader}>
                  <Text style={styles.bizName} numberOfLines={1}>{biz.name}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={styles.bizRating}>⭐ {biz.rating.toFixed(1)} <Text style={styles.bizRatingCount}>({biz.totalRatings})</Text></Text>
                    <SaveBookmarkButton itemType="business" itemData={biz} onSignInRequest={onSignInRequest} />
                  </View>
                </View>
                <Text style={styles.bizAddress} numberOfLines={1}>{biz.address}</Text>
                <View style={styles.bizCardFooter}>
                  <Text style={styles.bizDist}>{biz.distanceKm} km away</Text>
                  {biz.openNow !== null && (
                    <Text style={[styles.bizOpen, { color: biz.openNow ? '#66BB6A' : '#EF5350' }]}>
                      {biz.openNow ? 'Open now' : 'Closed'}
                    </Text>
                  )}
                </View>
                <Pressable
                  onPress={() => handleBookBiz(biz)}
                  style={[styles.bookBtn, isBooking && { opacity: 0.5 }]}
                  disabled={isBooking}
                  accessibilityRole="button"
                  accessibilityLabel={`Book ${biz.name}`}
                >
                  <Text style={styles.bookBtnText}>{isBooking ? 'Booking…' : 'Book'}</Text>
                </Pressable>
                  </>
                )}
              </View>
              );
            })
          )}
          <Pressable onPress={reset} style={styles.newSearchBtn} accessibilityRole="button">
            <Text style={styles.newSearchText}>New Search</Text>
          </Pressable>
        </>
      )}

      {/* Existing Jobs Section */}
      {jobs.length > 0 && (
        <Pressable onPress={() => setShowJobs(!showJobs)} style={styles.jobsToggle} accessibilityRole="button">
          <Text style={styles.jobsToggleText}>{showJobs ? '▲ Hide' : '▼ Show'} Your Jobs ({jobs.length})</Text>
        </Pressable>
      )}
      {jobsError ? <Text style={styles.fuelError}>{jobsError}</Text> : null}

      {showJobs && activeJobs.map(job => (
        <Pressable key={job.id} onPress={() => toggleTimeline(job.id)} style={styles.card} accessibilityRole="button" accessibilityLabel={job.description || 'Job'}>
          <View style={styles.cardHeader}>
            <StatusBadge status={job.status} />
            {job.is_free && <Text style={styles.freeLabel}>FREE</Text>}
          </View>
          <Text style={styles.cardDesc} numberOfLines={2}>{job.description}</Text>
          {job.employee_name && <Text style={styles.cardTech}>Technician: {job.employee_name}</Text>}
          {job.status === 'in_progress' && <Text style={styles.cardActive}>⏱ Job in progress</Text>}
          {expandedJob === job.id && jobTimelines[job.id] && <TimelineView timeline={jobTimelines[job.id]} />}
          <Text style={styles.cardExpand}>{expandedJob === job.id ? '▲ Hide Timeline' : '▼ View Timeline'}</Text>
        </Pressable>
      ))}

      {showJobs && pastJobs.length > 0 && (
        <>
          <Text style={styles.sectionTitle} accessibilityRole="header">Past Jobs</Text>
          {pastJobs.map(job => (
            <Pressable key={job.id} onPress={() => toggleTimeline(job.id)} style={styles.card} accessibilityRole="button">
              <View style={styles.cardHeader}>
                <StatusBadge status={job.status} />
              </View>
              <Text style={styles.cardDesc} numberOfLines={2}>{job.description}</Text>
              <View style={styles.cardRow}>
                <Text style={styles.cardDate}>{new Date(job.completed_at || job.created_at).toLocaleDateString()}</Text>
                <Text style={styles.cardCost}>{job.is_free ? 'Free' : `$${Number(job.total_cost).toFixed(2)}`}</Text>
              </View>
              {expandedJob === job.id && jobTimelines[job.id] && <TimelineView timeline={jobTimelines[job.id]} />}
            </Pressable>
          ))}
        </>
      )}
    </ScrollView>
    {step === 'idle' && (
      <View style={styles.bottomBar}>
        <View style={styles.bottomBarInner}>
          <TextInput
            style={styles.bottomBarInput}
            placeholder="e.g. plumber, lawn mowing…"
            placeholderTextColor="rgba(255,255,255,0.4)"
            value={transcript}
            onChangeText={setTranscript}
            onSubmitEditing={() => findBusinesses()}
            returnKeyType="search"
            accessibilityLabel="Search for a service"
          />
          <Pressable
            onPress={startRecording}
            style={styles.bottomBarMic}
            accessibilityRole="button"
            accessibilityLabel="Start voice recording"
          >
            <Text style={{ fontSize: 20 }}>🎙️</Text>
          </Pressable>
          <Pressable
            onPress={() => findBusinesses()}
            style={[styles.bottomBarSend, !transcript.trim() && { opacity: 0.4 }]}
            disabled={!transcript.trim()}
            accessibilityRole="button"
            accessibilityLabel="Search"
          >
            <Text style={styles.bottomBarSendText}>Search</Text>
          </Pressable>
        </View>
      </View>
    )}
    </>
  );
}

// ── Fuel Tab ──
function FuelTab({ onSelectStation, onMarkersChange, mapLocation, onSignInRequest }: { onSelectStation?: (card: api.FuelPriceCard) => void; onMarkersChange?: (markers: MapMarker[]) => void; mapLocation?: { lat: number; lng: number } | null; onSignInRequest?: () => void }) {
  const { user, updateUserLocation } = useAuth();
  const [prices, setPrices] = useState<api.FuelPriceCard[]>([]);
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [locationQuery, setLocationQuery] = useState('');
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState('');
  const [radius, setRadius] = useState(15);
  const clientUser = user as api.ClientUser | null;
  const lat = clientUser?.latitude != null ? Number(clientUser.latitude) : mapLocation?.lat ?? null;
  const lng = clientUser?.longitude != null ? Number(clientUser.longitude) : mapLocation?.lng ?? null;
  const hasLocation = lat != null && lng != null && !isNaN(lat) && !isNaN(lng);
  const pageVisible = usePageVisible();

  useEffect(() => {
    if (!hasLocation) { setLoading(true); return; }
    let cancelled = false;
    const fetchPrices = async () => {
      try {
        setError('');
        setLoading(true);
        const data = clientUser
          ? await api.getFuelPrices(lat!, lng!, radius)
          : await api.getPublicFuelPrices(lat!, lng!, radius);
        if (!cancelled) {
          setPrices(data.prices);
          setSummary(data.summary || '');
          onMarkersChange?.(data.prices
            .filter((p: api.FuelPriceCard) => p.stationLat && p.stationLng)
            .map((p: api.FuelPriceCard) => ({ lat: p.stationLat!, lng: p.stationLng!, label: `${p.fuelLabel} $${p.pricePerLitre.toFixed(3)} — ${p.stationName}`, color: '#66BB6A' }))
          );
        }
      } catch (e: any) {
        if (!cancelled) setError(e.message || 'Couldn\u2019t load fuel prices. Check your connection and try again.');
      }
      if (!cancelled) setLoading(false);
    };
    fetchPrices();
    if (!pageVisible) return;
    const interval = setInterval(fetchPrices, 300000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [hasLocation, lat, lng, retryCount, pageVisible, clientUser, radius]);

  const handleGeocode = async () => {
    if (!locationQuery.trim() || geocoding) return;
    setGeocoding(true);
    setGeocodeError('');
    try {
      const data = clientUser
        ? await api.geocodeLocation(locationQuery.trim())
        : await api.geocodePublic(locationQuery.trim());
      if (data.results.length === 0) {
        setGeocodeError('No locations found. Try a suburb name or postcode.');
        setGeocoding(false);
        return;
      }
      const { latitude, longitude } = data.results[0];
      if (clientUser) {
        await updateUserLocation(latitude, longitude);
      }
    } catch (e: any) {
      setGeocodeError(e.message || 'Location search failed');
    }
    setGeocoding(false);
  };

  if (!hasLocation) {
    return (
      <View style={styles.placeholderContainer}>
        <Text style={styles.placeholderEmoji} aria-hidden={true}>📍</Text>
        <Text style={styles.voiceTitle}>Enter your location</Text>
        <Text style={[styles.voiceHint, { marginBottom: 16 }]}>Type a suburb or postcode to see nearby fuel prices</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%', paddingHorizontal: 16 }}>
          <TextInput
            style={[styles.transcriptInput, { flex: 1, minHeight: 44, paddingVertical: 10 }]}
            placeholder="e.g. Parramatta or 2150"
            placeholderTextColor="rgba(255,255,255,0.4)"
            value={locationQuery}
            onChangeText={setLocationQuery}
            onSubmitEditing={handleGeocode}
            returnKeyType="search"
            accessibilityLabel="Enter suburb or postcode"
          />
          <Pressable
            onPress={handleGeocode}
            style={[styles.submitBtn, (!locationQuery.trim() || geocoding) && { opacity: 0.4 }, { paddingHorizontal: 16, paddingVertical: 10, minHeight: 44 }]}
            disabled={!locationQuery.trim() || geocoding}
            accessibilityRole="button"
            accessibilityLabel="Search location"
          >
            <Text style={styles.submitText}>{geocoding ? '…' : 'Search'}</Text>
          </Pressable>
        </View>
        {geocodeError ? <Text style={[styles.voiceError, { marginTop: 12 }]}>{geocodeError}</Text> : null}
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.placeholderContainer}>
        <Spinner />
        <Text style={[styles.fuelLoading, { marginTop: 12 }]}>Finding fuel prices near you…</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.placeholderContainer}>
        <Text style={styles.placeholderEmoji} aria-hidden={true}>⛽</Text>
        <Text style={styles.fuelError}>{error}</Text>
        <Pressable onPress={() => setRetryCount(c => c + 1)} style={styles.retryBtn} accessibilityRole="button">
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  if (prices.length === 0) {
    return (
      <View style={styles.placeholderContainer}>
        <Text style={styles.placeholderEmoji} aria-hidden={true}>⛽</Text>
        <Text style={styles.emptyText}>No fuel prices found nearby. Try a different location.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
      {summary ? (
        <View style={styles.summaryCard}>
          <Text style={{ fontFamily: FONTS.bold, fontSize: 14, color: '#66BB6A', marginBottom: 4 }}>💡 Gemini summary</Text>
          <Text style={{ fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.85)', lineHeight: 20 }}>{summary}</Text>
        </View>
      ) : null}

      {/* Radius selector */}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 14, paddingHorizontal: 4 }}>
        {[5, 15, 30, 50].map(r => (
          <Pressable
            key={r}
            onPress={() => setRadius(r)}
            style={{
              paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16,
              backgroundColor: radius === r ? '#388E3C' : 'rgba(255,255,255,0.08)',
              borderWidth: 1, borderColor: radius === r ? '#388E3C' : 'rgba(255,255,255,0.12)',
            }}
            accessibilityRole="button"
            accessibilityLabel={`${r} kilometre radius`}
            accessibilityState={{ selected: radius === r }}
          >
            <Text style={{ fontFamily: radius === r ? FONTS.bold : FONTS.regular, fontSize: 13, color: radius === r ? '#fff' : 'rgba(255,255,255,0.6)' }}>{r} km</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.fuelSubtitle}>Best prices within {radius} km</Text>
      {prices.map((card) => (
        <Pressable
          key={card.fuelType}
          style={styles.fuelCard}
          onPress={() => {
            if (onSelectStation) { onSelectStation(card); return; }
            if (card.stationLat && card.stationLng) {
              openLink(`https://www.google.com/maps/dir/?api=1&destination=${card.stationLat},${card.stationLng}&destination_place_id=&travelmode=driving`);
            }
          }}
          accessibilityRole="button"
          accessibilityLabel={`${card.fuelLabel} at ${card.stationName}, ${card.pricePerLitre.toFixed(3)} dollars per litre, tap for directions`}
        >
          <View style={styles.fuelCardHeader}>
            <Text style={styles.fuelType}>{card.fuelLabel}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.fuelPrice}>${card.pricePerLitre.toFixed(3)}/L</Text>
              <SaveBookmarkButton itemType="fuel" itemData={card} onSignInRequest={onSignInRequest} />
            </View>
          </View>
          <Text style={styles.fuelStation}>{card.stationBrand} — {card.stationName}</Text>
          <View style={styles.fuelCardFooter}>
            <Text style={styles.fuelAddress} numberOfLines={1}>{card.stationAddress}</Text>
            <Text style={styles.fuelDist}>{card.distanceKm} km</Text>
          </View>
          <Text style={{ fontFamily: FONTS.regular, fontSize: 12, color: 'rgba(255,255,255,0.58)', marginTop: 6, textAlign: 'right' }}>Tap for directions →</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

// ── Shop Tab — Gemini Product Search ──
function ShopTab({ onSignInRequest }: { onSignInRequest?: () => void }) {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<api.ProductResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);

  const handleSearch = async () => {
    if (!query.trim() || query.trim().length < 2 || loading) return;
    setLoading(true);
    setError('');
    setSearched(true);
    try {
      const data = user
        ? await api.searchProducts(query.trim())
        : await api.searchPublicProducts(query.trim());
      setResults(data.results);
    } catch (e: any) {
      setError(e.message || 'Search failed');
    }
    setLoading(false);
  };

  return (
    <>
    <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, { paddingBottom: BOTTOM_BAR_HEIGHT + 24 }]}>
      {error ? <Text style={styles.fuelError}>{error}</Text> : null}

      {loading && (
        <View style={styles.voiceSection}>
          <Spinner />
          <Text style={[styles.fuelLoading, { marginTop: 12 }]}>Searching for the best prices…</Text>
        </View>
      )}

      {!loading && !searched && (
        <View style={styles.voiceSection}>
          <Text style={styles.voiceTitle}>Find the cheapest products</Text>
          <Text style={styles.voiceHint}>Search for any product below</Text>
        </View>
      )}

      {!loading && searched && results.length === 0 && (
        <View style={styles.placeholderContainer}>
          <Text style={styles.emptyText}>No results found. Try a different search term.</Text>
        </View>
      )}

      {results.map((product, i) => (
        <Pressable
          key={product.sourceUrl || `${product.title}-${i}`}
          style={[styles.shopCard, i === 0 && results.length > 1 && { borderColor: 'rgba(56,142,60,0.5)', borderWidth: 2 }]}
          onPress={() => product.sourceUrl && /^https:\/\//.test(product.sourceUrl) ? openLink(product.sourceUrl) : null}
          accessibilityRole="button"
          accessibilityLabel={`${product.title} from ${product.source}${i === 0 && results.length > 1 ? ', best deal' : ''}`}
        >
          {i === 0 && results.length > 1 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
              <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: '#66BB6A' }}>💡 Best deal</Text>
            </View>
          )}
          <Text style={styles.shopTitle} numberOfLines={2}>{product.title}</Text>
          <View style={styles.shopCardRow}>
            <Text style={styles.shopPrice}>{product.priceText}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.shopSource}>{product.source}</Text>
              <SaveBookmarkButton itemType="shop" itemData={product} onSignInRequest={onSignInRequest} />
            </View>
          </View>
          {product.sourceUrl ? <Text style={styles.shopLink}>View →</Text> : null}
        </Pressable>
      ))}
    </ScrollView>
    <View style={styles.bottomBar}>
      <View style={styles.bottomBarInner}>
        <TextInput
          style={styles.bottomBarInput}
          placeholder="Search for a product…"
          placeholderTextColor="rgba(255,255,255,0.4)"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={handleSearch}
          returnKeyType="search"
          accessibilityLabel="Product search"
        />
        <Pressable
          onPress={handleSearch}
          style={[styles.bottomBarSend, (!query.trim() || loading) && { opacity: 0.4 }]}
          disabled={!query.trim() || loading}
          accessibilityRole="button"
          accessibilityLabel="Search"
        >
          <Text style={styles.bottomBarSendText}>{loading ? '⏳' : 'Search'}</Text>
        </Pressable>
      </View>
    </View>
    </>
  );
}

// ── Track Tab — Saved/Favorite Items ──
function TrackTab() {
  const { user } = useAuth();
  const [items, setItems] = useState<api.SavedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    let cancelled = false;
    (async () => {
      try {
        const data = await api.getFavorites();
        if (!cancelled) setItems(data.items);
      } catch (e: any) {
        if (!cancelled) setError(e.message || 'Couldn\u2019t load your saved items. Please try again.');
      }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user]);

  const handleRemove = async (id: string) => {
    if (Platform.OS === 'web') {
      if (!window.confirm('Remove this saved item?')) return;
    } else {
      const confirmed = await new Promise<boolean>(resolve => {
        Alert.alert('Remove item', 'Remove this saved item?', [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Remove', style: 'destructive', onPress: () => resolve(true) },
        ]);
      });
      if (!confirmed) return;
    }
    try {
      await api.removeFavorite(id);
      setItems(prev => prev.filter(i => i.id !== id));
    } catch {}
  };

  if (!user) {
    return (
      <View style={styles.placeholderContainer}>
        <Text style={styles.placeholderEmoji}>🔒</Text>
        <Text style={styles.voiceTitle}>Sign in to save items</Text>
        <Text style={styles.voiceHint}>Save fuel stations, products, and businesses to track them here.</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.placeholderContainer}>
        <Spinner />
        <Text style={[styles.fuelLoading, { marginTop: 12 }]}>Loading your saved items…</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.placeholderContainer}>
        <Text style={styles.fuelError}>{error}</Text>
      </View>
    );
  }

  if (items.length === 0) {
    return (
      <View style={styles.placeholderContainer}>
        <Text style={styles.placeholderEmoji} aria-hidden={true}>🔖</Text>
        <Text style={styles.placeholderTitle}>No saved items yet</Text>
        <Text style={styles.placeholderText}>Bookmark fuel stations, products, or businesses to see them here</Text>
      </View>
    );
  }

  const fuelItems = items.filter(i => i.item_type === 'fuel');
  const shopItems = items.filter(i => i.item_type === 'shop');
  const bizItems = items.filter(i => i.item_type === 'business');

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
      {fuelItems.length > 0 && (
        <>
          <Text style={styles.sectionTitle} accessibilityRole="header">⛽ Fuel</Text>
          {fuelItems.map(item => {
            const card = item.item_data as api.FuelPriceCard;
            return (
              <View key={item.id} style={styles.fuelCard}>
                <Pressable onPress={() => handleRemove(item.id)} style={styles.removeBtn} accessibilityRole="button" accessibilityLabel="Remove from favourites">
                  <Text style={styles.removeIcon}>✕</Text>
                </Pressable>
                <View style={styles.fuelCardHeader}>
                  <Text style={styles.fuelType}>{card.fuelLabel}</Text>
                  <Text style={styles.fuelPrice}>${card.pricePerLitre.toFixed(3)}/L</Text>
                </View>
                <Text style={styles.fuelStation}>{card.stationBrand} — {card.stationName}</Text>
                <View style={styles.fuelCardFooter}>
                  <Text style={styles.fuelAddress} numberOfLines={1}>{card.stationAddress}</Text>
                  <Text style={styles.savedDate}>Saved {new Date(item.created_at).toLocaleDateString()}</Text>
                </View>
              </View>
            );
          })}
        </>
      )}
      {shopItems.length > 0 && (
        <>
          <Text style={styles.sectionTitle} accessibilityRole="header">📦 Products</Text>
          {shopItems.map(item => {
            const product = item.item_data as api.ProductResult;
            return (
              <View key={item.id} style={styles.shopCard}>
                <Pressable onPress={() => handleRemove(item.id)} style={styles.removeBtn} accessibilityRole="button" accessibilityLabel="Remove from favourites">
                  <Text style={styles.removeIcon}>✕</Text>
                </Pressable>
                <Text style={styles.shopTitle} numberOfLines={2}>{product.title}</Text>
                <View style={styles.shopCardRow}>
                  <Text style={styles.shopPrice}>{product.priceText}</Text>
                  <Text style={styles.shopSource}>{product.source}</Text>
                </View>
                <Text style={styles.savedDate}>Saved {new Date(item.created_at).toLocaleDateString()}</Text>
              </View>
            );
          })}
        </>
      )}
      {bizItems.length > 0 && (
        <>
          <Text style={styles.sectionTitle} accessibilityRole="header">🔧 Businesses</Text>
          {bizItems.map(item => {
            const biz = item.item_data as api.Business;
            return (
              <View key={item.id} style={styles.bizCard}>
                <Pressable onPress={() => handleRemove(item.id)} style={styles.removeBtn} accessibilityRole="button" accessibilityLabel="Remove from favourites">
                  <Text style={styles.removeIcon}>✕</Text>
                </Pressable>
                <View style={styles.bizCardHeader}>
                  <Text style={styles.bizName} numberOfLines={1}>{biz.name}</Text>
                  <Text style={styles.bizRating}>⭐ {biz.rating.toFixed(1)} <Text style={styles.bizRatingCount}>({biz.totalRatings})</Text></Text>
                </View>
                <Text style={styles.bizAddress} numberOfLines={1}>{biz.address}</Text>
                <Text style={styles.savedDate}>Saved {new Date(item.created_at).toLocaleDateString()}</Text>
              </View>
            );
          })}
        </>
      )}
    </ScrollView>
  );
}

// ── Profile Tab ──
function ProfileTab() {
  const auth = useAuth();
  const clientUser = auth.user as api.ClientUser | null;

  // Voice preference (persisted in localStorage)
  const VOICE_OPTIONS = [
    { id: 'lsgXALPNLFUcQfT1dmP1', label: 'Amelia', emoji: '👩' },
    { id: 'YKHFmcSEfv9WM6XZMGUN', label: 'Adam', emoji: '👨' },
  ] as const;

  const [selectedVoice, setSelectedVoice] = useState(() => {
    try { return typeof localStorage !== 'undefined' ? localStorage.getItem('asap_voice_id') || VOICE_OPTIONS[0].id : VOICE_OPTIONS[0].id; } catch { return VOICE_OPTIONS[0].id; }
  });

  if (!clientUser) {
    return (
      <View style={styles.placeholderContainer}>
        <Text style={styles.placeholderEmoji}>🔒</Text>
        <Text style={styles.voiceTitle}>Sign in to view your profile</Text>
        <Text style={styles.voiceHint}>Create an account to manage your profile, address, and preferences.</Text>
      </View>
    );
  }

  const initial = clientUser.first_name?.charAt(0)?.toUpperCase() || '?';

  const [firstName, setFirstName] = useState(clientUser.first_name || '');
  const [lastName, setLastName] = useState(clientUser.last_name || '');
  const [phone, setPhone] = useState(clientUser.phone || '');
  const [locationQuery, setLocationQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeMsg, setGeocodeMsg] = useState('');
  const [deleting, setDeleting] = useState(false);

  const dirty = firstName !== (clientUser.first_name || '') ||
    lastName !== (clientUser.last_name || '') ||
    phone !== (clientUser.phone || '');

  const handleSave = async () => {
    if (!dirty || saving) return;
    setSaving(true);
    setSaveMsg('');
    try {
      const result = await api.updateProfile({ first_name: firstName.trim(), last_name: lastName.trim(), phone: phone.trim() });
      // Update auth context with new user data
      if (result.user && auth.setUser) {
        auth.setUser(result.user);
      }
      setSaveMsg('Saved');
      setTimeout(() => setSaveMsg(''), 2000);
    } catch (e: any) {
      setSaveMsg(e.message || 'Couldn\u2019t save. Try again.');
    }
    setSaving(false);
  };

  const handleGeocode = async () => {
    if (!locationQuery.trim() || geocoding) return;
    setGeocoding(true);
    setGeocodeMsg('');
    try {
      const data = await api.geocodeLocation(locationQuery.trim());
      if (data.results.length === 0) {
        setGeocodeMsg('No locations found');
        setGeocoding(false);
        return;
      }
      const { latitude, longitude, formatted_address } = data.results[0];
      await auth.updateUserLocation(latitude, longitude);
      setGeocodeMsg(`Updated to ${formatted_address}`);
      setLocationQuery('');
      setTimeout(() => setGeocodeMsg(''), 3000);
    } catch (e: any) {
      setGeocodeMsg(e.message || 'Location search failed');
    }
    setGeocoding(false);
  };

  const handleDelete = async () => {
    if (Platform.OS === 'web') {
      if (!window.confirm('Are you sure you want to delete your account? This cannot be undone.')) return;
    } else {
      const confirmed = await new Promise<boolean>(resolve => {
        Alert.alert('Delete account', 'Are you sure? This cannot be undone.', [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Delete', style: 'destructive', onPress: () => resolve(true) },
        ]);
      });
      if (!confirmed) return;
    }
    setDeleting(true);
    try {
      await api.deleteAccount();
      auth.logout();
    } catch (e: any) {
      setDeleting(false);
      setSaveMsg(e.message || 'Couldn\u2019t delete account');
    }
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, { alignItems: 'center' }]}>
      <View style={styles.profileAvatar}>
        <Text style={styles.profileInitial}>{initial}</Text>
      </View>
      <Text style={styles.profileEmail}>{clientUser?.email}</Text>
      {clientUser?.created_at && (
        <Text style={styles.profileSince}>
          Member since {new Date(clientUser.created_at).toLocaleDateString()}
        </Text>
      )}

      {/* Editable fields */}
      <View style={{ width: '100%', maxWidth: 400, gap: 12, marginBottom: 24 }}>
        <View>
          <Text style={styles.profileFieldLabel}>First name</Text>
          <TextInput
            style={styles.profileInput}
            value={firstName}
            onChangeText={setFirstName}
            placeholder="First name"
            placeholderTextColor="rgba(255,255,255,0.4)"
            accessibilityLabel="First name"
          />
        </View>
        <View>
          <Text style={styles.profileFieldLabel}>Last name</Text>
          <TextInput
            style={styles.profileInput}
            value={lastName}
            onChangeText={setLastName}
            placeholder="Last name"
            placeholderTextColor="rgba(255,255,255,0.4)"
            accessibilityLabel="Last name"
          />
        </View>
        <View>
          <Text style={styles.profileFieldLabel}>Phone</Text>
          <TextInput
            style={styles.profileInput}
            value={phone}
            onChangeText={setPhone}
            placeholder="e.g. 0412 345 678"
            placeholderTextColor="rgba(255,255,255,0.4)"
            keyboardType="phone-pad"
            accessibilityLabel="Phone number"
          />
        </View>
        {dirty && (
          <Pressable
            onPress={handleSave}
            style={[styles.saveBtn, (!dirty || saving) && { opacity: 0.4 }]}
            disabled={!dirty || saving}
            accessibilityRole="button"
            accessibilityLabel="Save profile changes"
          >
            <Text style={styles.saveBtnText}>{saving ? 'Saving…' : 'Save changes'}</Text>
          </Pressable>
        )}
        {!dirty && (
          <View style={[styles.saveBtn, { opacity: 0.3 }]}>
            <Text style={styles.saveBtnText}>Save changes</Text>
          </View>
        )}
        {saveMsg ? <Text style={{ fontFamily: FONTS.regular, fontSize: 13, color: saveMsg === 'Saved' ? '#66BB6A' : '#EF5350', textAlign: 'center' }}>{saveMsg}</Text> : null}
      </View>

      {/* Location */}
      <View style={{ width: '100%', maxWidth: 400, marginBottom: 24 }}>
        <Text style={styles.profileFieldLabel}>Location</Text>
        <Text style={{ fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.6)', marginBottom: 8 }}>
          {clientUser?.latitude != null ? `Set (${Number(clientUser.latitude).toFixed(2)}, ${Number(clientUser.longitude).toFixed(2)})` : 'Not set'}
        </Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TextInput
            style={[styles.profileInput, { flex: 1 }]}
            value={locationQuery}
            onChangeText={setLocationQuery}
            onSubmitEditing={handleGeocode}
            placeholder="Suburb or postcode"
            placeholderTextColor="rgba(255,255,255,0.4)"
            returnKeyType="search"
            accessibilityLabel="Change location"
          />
          <Pressable
            onPress={handleGeocode}
            style={[styles.submitBtn, (!locationQuery.trim() || geocoding) && { opacity: 0.4 }]}
            disabled={!locationQuery.trim() || geocoding}
            accessibilityRole="button"
          >
            <Text style={styles.submitText}>{geocoding ? '…' : 'Update'}</Text>
          </Pressable>
        </View>
        {geocodeMsg ? <Text style={{ fontFamily: FONTS.regular, fontSize: 13, color: geocodeMsg.startsWith('Updated') ? '#66BB6A' : '#EF5350', marginTop: 6 }}>{geocodeMsg}</Text> : null}
      </View>

      {/* Agent voice */}
      <View style={{ width: '100%', maxWidth: 400, marginBottom: 24 }}>
        <Text style={styles.profileFieldLabel}>Agent voice</Text>
        <Text style={{ fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.5)', marginBottom: 10 }}>
          Choose the voice for spoken answers
        </Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {VOICE_OPTIONS.map(v => {
            const active = selectedVoice === v.id;
            return (
              <Pressable
                key={v.id}
                onPress={() => {
                  setSelectedVoice(v.id);
                  try { localStorage.setItem('asap_voice_id', v.id); } catch {}
                }}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  backgroundColor: active ? 'rgba(107,158,255,0.15)' : 'rgba(255,255,255,0.04)',
                  borderWidth: 1.5,
                  borderColor: active ? COLORS.accent : 'rgba(255,255,255,0.08)',
                  alignItems: 'center',
                  gap: 6,
                }}
                accessibilityRole="button"
                accessibilityLabel={`Select ${v.label} voice`}
                accessibilityState={{ selected: active }}
              >
                <Text style={{ fontSize: 24 }}>{v.emoji}</Text>
                <Text style={{ fontFamily: active ? FONTS.bold : FONTS.regular, fontSize: 12, color: active ? '#fff' : 'rgba(255,255,255,0.6)', textAlign: 'center' }}>
                  {v.label.replace('Australian Rural ', '')}
                </Text>
                {active && <Text style={{ fontSize: 11, color: COLORS.accent }}>Active</Text>}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Help */}
      <Pressable
        onPress={() => openLink('mailto:support@asap.au')}
        style={{ paddingVertical: 14, minHeight: 44, alignItems: 'center', width: '100%', maxWidth: 400 }}
        accessibilityRole="link"
        accessibilityLabel="Contact support"
      >
        <Text style={{ fontFamily: FONTS.regular, fontSize: 15, color: COLORS.accent }}>Need help? Contact support</Text>
      </Pressable>

      {/* Actions */}
      <View style={{ width: '100%', maxWidth: 400, gap: 12, marginTop: 24, marginBottom: 40 }}>
        <Pressable
          onPress={() => auth.logout()}
          style={styles.logoutBtn}
          accessibilityRole="button"
          accessibilityLabel="Log out"
        >
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
        <Pressable
          onPress={handleDelete}
          style={[styles.deleteBtn, deleting && { opacity: 0.5 }]}
          disabled={deleting}
          accessibilityRole="button"
          accessibilityLabel="Delete account"
        >
          <Text style={styles.deleteBtnText}>{deleting ? 'Deleting…' : 'Delete account'}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

import { MapMarker } from './Screen2Map';

// ── Search Results Panel — renders based on AI intent ──
function SearchResultsPanel({ results, onSignInRequest }: {
  results: api.UnifiedSearchResult | null;
  onSignInRequest?: () => void;
}) {
  const { user } = useAuth();
  const clientUser = user as api.ClientUser | null;
  const [bookingBiz, setBookingBiz] = useState<string | null>(null);
  const [contactedBiz, setContactedBiz] = useState<Record<string, boolean>>({});
  const [error, setError] = useState('');
  const [playingTTS, setPlayingTTS] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const playVoice = useCallback(async (text: string) => {
    if (playingTTS || !text) return;
    setPlayingTTS(true);
    try {
      const voiceId = (() => { try { return typeof localStorage !== 'undefined' ? localStorage.getItem('asap_voice_id') || undefined : undefined; } catch { return undefined; } })();
      const res = await api.getVoiceResponse(text, voiceId);
      if (!res.ok) { setPlayingTTS(false); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => { setPlayingTTS(false); URL.revokeObjectURL(url); };
      audio.onerror = () => { setPlayingTTS(false); URL.revokeObjectURL(url); };
      audio.play();
    } catch {
      setPlayingTTS(false);
    }
  }, [playingTTS]);

  const stopVoice = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingTTS(false);
  }, []);

  if (!results) return null;

  const handleContactASAP = async (biz: any) => {
    if (bookingBiz) return;
    setBookingBiz(biz.placeId);
    try {
      await api.notifyOwner({
        searchQuery: results.searchQuery || '',
        businessName: biz.name,
        businessAddress: biz.address || '',
        businessRating: biz.rating || 0,
        clientName: clientUser?.first_name || '',
      });
      setContactedBiz(prev => ({ ...prev, [biz.placeId]: true }));
      // Open phone call to Jordan
      if (typeof window !== 'undefined') {
        window.open('tel:0436012231', '_self');
      }
    } catch (e: any) {
      setError(e.message || 'Couldn\u2019t send notification');
    }
    setBookingBiz(null);
  };

  // General — direct answer
  if (results.intent === 'general' && results.directAnswer) {
    return (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.summaryCard}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <Text style={{ fontFamily: FONTS.bold, fontSize: 14, color: '#66BB6A' }}>💡 Answer</Text>
            <Pressable
              onPress={() => playingTTS ? stopVoice() : playVoice(results.directAnswer!)}
              style={{ padding: 6, minWidth: 36, minHeight: 36, alignItems: 'center', justifyContent: 'center' }}
              accessibilityRole="button"
              accessibilityLabel={playingTTS ? 'Stop reading' : 'Read answer aloud'}
            >
              <Text style={{ fontSize: 18 }}>{playingTTS ? '⏹' : '🔊'}</Text>
            </Pressable>
          </View>
          <Text style={{ fontFamily: FONTS.regular, fontSize: 15, color: 'rgba(255,255,255,0.9)', lineHeight: 22 }}>{results.directAnswer}</Text>
        </View>
      </ScrollView>
    );
  }

  // Service — business cards
  if (results.intent === 'service') {
    const businesses = results.results || [];
    return (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {results.summary ? (
          <View style={styles.summaryCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <Text style={{ fontFamily: FONTS.bold, fontSize: 14, color: '#66BB6A' }}>💡 Summary</Text>
              <Pressable
                onPress={() => playingTTS ? stopVoice() : playVoice(results.summary!)}
                style={{ padding: 6, minWidth: 36, minHeight: 36, alignItems: 'center', justifyContent: 'center' }}
                accessibilityRole="button"
                accessibilityLabel={playingTTS ? 'Stop reading' : 'Read summary aloud'}
              >
                <Text style={{ fontSize: 18 }}>{playingTTS ? '⏹' : '🔊'}</Text>
              </Pressable>
            </View>
            <Text style={{ fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.85)', lineHeight: 20 }}>{results.summary}</Text>
          </View>
        ) : null}
        {error ? <Text style={styles.voiceError}>{error}</Text> : null}
        {businesses.length === 0 ? (
          <Text style={styles.emptyText}>No businesses found nearby</Text>
        ) : (
          businesses.map((biz: any, i: number) => {
            const isContacted = !!contactedBiz[biz.placeId];
            const isContacting = bookingBiz === biz.placeId;
            return (
              <View key={biz.placeId || i} style={styles.bizCard}>
                {isContacted ? (
                  <View style={{ backgroundColor: 'rgba(76,175,80,0.08)', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: 'rgba(76,175,80,0.2)' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <Text style={{ fontSize: 20 }}>✅</Text>
                      <Text style={{ fontFamily: FONTS.bold, fontSize: 16, color: '#66BB6A' }}>Jordan notified!</Text>
                    </View>
                    <Text style={{ fontFamily: FONTS.bold, fontSize: 15, color: '#fff', marginBottom: 4 }}>{biz.name}</Text>
                    <Text style={{ fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.65)' }}>{biz.address}</Text>
                    <Pressable
                      onPress={() => { if (typeof window !== 'undefined') window.open('tel:0436012231', '_self'); }}
                      style={[styles.bookBtn, { backgroundColor: 'rgba(76,175,80,0.15)', marginTop: 10 }]}
                      accessibilityRole="button"
                      accessibilityLabel="Call Jordan"
                    >
                      <Text style={[styles.bookBtnText, { color: '#66BB6A' }]}>📞 Call Again</Text>
                    </Pressable>
                  </View>
                ) : (
                  <>
                    <View style={styles.bizCardHeader}>
                      <Text style={styles.bizName} numberOfLines={1}>{biz.name}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={styles.bizRating}>⭐ {biz.rating?.toFixed(1)} <Text style={styles.bizRatingCount}>({biz.totalRatings})</Text></Text>
                        <SaveBookmarkButton itemType="business" itemData={biz} onSignInRequest={onSignInRequest} />
                      </View>
                    </View>
                    <Text style={styles.bizAddress} numberOfLines={1}>{biz.address}</Text>
                    <View style={styles.bizCardFooter}>
                      <Text style={styles.bizDist}>{biz.distanceKm} km away</Text>
                      {biz.openNow !== null && (
                        <Text style={[styles.bizOpen, { color: biz.openNow ? '#66BB6A' : '#EF5350' }]}>
                          {biz.openNow ? 'Open now' : 'Closed'}
                        </Text>
                      )}
                    </View>
                    <Pressable
                      onPress={() => handleContactASAP(biz)}
                      style={[styles.bookBtn, isContacting && { opacity: 0.5 }]}
                      disabled={isContacting}
                      accessibilityRole="button"
                      accessibilityLabel={`Contact ASAP about ${biz.name}`}
                    >
                      <Text style={styles.bookBtnText}>{isContacting ? 'Contacting…' : '📞 Contact ASAP'}</Text>
                    </Pressable>
                  </>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    );
  }

  // Fuel — price cards
  if (results.intent === 'fuel') {
    const prices = results.results || [];
    return (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {results.summary ? (
          <View style={styles.summaryCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <Text style={{ fontFamily: FONTS.bold, fontSize: 14, color: '#66BB6A' }}>💡 Summary</Text>
              <Pressable
                onPress={() => playingTTS ? stopVoice() : playVoice(results.summary!)}
                style={{ padding: 6, minWidth: 36, minHeight: 36, alignItems: 'center', justifyContent: 'center' }}
                accessibilityRole="button"
                accessibilityLabel={playingTTS ? 'Stop reading' : 'Read summary aloud'}
              >
                <Text style={{ fontSize: 18 }}>{playingTTS ? '⏹' : '🔊'}</Text>
              </Pressable>
            </View>
            <Text style={{ fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.85)', lineHeight: 20 }}>{results.summary}</Text>
          </View>
        ) : null}
        {prices.length === 0 ? (
          <Text style={styles.emptyText}>No fuel prices found nearby</Text>
        ) : (
          prices.map((card: any, i: number) => (
            <Pressable
              key={card.fuelType || i}
              style={styles.fuelCard}
              onPress={() => {
                if (card.stationLat && card.stationLng) {
                  openLink(`https://www.google.com/maps/dir/?api=1&destination=${card.stationLat},${card.stationLng}&travelmode=driving`);
                }
              }}
              accessibilityRole="button"
              accessibilityLabel={`${card.fuelLabel} at ${card.stationName}`}
            >
              <View style={styles.fuelCardHeader}>
                <Text style={styles.fuelType}>{card.fuelLabel}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.fuelPrice}>${card.pricePerLitre?.toFixed(3)}/L</Text>
                  <SaveBookmarkButton itemType="fuel" itemData={card} onSignInRequest={onSignInRequest} />
                </View>
              </View>
              <Text style={styles.fuelStation}>{card.stationBrand} — {card.stationName}</Text>
              <View style={styles.fuelCardFooter}>
                <Text style={styles.fuelAddress} numberOfLines={1}>{card.stationAddress}</Text>
                <Text style={styles.fuelDist}>{card.distanceKm} km</Text>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    );
  }

  // Shop — product cards
  if (results.intent === 'shop') {
    const products = results.results || [];
    return (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {products.length === 0 ? (
          <Text style={styles.emptyText}>No products found</Text>
        ) : (
          products.map((product: any, i: number) => (
            <Pressable
              key={product.sourceUrl || `${product.title}-${i}`}
              style={[styles.shopCard, i === 0 && products.length > 1 && { borderColor: 'rgba(56,142,60,0.5)', borderWidth: 2 }]}
              onPress={() => product.sourceUrl && /^https:\/\//.test(product.sourceUrl) ? openLink(product.sourceUrl) : null}
              accessibilityRole="button"
            >
              {i === 0 && products.length > 1 && (
                <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: '#66BB6A', marginBottom: 8 }}>💡 Best deal</Text>
              )}
              <Text style={styles.shopTitle} numberOfLines={2}>{product.title}</Text>
              <View style={styles.shopCardRow}>
                <Text style={styles.shopPrice}>{product.priceText}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.shopSource}>{product.source}</Text>
                  <SaveBookmarkButton itemType="shop" itemData={product} onSignInRequest={onSignInRequest} />
                </View>
              </View>
              {product.sourceUrl ? <Text style={styles.shopLink}>View →</Text> : null}
            </Pressable>
          ))
        )}
      </ScrollView>
    );
  }

  return null;
}

type PanelType = 'search' | 'fuel' | 'saved' | 'profile' | null;

export default function ClientDashboard({ onMarkersChange, mapLocation }: { onMarkersChange?: (markers: MapMarker[]) => void; mapLocation?: { lat: number; lng: number } | null }) {
  const auth = useAuth();
  const clientUser = auth.user as api.ClientUser | null;
  const [signInVisible, setSignInVisible] = useState(false);
  const [signInMessage, setSignInMessage] = useState('');
  const fadeIn = useRef(new Animated.Value(0)).current;

  // Search state
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<api.UnifiedSearchResult | null>(null);

  // Panel
  const [activePanel, setActivePanel] = useState<PanelType>(null);
  const sheetAnim = useRef(new Animated.Value(0)).current;
  const animatingRef = useRef(false);

  // Voice
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunks = useRef<Blob[]>([]);

  // Swipe-down
  const swipeStartY = useRef<number | null>(null);
  const swipeDeltaY = useRef(new Animated.Value(0)).current;

  // Welcome
  const [showWelcome, setShowWelcome] = useState(() => {
    try { return typeof localStorage !== 'undefined' && !localStorage.getItem('asap_welcome_seen'); } catch { return false; }
  });
  const welcomeFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeIn, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, []);

  useEffect(() => {
    if (showWelcome) {
      welcomeFade.setValue(0);
      Animated.timing(welcomeFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    }
  }, [showWelcome]);

  const dismissWelcome = () => {
    Animated.timing(welcomeFade, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setShowWelcome(false);
      try { localStorage.setItem('asap_welcome_seen', '1'); } catch {}
    });
  };

  // ── Search ──
  const handleSearch = useCallback(async (query: string) => {
    if (searchLoading) return;
    setSearchLoading(true);
    try {
      const lat = clientUser?.latitude != null ? Number(clientUser.latitude) : mapLocation?.lat ?? undefined;
      const lng = clientUser?.longitude != null ? Number(clientUser.longitude) : mapLocation?.lng ?? undefined;
      const result = await api.unifiedSearch(query, lat, lng);
      setSearchResults(result);

      if (result.intent === 'service' && result.results?.length) {
        onMarkersChange?.(result.results.map((b: any) => ({ lat: b.lat, lng: b.lng, label: `${b.name} (${b.distanceKm} km)`, color: '#6B9EFF' })));
      } else if (result.intent === 'fuel' && result.results?.length) {
        onMarkersChange?.(result.results.filter((p: any) => p.stationLat).map((p: any) => ({
          lat: p.stationLat, lng: p.stationLng,
          label: `${p.fuelLabel} $${p.pricePerLitre?.toFixed(3)} — ${p.stationName}`, color: '#66BB6A',
        })));
      }

      openPanel('search');
    } catch {}
    setSearchLoading(false);
  }, [searchLoading, clientUser, mapLocation]);

  // ── Voice Recording ──
  const handleVoiceStart = useCallback(async () => {
    try {
      if (typeof MediaRecorder === 'undefined') return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : 'audio/wav';
      const rec = new MediaRecorder(stream, { mimeType });
      audioChunks.current = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) audioChunks.current.push(e.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(audioChunks.current, { type: mimeType });
        setSearchLoading(true);
        try {
          const lat = clientUser?.latitude != null ? Number(clientUser.latitude) : mapLocation?.lat ?? undefined;
          const lng = clientUser?.longitude != null ? Number(clientUser.longitude) : mapLocation?.lng ?? undefined;
          const result = await api.voiceSearch(blob, lat, lng);
          setSearchResults(result);
          if (result.intent === 'service' && result.results?.length) {
            onMarkersChange?.(result.results.map((b: any) => ({ lat: b.lat, lng: b.lng, label: b.name, color: '#6B9EFF' })));
          }
          openPanel('search');
        } catch {}
        setSearchLoading(false);
      };
      rec.start();
      mediaRecorderRef.current = rec;
      setIsRecording(true);
    } catch {}
  }, [clientUser, mapLocation]);

  const handleVoiceStop = useCallback(() => {
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
    setIsRecording(false);
  }, []);

  // ── Panel management ──
  const openPanel = useCallback((panel: NonNullable<PanelType>) => {
    if (animatingRef.current) return;
    animatingRef.current = true;
    setActivePanel(panel);
    sheetAnim.setValue(0);
    Animated.timing(sheetAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start(() => {
      animatingRef.current = false;
    });
  }, [sheetAnim]);

  const closePanel = useCallback(() => {
    if (animatingRef.current || !activePanel) return;
    animatingRef.current = true;
    onMarkersChange?.([]);
    Animated.timing(sheetAnim, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => {
      setActivePanel(null);
      setSearchResults(null);
      animatingRef.current = false;
    });
  }, [activePanel, sheetAnim, onMarkersChange]);

  // Escape key closes panels
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showWelcome) { dismissWelcome(); return; }
      if (activePanel) { closePanel(); }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [showWelcome, activePanel, closePanel]);

  const showSignInForSave = useCallback(() => {
    setSignInMessage('Sign in to save items');
    setSignInVisible(true);
  }, []);

  const handleProfilePress = useCallback(() => {
    if (!auth.user) {
      setSignInMessage('Sign in to view your profile');
      setSignInVisible(true);
    } else if (activePanel === 'profile') {
      closePanel();
    } else {
      openPanel('profile');
    }
  }, [auth.user, activePanel, closePanel, openPanel]);

  // Swipe-down handlers
  const handleSwipeStart = (e: any) => {
    swipeStartY.current = e.nativeEvent?.pageY ?? e.pageY ?? 0;
  };
  const handleSwipeMove = (e: any) => {
    if (swipeStartY.current == null) return;
    const delta = Math.max(0, (e.nativeEvent?.pageY ?? e.pageY ?? 0) - swipeStartY.current);
    swipeDeltaY.setValue(delta);
  };
  const handleSwipeEnd = (e: any) => {
    if (swipeStartY.current == null) return;
    const delta = (e.nativeEvent?.pageY ?? e.pageY ?? 0) - swipeStartY.current;
    swipeStartY.current = null;
    if (delta > 100) closePanel();
    Animated.timing(swipeDeltaY, { toValue: 0, duration: 150, useNativeDriver: true }).start();
  };

  const panelTitle = activePanel === 'search'
    ? (searchResults?.intent === 'fuel' ? 'Fuel Prices' : searchResults?.intent === 'shop' ? 'Shop' : searchResults?.intent === 'general' ? 'Answer' : 'Results')
    : activePanel === 'fuel' ? 'Fuel' : activePanel === 'saved' ? 'Saved' : activePanel === 'profile' ? 'Profile' : '';

  return (
    <Animated.View style={[styles.container, { opacity: fadeIn }]}>
      {/* Profile icon — top-right */}
      <ProfileIcon
        isLoggedIn={!!auth.user}
        userName={clientUser?.first_name}
        onPress={handleProfilePress}
      />

      {/* Results / content sheet */}
      {activePanel && (
        <Animated.View
          style={[styles.sheet, {
            bottom: 96,
            opacity: sheetAnim,
            transform: [
              { translateY: Animated.add(sheetAnim.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }), swipeDeltaY) },
            ],
          }]}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={handleSwipeStart}
          onResponderMove={handleSwipeMove}
          onResponderRelease={handleSwipeEnd}
        >
          <View style={styles.sheetHeader}>
            <Text style={styles.title} accessibilityRole="header">{panelTitle}</Text>
            <Pressable onPress={closePanel} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel="Close panel">
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>
          <View style={styles.tabContent}>
            {activePanel === 'search' && <SearchResultsPanel results={searchResults} onSignInRequest={showSignInForSave} />}
            {activePanel === 'fuel' && <FuelTab onMarkersChange={onMarkersChange} mapLocation={mapLocation} onSignInRequest={showSignInForSave} />}
            {activePanel === 'saved' && <TrackTab />}
            {activePanel === 'profile' && <ProfileTab />}
          </View>
        </Animated.View>
      )}

      {/* Suggestion chips — hidden when panel is open */}
      <SuggestionChips onSelect={handleSearch} visible={!activePanel} />

      {/* Floating search bar */}
      <FloatingSearchBar
        onSearch={handleSearch}
        onVoiceStart={handleVoiceStart}
        onVoiceStop={handleVoiceStop}
        isRecording={isRecording}
        isLoading={searchLoading}
      />

      {/* ════ WELCOME OVERLAY ════ */}
      {showWelcome && (
        <Animated.View style={[styles.welcomeOverlay, { opacity: welcomeFade }]} pointerEvents="box-none">
          <Pressable style={styles.welcomeBackdrop} onPress={dismissWelcome} accessibilityLabel="Close welcome overlay" />
          <View style={styles.welcomeCard}>
            <Text style={styles.welcomeTitle}>Welcome to ASAP</Text>
            <View style={styles.welcomeFeatures}>
              <View style={styles.welcomeFeature}>
                <Text style={styles.welcomeEmoji}>🔍</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.welcomeFeatureTitle}>Search anything</Text>
                  <Text style={styles.welcomeFeatureDesc}>Find tradies, fuel, products — all from one search</Text>
                </View>
              </View>
              <View style={styles.welcomeFeature}>
                <Text style={styles.welcomeEmoji}>🎙️</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.welcomeFeatureTitle}>Voice search</Text>
                  <Text style={styles.welcomeFeatureDesc}>Tap the mic and speak your request</Text>
                </View>
              </View>
              <View style={styles.welcomeFeature}>
                <Text style={styles.welcomeEmoji}>🗺️</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.welcomeFeatureTitle}>Map-first</Text>
                  <Text style={styles.welcomeFeatureDesc}>Results pinned on the map near you</Text>
                </View>
              </View>
            </View>
            <Pressable style={styles.welcomeBtn} onPress={dismissWelcome} accessibilityRole="button">
              <Text style={styles.welcomeBtnText}>Get started</Text>
            </Pressable>
          </View>
        </Animated.View>
      )}

      {/* Sign-in modal */}
      <SignInModal
        visible={signInVisible}
        onClose={() => setSignInVisible(false)}
        message={signInMessage}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent', justifyContent: 'flex-end' },
  welcomeOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  welcomeBackdrop: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  welcomeCard: {
    backgroundColor: 'rgba(30,30,30,0.95)',
    borderRadius: 20,
    padding: 28,
    marginHorizontal: 24,
    maxWidth: 400,
    width: '100%',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  welcomeTitle: {
    fontFamily: FONTS.bold,
    fontSize: 24,
    color: '#fff',
    textAlign: 'center',
    marginBottom: 24,
    letterSpacing: 1,
  },
  welcomeFeatures: {
    gap: 16,
    marginBottom: 24,
  },
  welcomeFeature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    padding: 14,
  },
  welcomeEmoji: {
    fontSize: 28,
  },
  welcomeFeatureTitle: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    color: '#fff',
    marginBottom: 2,
  },
  welcomeFeatureDesc: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: 'rgba(255,255,255,0.78)',
  },
  welcomeBtn: {
    backgroundColor: '#388E3C',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  welcomeBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 17,
    color: '#fff',
    letterSpacing: 1,
  },
  sheet: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: '10%' as any,
    backgroundColor: 'rgba(20, 20, 20, 0.85)',
    // @ts-expect-error web-only properties
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    zIndex: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 32,
    color: COLORS.text,
    letterSpacing: 1,
  },
  logoutBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    minHeight: 44,
    justifyContent: 'center',
  },
  logoutText: { fontFamily: FONTS.regular, color: COLORS.text, fontSize: 14, letterSpacing: 1 },
  tabContent: { flex: 1 },

  // Bottom input bar (thumb zone)
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(20, 20, 20, 0.92)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  bottomBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    maxWidth: 500,
    alignSelf: 'center',
    width: '100%',
    boxShadow: '0 -2px 12px rgba(0,0,0,0.3)',
  },
  bottomBarInput: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 16,
    color: COLORS.text,
    paddingVertical: 10,
    paddingHorizontal: 8,
    minHeight: 44,
  },
  bottomBarMic: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(56,142,60,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 4,
  },
  bottomBarSend: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(56,142,60,0.25)',
    borderWidth: 1,
    borderColor: 'rgba(56,142,60,0.4)',
    minHeight: 36,
    justifyContent: 'center',
  },
  bottomBarSendText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: '#66BB6A',
  },

  bottomFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 56,
    zIndex: 10,
  },
  scroll: { flex: 1, backgroundColor: 'transparent' },
  scrollContent: { padding: SPACING.lg, paddingBottom: 100 },

  // Tab bar
  tabBarOuter: {
    alignItems: 'center',
    paddingBottom: 36,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(30,30,30,0.92)',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 6,
    paddingVertical: 4,
    width: '92%',
    maxWidth: 500,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 0,
    minHeight: 56,
    justifyContent: 'center',
    borderRadius: 999,
  },
  tabItemActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  tabLabel: {
    fontFamily: FONTS.bold,
    fontWeight: '700' as const,
    fontSize: 13,
    color: 'rgba(255,255,255,0.7)',
    letterSpacing: 0.5,
  },
  tabLabelActive: {
    color: '#fff',
  },

  // FAB
  fab: {
    position: 'absolute',
    bottom: 70,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.accentDark,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  fabText: { fontSize: 28, color: '#fff', fontFamily: FONTS.bold, marginTop: -2 },

  // Create
  createCard: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    padding: 20,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.3)',
  },
  createTitle: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.text, marginBottom: 12 },
  textareaWrap: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 12,
  },
  textarea: {
    fontFamily: FONTS.regular,
    fontSize: 16,
    color: COLORS.text,
    padding: 14,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  createActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  cancelBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  cancelText: { fontFamily: FONTS.regular, color: 'rgba(255,255,255,0.7)', fontSize: 14 },
  submitBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(0,188,212,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.4)',
  },
  submitText: { fontFamily: FONTS.bold, color: COLORS.accent, fontSize: 14 },

  // Free badge
  freeBadge: {
    backgroundColor: 'rgba(0,188,212,0.12)',
    borderRadius: 12,
    padding: 16,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.3)',
  },
  freeText: { fontFamily: FONTS.bold, color: COLORS.accent, fontSize: 16, textAlign: 'center' },

  empty: { padding: 40, alignItems: 'center' },
  emptyText: { fontFamily: FONTS.regular, color: 'rgba(255,255,255,0.7)', fontSize: 16, textAlign: 'center' },

  // Cards
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    padding: 20,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  badgeText: { fontFamily: FONTS.bold, fontSize: 11, color: '#fff', letterSpacing: 1 },
  freeLabel: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.accent, marginLeft: 10 },
  cardDesc: { fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.75)', marginBottom: 8 },
  cardTech: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.accent, marginBottom: 4 },
  cardActive: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.accent, marginTop: 4 },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  cardDate: { fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.7)' },
  cardCost: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.text },
  cardExpand: { fontFamily: FONTS.regular, fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 10, textAlign: 'center' },
  sectionTitle: {
    fontFamily: FONTS.bold,
    fontSize: 22,
    color: COLORS.text,
    letterSpacing: 1,
    marginTop: SPACING.lg,
    marginBottom: SPACING.md,
  },
  timeline: { marginTop: 12, paddingLeft: 8 },
  timelineEntry: { flexDirection: 'row', marginBottom: 12, position: 'relative' },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.accent,
    marginTop: 4,
    marginRight: 12,
  },
  timelineLine: {
    position: 'absolute',
    left: 4,
    top: 16,
    bottom: -12,
    width: 2,
    backgroundColor: 'rgba(0,188,212,0.3)',
  },
  timelineContent: { flex: 1 },
  timelineDesc: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.text },
  timelineTime: { fontFamily: FONTS.regular, fontSize: 11, color: 'rgba(255,255,255,0.58)', marginTop: 2 },
  timelinePhoto: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.accent, marginTop: 4 },

  // Placeholder
  placeholderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderEmoji: { fontSize: 48, marginBottom: 16 },
  placeholderTitle: { fontFamily: FONTS.bold, fontSize: 24, color: COLORS.text, marginBottom: 8 },
  placeholderText: { fontFamily: FONTS.regular, fontSize: 16, color: 'rgba(255,255,255,0.58)' },

  // Fuel tab
  fuelSubtitle: { fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.5)', marginBottom: 12, textAlign: 'center' },
  fuelLoading: { fontFamily: FONTS.regular, fontSize: 16, color: 'rgba(255,255,255,0.6)' },
  fuelError: { fontFamily: FONTS.regular, fontSize: 15, color: '#EF5350', marginBottom: 12, textAlign: 'center' },
  retryBtn: { paddingHorizontal: 24, paddingVertical: 10, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.08)' },
  retryText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.text },
  fuelCard: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(56,142,60,0.2)',
  },
  fuelCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  fuelType: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.text },
  fuelPrice: { fontFamily: FONTS.bold, fontSize: 22, color: '#66BB6A' },
  fuelStation: { fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.7)', marginBottom: 6 },
  fuelCardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  fuelAddress: { fontFamily: FONTS.regular, fontSize: 12, color: 'rgba(255,255,255,0.58)', flex: 1, marginRight: 8 },
  fuelDist: { fontFamily: FONTS.bold, fontSize: 13, color: 'rgba(255,255,255,0.7)' },

  // Voice / Jobs flow
  voiceSection: { alignItems: 'center', paddingVertical: 30 },
  voiceTitle: { fontFamily: FONTS.bold, fontSize: 20, color: COLORS.text, marginBottom: 8, textAlign: 'center' },
  voiceHint: { fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.62)', marginBottom: 24 },
  voiceError: { fontFamily: FONTS.regular, fontSize: 14, color: '#EF5350', marginTop: 12, textAlign: 'center' },
  micBtn: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: 'rgba(56,142,60,0.2)', borderWidth: 2, borderColor: 'rgba(56,142,60,0.4)',
    justifyContent: 'center', alignItems: 'center',
  },
  micIcon: { fontSize: 36 },
  recordingPulse: { marginVertical: 20 },
  recordingDot: { fontSize: 40 },
  stopBtn: {
    paddingHorizontal: 28, paddingVertical: 12, borderRadius: 12,
    backgroundColor: 'rgba(239,83,80,0.2)', borderWidth: 1, borderColor: 'rgba(239,83,80,0.4)',
  },
  stopText: { fontFamily: FONTS.bold, fontSize: 16, color: '#EF5350' },
  transcriptBox: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 12, borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)', width: '100%', marginBottom: 16,
  },
  transcriptInput: {
    fontFamily: FONTS.regular, fontSize: 16, color: COLORS.text,
    padding: 14, minHeight: 80, textAlignVertical: 'top',
  },
  confirmActions: { flexDirection: 'row', gap: 12 },
  resultsHeader: { marginBottom: 12 },
  jobsToggle: {
    paddingVertical: 14, marginTop: 16, borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)', alignItems: 'center',
  },
  jobsToggleText: { fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.62)' },
  newSearchBtn: {
    alignSelf: 'center', marginTop: 20, paddingHorizontal: 24, paddingVertical: 12,
    borderRadius: 12, backgroundColor: 'rgba(56,142,60,0.15)', borderWidth: 1,
    borderColor: 'rgba(56,142,60,0.3)',
  },
  newSearchText: { fontFamily: FONTS.bold, fontSize: 15, color: '#66BB6A' },

  // Business cards
  bizCard: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 16, padding: 18,
    marginBottom: 12, borderWidth: 1, borderColor: 'rgba(0,188,212,0.2)',
  },
  bizCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  bizName: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.text, flex: 1, marginRight: 8 },
  bizRating: { fontFamily: FONTS.bold, fontSize: 14, color: '#FFB300' },
  bizRatingCount: { fontFamily: FONTS.regular, fontSize: 12, color: 'rgba(255,255,255,0.58)' },
  bizAddress: { fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.7)', marginBottom: 6 },
  bizCardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bizDist: { fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.5)' },
  bizOpen: { fontFamily: FONTS.bold, fontSize: 13 },

  // Shop tab
  shopSearchWrap: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 16, marginBottom: 16,
  },
  shopInput: {
    flex: 1, fontFamily: FONTS.regular, fontSize: 16, color: COLORS.text,
    paddingVertical: 14,
  },
  shopSearchBtn: { padding: 12, marginLeft: 4, minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  shopSearchIcon: { fontSize: 20 },
  shopCard: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 16, padding: 18,
    marginBottom: 12, borderWidth: 1, borderColor: 'rgba(0,188,212,0.15)',
  },
  shopTitle: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.text, marginBottom: 8 },
  shopCardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  shopPrice: { fontFamily: FONTS.bold, fontSize: 22, color: '#66BB6A' },
  shopSource: { fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.62)' },
  shopLink: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.accent, marginTop: 4 },

  // Remove button (SavedItemsTab)
  removeBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(239,83,80,0.12)',
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeIcon: { fontSize: 14, color: '#EF5350', fontFamily: FONTS.bold },
  savedDate: { fontFamily: FONTS.regular, fontSize: 12, color: 'rgba(255,255,255,0.58)', marginTop: 6 },

  // Profile tab
  profileContainer: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: SPACING.lg,
  },
  profileAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(0,188,212,0.2)',
    borderWidth: 2,
    borderColor: 'rgba(0,188,212,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  profileInitial: { fontFamily: FONTS.bold, fontSize: 32, color: COLORS.accent },
  profileName: { fontFamily: FONTS.bold, fontSize: 24, color: COLORS.text, marginBottom: 4, textAlign: 'center' },
  profileEmail: { fontFamily: FONTS.regular, fontSize: 15, color: 'rgba(255,255,255,0.7)', marginBottom: 8 },
  profileSince: { fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.58)', marginBottom: 24, textAlign: 'center' },
  profileFieldLabel: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: 'rgba(255,255,255,0.5)',
    letterSpacing: 0.5,
    marginBottom: 6,
    textTransform: 'uppercase' as const,
  },
  profileInput: {
    fontFamily: FONTS.regular,
    fontSize: 16,
    color: COLORS.text,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 44,
  },
  saveBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(56,142,60,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(56,142,60,0.4)',
    alignItems: 'center',
    marginTop: 4,
  },
  saveBtnText: { fontFamily: FONTS.bold, fontSize: 15, color: '#66BB6A' },
  deleteBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(239,83,80,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(239,83,80,0.25)',
    alignItems: 'center',
  },
  deleteBtnText: { fontFamily: FONTS.bold, fontSize: 15, color: '#EF5350' },

  // Close button
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 18,
    color: 'rgba(255,255,255,0.7)',
  },

  // Book button (biz card)
  bookBtn: {
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(56,142,60,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(56,142,60,0.4)',
    alignItems: 'center',
  },
  bookBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: '#66BB6A',
    letterSpacing: 0.5,
  },

  // Gemini summary card (fuel tab)
  summaryCard: {
    backgroundColor: 'rgba(56,142,60,0.08)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(56,142,60,0.25)',
  },
});
