import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Platform } from 'react-native';
import { COLORS, FONTS, SPACING } from '../../constants/theme';
import * as api from '../../services/api';
import usePageVisible from '../../hooks/usePageVisible';

const STATUS_COLORS: Record<string, string> = {
  pending: '#FF9800',
  assigned: '#2196F3',
  in_progress: '#012169',
  paused: '#FF9800',
  completed: '#66BB6A',
  cancelled: '#EF5350',
};

// A simplified JobCard based on what's visible in the original file
function JobCard({ job }: { job: api.Job }) {
    const statusColor = STATUS_COLORS[job.status] || COLORS.textMuted;
    return (
        <View style={styles.jobCard}>
            <View style={styles.jobCardHeader}>
                <Text style={styles.jobTitle}>{job.problem_type}</Text>
                <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
                    <Text style={styles.statusText}>{job.status.replace('_', ' ')}</Text>
                </View>
            </View>
            <Text style={styles.jobDesc}>{job.description}</Text>
            <Text style={styles.jobAddress}>{job.address}</Text>
        </View>
    );
}

export default function JobsTab() {
  const isVisible = usePageVisible();
  const [jobs, setJobs] = useState<api.Job[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  const fetchJobs = useCallback(async () => {
    try {
      setError(null);
      // While loading, ensure we don't show old data
      if (!refreshing) setIsLoading(true);
      const fetchedJobs = await api.getEmployeeJobs();
      setJobs(fetchedJobs);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch jobs.');
    } finally {
      setIsLoading(false);
    }
  }, [refreshing]);

  useEffect(() => {
    if (isVisible) {
      fetchJobs();
    }
  }, [isVisible, fetchJobs]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchJobs();
    setLastUpdated(new Date());
    setRefreshing(false);
  }, [fetchJobs]);

  if (isLoading) {
    return <View style={styles.centered}><Text style={styles.emptyText}>Loading jobs...</Text></View>;
  }

  if (error) {
    return <View style={styles.centered}><Text style={styles.errorText}>{error}</Text></View>;
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#fff"
          title={`Last updated: ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
          titleColor="rgba(255,255,255,0.7)"
        />
      }
    >
      <View style={styles.header}>
        <Text style={styles.title}>Your Jobs</Text>
      </View>
      
      {jobs.length === 0 ? (
        <View style={styles.centered}>
            <Text style={styles.emptyText}>You have no active jobs.</Text>
        </View>
      ) : (
        <View style={{paddingVertical: SPACING.md}}>
            {jobs.map(job => <JobCard key={job.id} job={job} />)}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    centered: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: SPACING.xl,
    },
    header: {
        paddingTop: SPACING.xl,
        paddingHorizontal: SPACING.lg,
        paddingBottom: SPACING.md,
    },
    title: {
        fontFamily: FONTS.bold,
        fontSize: 32,
        color: COLORS.text,
    },
    emptyText: {
        textAlign: 'center',
        fontFamily: FONTS.regular,
        color: COLORS.textMuted,
        fontSize: 16,
    },
    errorText: {
        textAlign: 'center',
        fontFamily: FONTS.regular,
        color: '#EF5350',
        fontSize: 16,
    },
    jobCard: {
        backgroundColor: 'rgba(35,35,35,0.8)',
        borderRadius: 16,
        padding: 18,
        marginHorizontal: SPACING.lg,
        marginBottom: SPACING.md,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    jobCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    jobTitle: {
        color: COLORS.text,
        fontFamily: FONTS.bold,
        fontSize: 18,
        flexShrink: 1,
    },
    jobDesc: {
        color: COLORS.textMuted,
        fontFamily: FONTS.regular,
        fontSize: 14,
        marginBottom: 12,
        lineHeight: 20,
    },
    jobAddress: {
        color: COLORS.textMuted,
        fontFamily: FONTS.regular,
        fontSize: 12,
    },
    statusBadge: {
        borderRadius: 12,
        paddingHorizontal: 10,
        paddingVertical: 4,
        marginLeft: 8,
    },
    statusText: {
        color: 'white',
        fontFamily: FONTS.bold,
        fontSize: 11,
        textTransform: 'uppercase',
    }
});
