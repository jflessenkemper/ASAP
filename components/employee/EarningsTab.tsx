import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { COLORS, FONTS, SPACING } from '../../constants/theme';
import * as api from '../../services/api';

export default function EarningsTab() {
  const [earnings, setEarnings] = useState<api.Earnings | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchEarnings();
  }, []);

  const fetchEarnings = async () => {
    try {
      const data = await api.getEarnings();
      setEarnings(data);
    } catch (err: any) {
      setError(err.message || 'Couldn\u2019t load your earnings. Please try again.');
    }
  };

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.loadingText}>{error}</Text>
      </View>
    );
  }

  if (!earnings) {
    return (
      <View style={styles.center}>
        <Text style={styles.loadingText} accessibilityRole="text" aria-live="polite">Loading your earnings…</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <Text style={styles.heading} accessibilityRole="header">Profit</Text>

      {/* Tax info */}
      <View style={styles.taxBanner}>
        <Text style={styles.taxLabel}>Level {earnings.level ?? 0}</Text>
        <Text style={styles.taxRate}>Tax rate: {(earnings.tax_rate_percent ?? 25).toFixed(1)}%</Text>
      </View>

      {/* All-time summary */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Gross Earnings</Text>
          <Text style={styles.summaryValue}>${(earnings.all_time_gross ?? 0).toFixed(2)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={[styles.summaryLabel, { color: '#ef5350' }]}>Tax Withheld</Text>
          <Text style={[styles.summaryValue, { color: '#ef5350' }]}>-${(earnings.all_time_tax ?? 0).toFixed(2)}</Text>
        </View>
        <View style={[styles.summaryRow, { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 10, marginTop: 6 }]}>
          <Text style={[styles.summaryLabel, { color: COLORS.accent }]}>Net Profit</Text>
          <Text style={[styles.summaryValue, { color: COLORS.accent, fontSize: 24 }]}>${(earnings.all_time_net ?? 0).toFixed(2)}</Text>
        </View>
      </View>

      <View style={styles.grid}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Today</Text>
          <Text style={styles.statValue}>${(earnings.today ?? 0).toFixed(2)}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>This Week</Text>
          <Text style={styles.statValue}>${(earnings.this_week ?? 0).toFixed(2)}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>This Month</Text>
          <Text style={styles.statValue}>${(earnings.this_month ?? 0).toFixed(2)}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Total Jobs</Text>
          <Text style={styles.statValue}>{earnings.total_jobs}</Text>
        </View>
      </View>

      {earnings.recent_jobs.length > 0 && (
        <>
          <Text style={styles.sectionTitle} accessibilityRole="header">Recent Jobs</Text>
          {earnings.recent_jobs.map((job: any) => (
            <View key={job.id} style={styles.jobRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.jobType}>{(job.description || '').slice(0, 60)}</Text>
                <Text style={styles.jobClient}>{job.client_name}</Text>
                <Text style={styles.jobDate}>
                  {new Date(job.completed_at).toLocaleDateString()} •{' '}
                  {Math.floor(job.total_seconds / 60)}m {job.total_seconds % 60}s
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                {job.is_free ? (
                  <Text style={styles.jobCost}>Free</Text>
                ) : (
                  <>
                    <Text style={styles.jobCost}>${Number(job.net_earnings ?? job.total_cost ?? 0).toFixed(2)}</Text>
                    {job.tax_amount != null && (
                      <Text style={styles.jobTax}>-${Number(job.tax_amount).toFixed(2)} tax</Text>
                    )}
                  </>
                )}
              </View>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.lg, paddingBottom: 80 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { fontFamily: FONTS.regular, fontSize: 16, color: 'rgba(255,255,255,0.6)' },
  heading: { fontFamily: FONTS.bold, fontSize: 28, color: COLORS.text, letterSpacing: 1, marginBottom: 16 },
  taxBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(0,188,212,0.08)',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,188,212,0.2)',
  },
  taxLabel: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.accent },
  taxRate: { fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.7)' },
  summaryCard: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  summaryLabel: { fontFamily: FONTS.regular, fontSize: 15, color: 'rgba(255,255,255,0.75)' },
  summaryValue: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.text },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    width: '48%' as any,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  statLabel: { fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.6)', letterSpacing: 1 },
  statValue: { fontFamily: FONTS.bold, fontSize: 28, color: COLORS.accent, marginTop: 4 },
  sectionTitle: { fontFamily: FONTS.bold, fontSize: 20, color: COLORS.text, letterSpacing: 1, marginBottom: 12 },
  jobRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
  },
  jobType: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.text },
  jobClient: { fontFamily: FONTS.regular, fontSize: 12, color: 'rgba(255,255,255,0.65)', marginTop: 2 },
  jobDate: { fontFamily: FONTS.regular, fontSize: 11, color: 'rgba(255,255,255,0.55)', marginTop: 2 },
  jobCost: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.accent },
  jobTax: { fontFamily: FONTS.regular, fontSize: 11, color: '#ef5350', marginTop: 2 },
});
