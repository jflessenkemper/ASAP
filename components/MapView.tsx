import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import Screen2Map, { MapMarker } from './Screen2Map';

export interface MapViewProps {
  markers: MapMarker[];
  onMarkerPress?: (id: string) => void;
  initialRegion?: {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  };
}

export default function MapView({ markers, onMarkerPress }: MapViewProps) {
  // Map markers from {lat, lng} to Screen2Map expected structure
  return (
    <View style={styles.container}>
      {Platform.OS === 'web' ? (
        <Screen2Map 
          interactive={true} 
          markers={markers} 
        />
      ) : (
        /* Fallback for native until react-native-maps is ready */
        <View style={{ flex: 1, backgroundColor: '#1a1a2e' }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
});
