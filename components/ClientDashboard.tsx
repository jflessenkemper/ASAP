import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Pressable, ScrollView, TextInput, useWindowDimensions } from 'react-native';
import { COLORS, FONTS, SPACING } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import * as api from '../services/api';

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
                onPress={() => window.open(entry.evidence_url!, '_blank')}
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

type TabName = 'Jobs' | 'Fuel' | 'Food' | 'Goods' | 'Services';
const TAB_ICONS: Record<TabName, string> = {
  Jobs: '🔧',
  Fuel: '⛽',
  Food: '🍔',
  Goods: '📦',
  Services: '🛠️',
};

// ── Jobs Tab ──
function JobsTab() {
  const user = useAuth().user as api.ClientUser | null;
  const [jobs, setJobs] = useState<api.Job[]>([]);
  const [expandedJob, setExpandedJob] = useState<string | null>(null);
  const [jobTimelines, setJobTimelines] = useState<Record<string, api.TimelineEntry[]>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchJobs();
    const interval = setInterval(fetchJobs, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchJobs = async () => {
    try {
      const data = await api.getClientJobs();
      setJobs(data);
    } catch {}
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

  const handleCreate = async () => {
    if (!newDesc.trim() || creating) return;
    setCreating(true);
    try {
      await api.createJob(newDesc.trim());
      setNewDesc('');
      setShowCreate(false);
      await fetchJobs();
    } catch {}
    setCreating(false);
  };

  const activeJobs = jobs.filter(j => !['completed', 'cancelled'].includes(j.status));
  const pastJobs = jobs.filter(j => ['completed', 'cancelled'].includes(j.status));

  return (
    <>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {user && !user.first_job_used && (
          <View style={styles.freeBadge}>
            <Text style={styles.freeText}>🎉 Your first job is FREE!</Text>
          </View>
        )}

        {showCreate && (
          <View style={styles.createCard}>
            <Text style={styles.createTitle}>Describe your issue</Text>
            <View style={styles.textareaWrap}>
              <TextInput
                style={styles.textarea}
                placeholder="What do you need help with?"
                placeholderTextColor="rgba(255,255,255,0.4)"
                value={newDesc}
                onChangeText={setNewDesc}
                multiline
                accessibilityLabel="Job description"
              />
            </View>
            <View style={styles.createActions}>
              <Pressable onPress={() => setShowCreate(false)} style={styles.cancelBtn} accessibilityRole="button" accessibilityLabel="Cancel job creation">
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={handleCreate} style={[styles.submitBtn, !newDesc.trim() && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel="Submit new job">
                <Text style={styles.submitText}>{creating ? 'Creating...' : 'Submit Job'}</Text>
              </Pressable>
            </View>
          </View>
        )}

        {activeJobs.length === 0 && pastJobs.length === 0 && !showCreate && (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No jobs yet. Tap + to create one!</Text>
          </View>
        )}

        {activeJobs.map(job => (
          <Pressable key={job.id} onPress={() => toggleTimeline(job.id)} style={styles.card} accessibilityRole="button" accessibilityLabel={job.description || 'Job'} accessibilityHint="Toggles job timeline">
            <View style={styles.cardHeader}>
              <StatusBadge status={job.status} />
              {job.is_free && <Text style={styles.freeLabel}>FREE</Text>}
            </View>
            <Text style={styles.cardDesc} numberOfLines={2}>{job.description}</Text>
            {job.employee_name && (
              <Text style={styles.cardTech}>Technician: {job.employee_name}</Text>
            )}
            {job.status === 'in_progress' && (
              <Text style={styles.cardActive}>⏱ Job in progress</Text>
            )}
            {expandedJob === job.id && jobTimelines[job.id] && (
              <TimelineView timeline={jobTimelines[job.id]} />
            )}
            <Text style={styles.cardExpand}>
              {expandedJob === job.id ? '▲ Hide Timeline' : '▼ View Timeline'}
            </Text>
          </Pressable>
        ))}

        {pastJobs.length > 0 && (
          <>
            <Text style={styles.sectionTitle} accessibilityRole="header">Past Jobs</Text>
            {pastJobs.map(job => (
              <Pressable key={job.id} onPress={() => toggleTimeline(job.id)} style={styles.card} accessibilityRole="button" accessibilityLabel={job.description || 'Job'} accessibilityHint="Toggles job timeline">
                <View style={styles.cardHeader}>
                  <StatusBadge status={job.status} />
                  {job.is_free && <Text style={styles.freeLabel}>FREE</Text>}
                </View>
                <Text style={styles.cardDesc} numberOfLines={2}>{job.description}</Text>
                <View style={styles.cardRow}>
                  <Text style={styles.cardDate}>
                    {new Date(job.completed_at || job.created_at).toLocaleDateString()}
                  </Text>
                  <Text style={styles.cardCost}>
                    {job.is_free ? 'Free' : `$${Number(job.total_cost).toFixed(2)}`}
                  </Text>
                </View>
                {expandedJob === job.id && jobTimelines[job.id] && (
                  <TimelineView timeline={jobTimelines[job.id]} />
                )}
              </Pressable>
            ))}
          </>
        )}
      </ScrollView>

      {/* FAB */}
      {!showCreate && (
        <Pressable onPress={() => setShowCreate(true)} style={styles.fab} accessibilityRole="button" accessibilityLabel="Create new job">
          <Text style={styles.fabText} aria-hidden>+</Text>
        </Pressable>
      )}
    </>
  );
}

// ── Placeholder Tab ──
function PlaceholderTab({ name }: { name: string }) {
  return (
    <View style={styles.placeholderContainer}>
      <Text style={styles.placeholderEmoji} aria-hidden accessibilityElementsHidden>{TAB_ICONS[name as TabName] || '📋'}</Text>
      <Text style={styles.placeholderTitle}>{name}</Text>
      <Text style={styles.placeholderText}>Coming soon</Text>
    </View>
  );
}

export default function ClientDashboard() {
  const auth = useAuth();
  const [activeTab, setActiveTab] = useState<TabName | null>(null);
  const fadeIn = useRef(new Animated.Value(0)).current;
  const sheetAnim = useRef(new Animated.Value(0)).current;
  const { height: vh } = useWindowDimensions();
  const SHEET_HEIGHT = vh * 0.80;

  useEffect(() => {
    Animated.timing(fadeIn, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, []);

  const openTab = (tab: TabName) => {
    if (activeTab === tab) {
      // Close
      Animated.timing(sheetAnim, { toValue: 0, duration: 300, useNativeDriver: false }).start(() => {
        setActiveTab(null);
      });
    } else {
      setActiveTab(tab);
      Animated.timing(sheetAnim, { toValue: 1, duration: 350, useNativeDriver: false }).start();
    }
  };

  const sheetTranslate = sheetAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [SHEET_HEIGHT, 0],
  });

  return (
    <Animated.View style={[styles.container, { opacity: fadeIn }]}>
      {/* Bottom Sheet Panel */}
      {activeTab && (
        <Animated.View style={[styles.sheet, {
          height: SHEET_HEIGHT,
          transform: [{ translateY: sheetTranslate }],
        }]}>
          {/* Glass header inside sheet */}
          <View style={styles.sheetHeader}>
            <Text style={styles.title} accessibilityRole="header">{activeTab}</Text>
            <Pressable onPress={async () => { await auth.logout(); if (typeof window !== 'undefined') window.location.reload(); }} style={styles.logoutBtn} accessibilityRole="button" accessibilityLabel="Logout">
              <Text style={styles.logoutText}>Logout</Text>
            </Pressable>
          </View>
          {/* Tab Content */}
          <View style={styles.tabContent}>
            {activeTab === 'Jobs' ? <JobsTab /> : <PlaceholderTab name={activeTab} />}
          </View>
        </Animated.View>
      )}

      {/* Gradient fade at bottom — sits above content, below tab bar */}
      <View style={styles.bottomFade} pointerEvents="none">
        <View style={{
          height: 60,
          background: `linear-gradient(to bottom, transparent, ${COLORS.background})`,
        } as any} />
      </View>

      {/* Bottom Tab Bar — always visible */}
      <View style={styles.tabBar} accessibilityRole="tablist">
        {(['Jobs', 'Fuel', 'Food', 'Goods', 'Services'] as TabName[]).map(tab => (
          <Pressable
            key={tab}
            onPress={() => openTab(tab)}
            style={[styles.tabItem, activeTab === tab && styles.tabItemActive]}
            accessibilityRole="tab"
            accessibilityLabel={`${tab} tab`}
            accessibilityState={{ selected: activeTab === tab }}
          >
            <Text style={styles.tabIcon} aria-hidden>{TAB_ICONS[tab]}</Text>
            <Text style={[styles.tabLabel, activeTab === tab && styles.tabLabelActive]}>
              {tab}
            </Text>
          </Pressable>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent', justifyContent: 'flex-end' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 56,
    backgroundColor: 'rgba(30, 30, 30, 0.88)',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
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
  bottomFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 56,
    zIndex: 10,
  },
  scroll: { flex: 1 },
  scrollContent: { padding: SPACING.lg, paddingBottom: 100 },

  // Tab bar
  tabBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(30,30,30,0.95)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingBottom: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    minHeight: 48,
    justifyContent: 'center',
  },
  tabItemActive: {},
  tabIcon: { fontSize: 20, marginBottom: 2 },
  tabLabel: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    letterSpacing: 0.5,
  },
  tabLabelActive: { color: COLORS.accent },

  // FAB
  fab: {
    position: 'absolute',
    bottom: 70,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.accent,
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
  cardExpand: { fontFamily: FONTS.regular, fontSize: 12, color: 'rgba(255,255,255,0.6)', marginTop: 10, textAlign: 'center' },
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
  timelineTime: { fontFamily: FONTS.regular, fontSize: 11, color: 'rgba(255,255,255,0.4)', marginTop: 2 },
  timelinePhoto: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.accent, marginTop: 4 },

  // Placeholder
  placeholderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderEmoji: { fontSize: 48, marginBottom: 16 },
  placeholderTitle: { fontFamily: FONTS.bold, fontSize: 24, color: COLORS.text, marginBottom: 8 },
  placeholderText: { fontFamily: FONTS.regular, fontSize: 16, color: 'rgba(255,255,255,0.4)' },
});
