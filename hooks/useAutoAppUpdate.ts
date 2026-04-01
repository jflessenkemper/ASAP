import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';

type AutoUpdateConfig = {
  enabled?: boolean;
  checkIntervalMs?: number;
  webCheckPaths?: string[];
  channels?: string[];
};

const DEFAULT_INTERVAL_MS = 30_000;
const DEFAULT_WEB_CHECK_PATHS = ['/metadata.json', '/'];

function readConfig(): Required<AutoUpdateConfig> {
  const extra = (Constants.expoConfig?.extra ?? {}) as { autoUpdate?: AutoUpdateConfig };
  const raw = extra.autoUpdate ?? {};
  const checkIntervalMs = Number(raw.checkIntervalMs);

  return {
    enabled: raw.enabled !== false,
    checkIntervalMs: Number.isFinite(checkIntervalMs) && checkIntervalMs >= 5_000
      ? Math.round(checkIntervalMs)
      : DEFAULT_INTERVAL_MS,
    webCheckPaths: Array.isArray(raw.webCheckPaths) && raw.webCheckPaths.length > 0
      ? raw.webCheckPaths
      : DEFAULT_WEB_CHECK_PATHS,
    channels: Array.isArray(raw.channels) ? raw.channels : ['preview'],
  };
}

async function fetchWebFingerprint(pathname: string): Promise<string | null> {
  if (typeof window === 'undefined') return null;

  const url = new URL(pathname, window.location.origin).toString();

  try {
    const head = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    if (head.ok) {
      const etag = head.headers.get('etag') || '';
      const lastModified = head.headers.get('last-modified') || '';
      if (etag || lastModified) return `${pathname}:${etag}:${lastModified}`;
    }
  } catch {
    // Fall back to GET below.
  }

  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) return null;
    const etag = response.headers.get('etag') || '';
    const text = await response.text();
    return `${pathname}:${etag}:${text.length}:${text.slice(0, 120)}`;
  } catch {
    return null;
  }
}

async function checkWebForUpdate(paths: string[], previousFingerprint: string | null): Promise<string | null> {
  for (const pathname of paths) {
    const nextFingerprint = await fetchWebFingerprint(pathname);
    if (!nextFingerprint) continue;
    if (previousFingerprint && previousFingerprint !== nextFingerprint && typeof window !== 'undefined') {
      console.info('[ASAP] Web update detected — reloading app.');
      window.location.reload();
      return nextFingerprint;
    }
    return nextFingerprint;
  }

  return previousFingerprint;
}

export default function useAutoAppUpdate(): void {
  const lastCheckAtRef = useRef(0);
  const isCheckingRef = useRef(false);
  const webFingerprintRef = useRef<string | null>(null);

  useEffect(() => {
    const config = readConfig();
    if (!config.enabled || __DEV__) return;

    const currentChannel = typeof Updates.channel === 'string' ? Updates.channel : '';
    if (
      Platform.OS !== 'web' &&
      config.channels.length > 0 &&
      currentChannel &&
      !config.channels.includes(currentChannel)
    ) {
      return;
    }

    let mounted = true;

    const runCheck = async (reason: 'startup' | 'foreground' | 'interval'): Promise<void> => {
      if (!mounted || isCheckingRef.current) return;

      const now = Date.now();
      if (now - lastCheckAtRef.current < Math.max(5_000, config.checkIntervalMs - 1_000)) {
        return;
      }

      lastCheckAtRef.current = now;
      isCheckingRef.current = true;

      try {
        if (Platform.OS === 'web') {
          webFingerprintRef.current = await checkWebForUpdate(config.webCheckPaths, webFingerprintRef.current);
          return;
        }

        if (!Updates.isEnabled) return;

        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) {
          console.info(`[ASAP] Native update detected (${reason}) — reloading app.`);
          await Updates.fetchUpdateAsync();
          await Updates.reloadAsync();
        }
      } catch (error) {
        console.warn('[ASAP] Auto-update check skipped:', error instanceof Error ? error.message : error);
      } finally {
        isCheckingRef.current = false;
      }
    };

    void runCheck('startup');

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void runCheck('foreground');
      }
    });

    const timer = setInterval(() => {
      if (Platform.OS !== 'web' || typeof document === 'undefined' || document.visibilityState === 'visible') {
        void runCheck('interval');
      }
    }, config.checkIntervalMs);

    return () => {
      mounted = false;
      subscription.remove();
      clearInterval(timer);
    };
  }, []);
}
