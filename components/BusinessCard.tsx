import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';

export interface Business {
  id: string;
  name: string;
  address: string;
  service_categories: string[];
  average_rating?: number;
  review_count?: number;
}

export default function BusinessCard({ business, style }: { business: Business; style?: any }) {
  return (
    <View style={[styles.card, style]}>
      <Text style={styles.name}>{business.name}</Text>
      <Text style={styles.address} numberOfLines={1}>{business.address}</Text>
      <View style={styles.catRow}>
        {business.service_categories.slice(0, 2).map((cat, i) => (
          <View key={i} style={styles.badge}>
            <Text style={styles.badgeText}>{cat}</Text>
          </View>
        ))}
      </View>
      <Pressable style={styles.btn}>
        <Text style={styles.btnText}>BOOK NOW</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  name: {
    fontFamily: FONTS.bold,
    fontSize: 18,
    color: COLORS.text,
  },
  address: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
  },
  catRow: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 8,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(107,158,255,0.1)',
  },
  badgeText: {
    fontSize: 10,
    color: COLORS.accent,
    fontFamily: FONTS.bold,
  },
  btn: {
    marginTop: 16,
    backgroundColor: COLORS.accent,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnText: {
    fontFamily: FONTS.bold,
    color: '#fff',
    fontSize: 12,
  },
});
