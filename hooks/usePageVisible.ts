import { useState, useEffect } from 'react';
import { Platform } from 'react-native';

/**
 * Returns `true` when the page is visible, `false` when the browser tab is hidden.
 * Always returns `true` on non-web platforms.
 */
export default function usePageVisible(): boolean {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    const onChange = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  return visible;
}
