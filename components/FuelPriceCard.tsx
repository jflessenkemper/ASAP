import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
import * as api from '../services/api';

export default function FuelPriceCard({ price, style }: { price: api.FuelPriceCard; style?: any }) {
  const stationName = price.station_name || price.station || 'Unknown Station';
  const priceVal = price.price || price.pricePerLitre || 0;
  const fuelType = price.fuel_type || price.type || 'Unleaded';
  const brand = price.station_brand || 'Fuel';

  return (
    <View style={[styles.card, style]}>
      <View style={styles.brandBadge}>
        <Text style={styles.brandText}>{brand.toUpperCase()}</Text>
      </View>
      <Text style={styles.name} numberOfLines={1}>{stationName}</Text>
      <View style={styles.priceContainer}>
        <Text style={styles.currency}>$</Text>
        <Text style={styles.price}>{priceVal.toFixed(2)}</Text>
      </View>
      <Text style={styles.type}>{fuelType}</Text>
      {price.distanceKm !== undefined && (
        <Text style={styles.distance}>{price.distanceKm.toFixed(1)} km</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    padding: 16,
    borderRadius: 20,
    width: 170,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginRight: 12,
  },
  brandBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: COLORS.accent,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  brandText: {
    fontSize: 9,
    fontFamily: FONTS.bold,
    color: '#fff',
    letterSpacing: 0.5,
  },
  name: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.text,
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 8,
  },
  currency: {
    fontSize: 14,
    color: COLORS.accent,
    fontFamily: FONTS.bold,
    marginRight: 2,
  },
  price: {
    fontSize: 28,
    color: '#fff',
    fontFamily: FONTS.bold,
    letterSpacing: -0.5,
  },
  type: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.4)',
    fontFamily: FONTS.regular,
    marginTop: 4,
  },
  distance: {
    fontSize: 11,
    color: COLORS.accent,
    fontFamily: FONTS.bold,
    marginTop: 8,
  },
});
