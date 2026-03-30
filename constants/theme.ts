export const COLORS = {
  background: '#212121',
  backgroundLight: '#2A2A2A',
  surface: '#363636',
  text: '#FFFFFF',
  accent: '#6B9EFF',
  accentDark: '#012169',
  primary: '#6B9EFF',
  primaryDark: '#012169',
  textMuted: 'rgba(255,255,255,0.5)',
  neonBlue: '#6B9EFF',
} as const;

export const FONTS = {
  regular: 'Jost_400Regular',
  italic: 'Jost_400Regular_Italic',
  bold: 'Jost_700Bold',
  boldItalic: 'Jost_700Bold_Italic',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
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
  { elementType: 'geometry', stylers: [{ color: '#010d26' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#6B9EFF' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#010d26' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#1f4287' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#081c3b' }] },
  { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#1f4287' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#010d26' }] },
  { featureType: 'road.highway', elementType: 'geometry.fill', stylers: [{ color: '#278ea5' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#132c52' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0e2f44' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#278ea5' }] },
] as const;
