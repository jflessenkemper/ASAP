import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, TextInput, Alert, Platform, RefreshControl } from 'react-native';
import { COLORS, FONTS, SPACING } from '../../constants/theme';
import * as api from '../../services/api';
import usePageVisible from '../../hooks/usePageVisible';

const showAlert = (msg: string) => {
  if (Platform.OS === 'web') {
    // Use window.alert as fallback on web — replace with toast/snackbar if desired
    window.alert(msg);
  } else {
    Alert.alert('Error', msg);
  }
};

const showConfirm = (msg: string, onOk: () => void) => {
  if (Platform.OS === 'web') {
    if (window.confirm(msg)) onOk();
  } else {
    Alert.alert('Confirm', msg, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'OK', onPress: onOk },
    ]);
  }
};

const STATUS_COLORS: Record<string, string> = {
  pending: '#FF9800',
  assigned: '#2196F3',
  in_progress: '#012169',
  paused: '#FF9800',
  completed: '#66BB6A',
  cancelled: '#EF5350',
};

function Timer({ job, onRefresh }: { job: api.Job; onRefresh: () => void }) {
  const [elapsed, setElapsed] = useState(job.total_seconds || 0);
  const [running, setRunning] = useState(job.status === 'in_progress');
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setElapsed((prev: number) => prev + 1);
      }, 1000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running]);

  const handleStart = async () => {
    try {
      await api.startTimer(job.id);
      setRunning(true);
      onRefresh();
    } catch (err: any) {
      showAlert(err.message);
    }
  };

  const handlePause = async () => {
    try {
      await api.pauseTimer(job.id, elapsed);
      setRunning(false);
      if (intervalRef.current) clearInterval(intervalRef.current);
      onRefresh();
    } catch (err: any) {
      showAlert(err.message);
    }
  };

  const handleStop = async () => {
    showConfirm('Complete this job? The final cost will be locked in.', async () => {
      try {
        if (intervalRef.current) clearInterval(intervalRef.current);
        setRunning(false);
        await api.stopTimer(job.id, elapsed);
        onRefresh();
      } catch (err: any) {
        showAlert(err.message);
      }
    });
  };

  const handleAddNote = async () => {
    if (!note.trim()) return;
    try {
      await api.addTimelineEntry(job.id, note.trim());
      setNote('');
      setShowNote(false);
      onRefresh();
    } catch (err: any) {
      showAlert(err.message);
    }
  };

  const handlePhoto = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;

      try {
        await api.uploadJobPhoto(job.id, file);
        await api.addTimelineEntry(job.id, 'Photo evidence uploaded', 'photo');
        onRefresh();
      } catch (err: any) {
        showAlert('Upload failed: ' + err.message);
      }
    };
    input.click();
  };

  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  const cost = job.is_free ? 0 : (elapsed / 60) * Number(job.rate_per_minute);

  return (
    <View style={styles.timerContainer}>
      <Text style={styles.timerDisplay} accessibilityRole="timer" aria-live="polite" accessibilityLabel={`Timer: ${minutes} minutes ${seconds} seconds`}>
        {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
      </Text>
      <Text style={styles.timerCost}>
        {job.is_free ? 'FREE JOB' : `$${cost.toFixed(2)}`}
      </Text>

      <View style={styles.timerButtons}>
        {!running ? (
          <Pressable onPress={handleStart} style={[styles.timerBtn, { backgroundColor: '#012169' }]} accessibilityRole="button" accessibilityLabel="Start timer">
            <Text style={styles.timerBtnText}>▶ Start</Text>
          </Pressable>
        ) : (
          <Pressable onPress={handlePause} style={[styles.timerBtn, { backgroundColor: '#FF9800' }]} accessibilityRole="button" accessibilityLabel="Pause timer">
            <Text style={styles.timerBtnText}>⏸ Pause</Text>
          </Pressable>
        )}
        <Pressable onPress={handleStop} style={[styles.timerBtn, { backgroundColor: '#EF5350' }]} accessibilityRole="button" accessibilityLabel="Complete job">
          <Text style={styles.timerBtnText}>⏹ Complete</Text>
        </Pressable>
      </View>

      <View style={styles.actionButtons}>
        <Pressable onPress={() => setShowNote(!showNote)} style={styles.actionBtn} accessibilityRole="button" accessibilityLabel={showNote ? 'Close note' : 'Add note'}>
          <Text style={styles.actionBtnText}>📝 Note</Text>
        </Pressable>
        <Pressable onPress={handlePhoto} style={styles.actionBtn} accessibilityRole="button" accessibilityLabel="Upload photo evidence">
          <Text style={styles.actionBtnText}>📷 Photo</Text>
        </Pressable>
      </View>

      {showNote && (
        <View style={styles.noteInput}>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Add a note…"
            placeholderTextColor="rgba(255,255,255,0.3)"
            style={styles.noteTextInput}
            onSubmitEditing={handleAddNote}
            accessibilityLabel="Add a note"
          />
          <Pressable onPress={handleAddNote} style={[styles.noteSend, { minHeight: 44 }]} accessibilityRole="button" accessibilityLabel="Send note">
            <Text style={styles.noteSendText}>Send</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export default function JobsTab() {
  const [jobs, setJobs] = useState<api.Job[]>([]);
  const [selectedJob, setSelectedJob] = useState<api.Job | null>(null);
  const [timeline, setTimeline] = useState<api.TimelineEntry[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const [fetchError, setFetchError] = useState<string | null>(null);
  const fetchJobsRef = useRef<() => void>(() => {});

  const fetchTimeline = useCallback(async (jobId: string) => {
    try {
      const data = await api.getTimeline(jobId);
      setTimeline(data);
    } catch { /* timeline fetch is non-critical */ }
  }, []);

  const fetchJobs = useCallback(async () => {
    try {
      setFetchError(null);
      const data = await api.getEmployeeJobs();
      setJobs(data);
      setLastUpdated(new Date());
      // Refresh selected job and its timeline if it exists
      if (selectedJob) {
        const updated = data.find((j: api.Job) => j.id === selectedJob.id);
        if (updated) {
          setSelectedJob(updated);
          await fetchTimeline(updated.id);
        }
      }
    } catch (err: any) {
      setFetchError(err.message || 'Couldn\u2019t load jobs. Pull down to retry.');
    } finally {
      setRefreshing(false);
    }
  }, [selectedJob?.id, fetchTimeline]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchJobs();
  }, [fetchJobs]);

  useEffect(() => {
    fetchJobsRef.current = fetchJobs;
    fetchJobs();
  }, [fetchJobs]);

  // Polling: pause when page is hidden
  const pageVisible = usePageVisible();
  useEffect(() => {
    if (!pageVisible) return;
    const interval = setInterval(() => fetchJobsRef.current(), 15000);
    return () => clearInterval(interval);
  }, [pageVisible]);

  const openJob = async (job: api.Job) => {
    setSelectedJob(job);
    await fetchTimeline(job.id);
  };

  const activeJobs = jobs.filter(j => ['assigned', 'in_progress', 'paused'].includes(j.status));
  const pendingJobs = jobs.filter(j => j.status === 'pending');
  const completedJobs = jobs.filter(j => j.status === 'completed').slice(0, 10);

  const handleAccept = async (jobId: string) => {
    try {
      await api.acceptJob(jobId);
      await fetchJobs();
    } catch (err: any) {
      showAlert(err.message);
    }
  };

  if (selectedJob) {
    return (
      <ScrollView 
        style={styles.scroll} 
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh} 
            tintColor={COLORS.accent} 
            colors={[COLORS.accent]} 
          />
        }
      >
        <Pressable onPress={() => setSelectedJob(null)} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Back to jobs list">
          <Text style={styles.backText}>← Back to Jobs</Text>
        </Pressable>

        <Text style={styles.tabHeading}>Job Detail</Text>
        <Text style={styles.lastUpdated}>
          Last updated: {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
        </Text>

        <View style={styles.jobDetail}>
          <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[selectedJob.status] }]}>
            <Text style={styles.statusText}>{selectedJob.status.replace(/_/g, ' ').toUpperCase()}</Text>
          </View>
          <Text style={styles.jobDesc}>{selectedJob.description}</Text>

          {selectedJob.difficulty_rating && (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Difficulty: {selectedJob.difficulty_rating}/10</Text>
              {selectedJob.estimated_duration_minutes && (
                <Text style={styles.metaLabel}>Est: ~{selectedJob.estimated_duration_minutes}min</Text>
              )}
            </View>
          )}

          {selectedJob.fuel_cost && (
            <View style={styles.fuelCard}>
              <Text style={styles.fuelText}>⛽ Fuel: ${Number(selectedJob.fuel_cost).toFixed(2)}</Text>
              {selectedJob.fuel_distance_km && (
                <Text style={styles.fuelText}>{Number(selectedJob.fuel_distance_km).toFixed(1)} km drive</Text>
              )}
            </View>
          )}

          <View style={styles.clientInfo}>
            <Text style={styles.clientLabel}>Client</Text>
            <Text style={styles.clientValue}>{selectedJob.client_name}</Text>
            {selectedJob.client_phone && (
              <Text style={styles.clientValue}>📞 {selectedJob.client_phone}</Text>
            )}
            {selectedJob.client_address && (
              <Text style={styles.clientValue}>📍 {selectedJob.client_address}</Text>
            )}
          </View>

          {['assigned', 'in_progress', 'paused'].includes(selectedJob.status) && (
            <Timer
              job={selectedJob}
              onRefresh={() => {
                fetchJobs();
                fetchTimeline(selectedJob.id);
              }}
            />
          )}

          {selectedJob.status === 'completed' && (
            <View style={styles.completedInfo}>
              <Text style={styles.completedLabel}>Final Cost</Text>
              <Text style={styles.completedCost}>
                {selectedJob.is_free ? 'FREE' : `$${Number(selectedJob.total_cost).toFixed(2)}`}
              </Text>
              <Text style={styles.completedDuration}>
                Duration: {Math.floor((selectedJob.total_seconds ?? 0) / 60)}m {(selectedJob.total_seconds ?? 0) % 60}s
              </Text>
            </View>
          )}

          {/* Timeline */}
          <Text style={styles.timelineTitle}>Timeline</Text>
          {timeline.map(entry => (
            <View key={entry.id} style={styles.timelineEntry}>
              <View style={styles.timelineDot} />
              <View style={styles.timelineContent}>
                <Text style={styles.timelineText}>{entry.description}</Text>
                <Text style={styles.timelineTime}>
                  {new Date(entry.created_at).toLocaleString()}
                </Text>
                {entry.evidence_url && /^https:\/\//.test(entry.evidence_url) && (
                  <Pressable
                    onPress={() => window.open(entry.evidence_url!, '_blank')}
                    accessibilityRole="link"
                    accessibilityLabel="View photo evidence"
                    style={{ minHeight: 44, justifyContent: 'center' }}
                  >
                    <Text style={{ color: COLORS.accent, fontSize: 13, marginTop: 4 }}>📷 View Photo</Text>
                  </Pressable>
                )}
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView 
      style={styles.scroll} 
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl 
          refreshing={refreshing} 
          onRefresh={onRefresh} 
          tintColor={COLORS.accent} 
          colors={[COLORS.accent]} 
        />
      }
    >
      <Text style={styles.tabHeading}>Jobs</Text>
      <Text style={styles.lastUpdated}>
        Last updated: {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
      </Text>

      {fetchError && (
        <View style={{ backgroundColor: 'rgba(239,83,80,0.15)', borderRadius: 8, padding: 10, marginBottom: 12 }}>
          <Text style={{ fontFamily: FONTS.regular, fontSize: 13, color: '#EF5350' }}>{fetchError}</Text>
        </View>
      )}
      {pendingJobs.length > 0 && (
        <>
          <Text style={styles.sectionTitle} accessibilityRole="header">Available Jobs</Text>
          {pendingJobs.map(job => (
            <View key={job.id} style={[styles.card, { borderColor: 'rgba(0,188,212,0.2)' }]}>
              <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[job.status] }]}>
                <Text style={styles.statusText}>AVAILABLE</Text>
              </View>
              <Text style={styles.cardTitle}>{(job.description || '').slice(0, 80)}</Text>
              <Text style={styles.cardClient}>
                {job.client_name}
                {job.distance_km ? ` • ${job.distance_km} km` : ''}
                {job.difficulty_rating ? ` • Diff: ${job.difficulty_rating}/10` : ''}
              </Text>
              {job.is_free && <Text style={styles.freeLabel}>FREE JOB</Text>}
              <Pressable onPress={() => handleAccept(job.id)} style={styles.acceptBtn} accessibilityRole="button" accessibilityLabel={`Accept job: ${(job.description || '').slice(0, 40)}`}>
                <Text style={styles.acceptBtnText}>Accept Job</Text>
              </Pressable>
            </View>
          ))}
        </>
      )}

      <Text style={styles.sectionTitle} accessibilityRole="header">Active Jobs</Text>
      {activeJobs.length === 0 && (
        <Text style={styles.emptyText}>No active jobs right now</Text>
      )}
      {activeJobs.map(job => (
        <Pressable key={job.id} onPress={() => openJob(job)} style={styles.card} accessibilityRole="button" accessibilityLabel={(job.description || '').slice(0, 80)} accessibilityHint="Opens job details">
          <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[job.status] }]}>
            <Text style={styles.statusText}>{job.status.replace(/_/g, ' ').toUpperCase()}</Text>
          </View>
          <Text style={styles.cardTitle}>{(job.description || '').slice(0, 80)}</Text>
          <Text style={styles.cardClient}>
            {job.client_name}
            {job.distance_km ? ` • ${job.distance_km} km` : ''}
          </Text>
          {job.is_free && <Text style={styles.freeLabel}>FREE JOB</Text>}
        </Pressable>
      ))}

      {completedJobs.length > 0 && (
        <>
          <Text style={[styles.sectionTitle, { marginTop: 24 }]} accessibilityRole="header">Recently Completed</Text>
          {completedJobs.map(job => (
            <Pressable key={job.id} onPress={() => openJob(job)} style={styles.card} accessibilityRole="button" accessibilityLabel={(job.description || '').slice(0, 80)} accessibilityHint="Opens job details">
              <Text style={styles.cardTitle}>{(job.description || '').slice(0, 80)}</Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.cardClient}>{job.client_name}</Text>
                <Text style={styles.cardCost}>
                  {job.is_free ? 'Free' : `$${Number(job.total_cost).toFixed(2)}`}
                </Text>
              </View>
            </Pressable>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: SPACING.lg, paddingBottom: 80 },
  tabHeading: {
    fontFamily: FONTS.bold,
    fontSize: 28,
    color: COLORS.text,
    marginBottom: 4,
  },
  lastUpdated: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 2,
    marginBottom: 20,
  },
  sectionTitle: {
    fontFamily: FONTS.bold,
    fontSize: 22,
    color: COLORS.text,
    letterSpacing: 1,
    marginBottom: SPACING.md,
  },
  emptyText: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: 'rgba(255,255,255,0.65)',
    textAlign: 'center',
    paddingVertical: 20,
  },
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  cardTitle: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.text, marginTop: 8 },
  cardClient: { fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.7)', marginTop: 4 },
  cardCost: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.text },
  freeLabel: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.accent, marginTop: 4 },
  acceptBtn: {
    marginTop: 10,
    backgroundColor: 'rgba(0,188,212,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.4)',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  acceptBtnText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.accent },
  statusBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontFamily: FONTS.bold, fontSize: 10, color: '#fff', letterSpacing: 1 },

  // Detail view
  backBtn: { marginBottom: 16, minHeight: 44, justifyContent: 'center' },
  backText: { fontFamily: FONTS.regular, fontSize: 15, color: COLORS.accent },
  jobDetail: { gap: 12 },
  jobDesc: { fontFamily: FONTS.regular, fontSize: 15, color: 'rgba(255,255,255,0.7)' },
  metaRow: {
    flexDirection: 'row',
    gap: 16,
  },
  metaLabel: { fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.7)' },
  fuelCard: {
    backgroundColor: 'rgba(255,152,0,0.1)',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,152,0,0.25)',
    flexDirection: 'row',
    gap: 16,
  },
  fuelText: { fontFamily: FONTS.bold, fontSize: 14, color: '#FF9800' },
  clientInfo: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    padding: 16,
    gap: 6,
  },
  clientLabel: { fontFamily: FONTS.bold, fontSize: 13, color: 'rgba(255,255,255,0.6)', letterSpacing: 1 },
  clientValue: { fontFamily: FONTS.regular, fontSize: 15, color: COLORS.text },

  // Timer
  timerContainer: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  timerDisplay: {
    fontFamily: FONTS.bold,
    fontSize: 48,
    color: COLORS.accent,
    letterSpacing: 4,
  },
  timerCost: { fontFamily: FONTS.bold, fontSize: 24, color: COLORS.text },
  timerButtons: { flexDirection: 'row', gap: 12, marginTop: 8 },
  timerBtn: { paddingHorizontal: 24, paddingVertical: 14, borderRadius: 10, minHeight: 48 },
  timerBtnText: { fontFamily: FONTS.bold, fontSize: 15, color: '#fff' },
  actionButtons: { flexDirection: 'row', gap: 12 },
  actionBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    minHeight: 44,
    justifyContent: 'center',
  },
  actionBtnText: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.text },
  noteInput: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
    marginTop: 8,
  },
  noteTextInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: COLORS.text,
    fontFamily: FONTS.regular,
    fontSize: 14,
  },
  noteSend: {
    backgroundColor: COLORS.accentDark,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    justifyContent: 'center',
  },
  noteSendText: { fontFamily: FONTS.bold, fontSize: 13, color: '#fff' },

  // Completed
  completedInfo: { alignItems: 'center', padding: 20, gap: 4 },
  completedLabel: { fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.6)' },
  completedCost: { fontFamily: FONTS.bold, fontSize: 32, color: COLORS.accent },
  completedDuration: { fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.7)' },

  // Timeline
  timelineTitle: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.text, marginTop: 16, marginBottom: 12 },
  timelineEntry: { flexDirection: 'row', marginBottom: 16 },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.accent,
    marginTop: 4,
    marginRight: 12,
  },
  timelineContent: { flex: 1 },
  timelineText: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.text },
  timelineTime: { fontFamily: FONTS.regular, fontSize: 11, color: 'rgba(255,255,255,0.6)', marginTop: 2 },
});
