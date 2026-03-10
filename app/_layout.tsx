import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { Slot } from 'expo-router';
import { useFonts } from 'expo-font';
import {
  Jost_400Regular,
  Jost_400Regular_Italic,
  Jost_700Bold,
  Jost_700Bold_Italic,
} from '@expo-google-fonts/jost';
import { openDatabaseAsync } from 'expo-sqlite';
import { initDatabase } from '../database/init';
import { COLORS } from '../constants/theme';

export const DatabaseContext = React.createContext<Awaited<
  ReturnType<typeof openDatabaseAsync>
> | null>(null);

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Jost_400Regular,
    Jost_400Regular_Italic,
    Jost_700Bold,
    Jost_700Bold_Italic,
  });

  const [db, setDb] = useState<Awaited<
    ReturnType<typeof openDatabaseAsync>
  > | null>(null);
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let openedDb: Awaited<ReturnType<typeof openDatabaseAsync>> | null = null;

    (async () => {
      const database = await openDatabaseAsync('asap.db');
      if (cancelled) {
        await database.closeAsync();
        return;
      }
      openedDb = database;
      await initDatabase(database);
      setDb(database);
      setDbReady(true);
    })();

    return () => {
      cancelled = true;
      if (openedDb) {
        openedDb.closeAsync();
      }
    };
  }, []);

  if (!fontsLoaded || !dbReady) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  return (
    <DatabaseContext.Provider value={db}>
      <View style={styles.root}>
        <Slot />
      </View>
    </DatabaseContext.Provider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
});
