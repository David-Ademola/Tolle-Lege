import { Appearance as RNAppearance, useColorScheme } from 'react-native';

import type { Appearance } from '@/state/settings';
import { palettes, type Palette, type Scheme } from '@/theme/tokens';

/** Force the app's color scheme, or follow the device when 'system'. */
export function applyAppearance(appearance: Appearance) {
  RNAppearance.setColorScheme(appearance === 'system' ? 'auto' : appearance);
}

export function useTheme(): { scheme: Scheme; colors: Palette } {
  const scheme: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { scheme, colors: palettes[scheme] };
}
