import { useColorScheme } from 'react-native';
import { resolvePalette, type Palette } from './theme';

/**
 * System-respecting theme hook (RD-013): follows the OS colour
 * scheme live (useColorScheme re-renders on change); no in-app
 * toggle is offered, so the app can never disagree with the system
 * setting the user already chose. Light is the default identity.
 */
export function useThemeColors(): Palette {
  return resolvePalette(useColorScheme());
}

const styleCache = new WeakMap<object, WeakMap<Palette, unknown>>();

/**
 * Themed StyleSheet factory with per-palette caching: each module's
 * makeStyles(colors) runs at most once per palette, so re-renders
 * and scheme flips reuse registered styles instead of re-creating
 * them (StyleSheet.create registers globally; uncached calls would
 * leak registrations on every render).
 */
export function useThemedStyles<T>(factory: (colors: Palette) => T): T {
  const colors = useThemeColors();
  let byPalette = styleCache.get(factory);
  if (!byPalette) {
    byPalette = new WeakMap();
    styleCache.set(factory, byPalette);
  }
  let styles = byPalette.get(colors) as T | undefined;
  if (!styles) {
    styles = factory(colors);
    byPalette.set(colors, styles);
  }
  return styles;
}
