import React, { useCallback, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import SignInModal from './SignInModal';
import FloatingSearchBar from './FloatingSearchBar';
import Screen2Map, { MapMarker } from './Screen2Map';

type ClientDashboardProps = {
  onMarkersChange?: (markers: MapMarker[]) => void;
  mapLocation?: { lat: number; lng: number } | null;
};

export default function ClientDashboard({ onMarkersChange }: ClientDashboardProps) {
  const auth = useAuth();
  const [signInVisible, setSignInVisible] = useState(false);
  const [markers, setMarkers] = useState<MapMarker[]>([]);

  const handleSearch = useCallback((query: string) => {
    if (!auth.user) {
      setSignInVisible(true);
      return;
    }
    void query;
    setMarkers([]);
    onMarkersChange?.([]);
  }, [auth.user, onMarkersChange]);

  return (
    <View style={styles.container}>
      <Screen2Map 
        interactive={true} 
        markers={markers} 
      />
      <FloatingSearchBar position="bottom" onSearch={handleSearch} />
      <SignInModal visible={signInVisible} onClose={() => setSignInVisible(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
});
