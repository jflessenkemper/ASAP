export const COLORS = {
  background: '#212121',
  backgroundLight: '#2A2A2A',
  surface: '#363636',
  text: '#FFFFFF',
  textSecondary: 'rgba(255,255,255,0.7)',
  accent: '#6B9EFF',
  accentDark: '#012169',
} as const;

export const FONTS = {
  regular: 'Jost_400Regular',
  italic: 'Jost_400Regular_Italic',
  bold: 'Jost_700Bold',
  boldItalic: 'Jost_700Bold_Italic',
} as const;

export const SPACING = {
  xs: 4,
  s: 8,
  sm: 8,
  m: 16,
  md: 16,
  l: 24,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const BORDER_RADIUS = {
  sm: 8,
  md: 16,
  lg: 24,
} as const;

export const DARK_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#1a1a2e' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#6B9EFF' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#1a1a2e' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#4a4e69' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#16213e' }] },
  { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#0f3460' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#1a1a2e' }] },
  { featureType: 'road.highway', elementType: 'geometry.fill', stylers: [{ color: '#533483' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#242526' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#012169' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#6B9EFF' }] },
] as const;
