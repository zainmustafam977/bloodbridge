import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { StyleSheet, Text, useColorScheme } from 'react-native';
import { SecondaryButton } from '../src/components/ui';
import { colors, darkColors, lightColors, resolvePalette } from '../src/theme';

declare const __dirname: string;
const fs = require('fs');
const path = require('path');

/** WCAG relative-luminance contrast ratio between two #RRGGBB colours. */
function contrastRatio(a: string, b: string): number {
  const luminance = (hex: string): number => {
    const channels = [1, 3, 5].map(
      i => parseInt(hex.slice(i, i + 2), 16) / 255,
    );
    const linear = channels.map(c =>
      c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4),
    );
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('RD-013 dark theme tokens', () => {
  it('light identity is preserved exactly (colors === light palette)', () => {
    expect(colors).toBe(lightColors);
    expect(lightColors.primary).toBe('#8C1220');
    expect(lightColors.primaryDark).toBe('#5E0A15');
    expect(lightColors.paper).toBe('#FBF7F3');
    expect(lightColors.ink).toBe('#26191C');
  });

  it('resolvePalette respects the system scheme, defaulting to light', () => {
    expect(resolvePalette('dark')).toBe(darkColors);
    expect(resolvePalette('light')).toBe(lightColors);
    expect(resolvePalette(null)).toBe(lightColors);
    expect(resolvePalette(undefined)).toBe(lightColors);
  });

  it('dark palette has the same token keys as light', () => {
    expect(Object.keys(darkColors).sort()).toEqual(
      Object.keys(lightColors).sort(),
    );
  });

  it.each([
    ['ink', 'paper'],
    ['ink', 'surface'],
    ['muted', 'paper'],
    ['muted', 'surface'],
    ['muted', 'sand'],
    ['primaryText', 'surface'],
    ['primaryText', 'primarySoft'],
    ['white', 'primary'],
    ['successText', 'successSoft'],
    ['amber', 'amberSoft'],
    ['slate', 'slateSoft'],
    ['danger', 'surface'],
    ['placeholder', 'surface'],
  ] as const)('dark %s on %s clears 4.5:1 text contrast', (fg, bg) => {
    expect(contrastRatio(darkColors[fg], darkColors[bg])).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it('dark borderStrong clears 3:1 non-text contrast on surface/paper/sand', () => {
    for (const bg of ['surface', 'paper', 'sand'] as const) {
      expect(
        contrastRatio(darkColors.borderStrong, darkColors[bg]),
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it('SecondaryButton renders dark tokens under a dark system scheme', () => {
    // RN jest preset mocks useColorScheme as jest.fn(() => 'light').
    const mock = useColorScheme as jest.Mock;
    mock.mockReturnValue('dark');
    try {
      let root: TestRenderer.ReactTestRenderer;
      act(() => {
        root = TestRenderer.create(
          <SecondaryButton label="Decline" onPress={() => {}} />,
        );
      });
      const pressable = root!.root.findAll(
        n => n.props?.accessibilityRole === 'button',
      )[0];
      const style = StyleSheet.flatten(
        pressable.props.style({ pressed: false }),
      );
      expect(style.backgroundColor).toBe(darkColors.surface);
      const text = root!.root.findAllByType(Text)[0];
      expect(StyleSheet.flatten(text.props.style).color).toBe(
        darkColors.primaryText,
      );
    } finally {
      mock.mockReturnValue('light');
    }
  });
});

describe('RD-013 KeyboardAvoidingView on form scrollers', () => {
  const root = path.join(__dirname, '..');
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

  it('shared FormScroller wraps KeyboardAvoidingView + ScrollView', () => {
    const ui = read('src/components/ui.tsx');
    expect(ui).toMatch(/KeyboardAvoidingView/);
    expect(ui).toMatch(/export function FormScroller/);
    expect(ui).toMatch(/behavior=\{Platform\.OS === 'ios' \? 'padding' : 'height'\}/);
  });

  it.each([
    'src/screens/AuthScreens.tsx',
    'src/screens/RequestFlowScreens.tsx',
    'src/screens/SettingsScreen.tsx',
  ])('%s form screens use FormScroller', rel => {
    expect(read(rel)).toMatch(/<FormScroller/);
  });

  it('Donors search list is wrapped in KeyboardAvoider (FlatList form)', () => {
    expect(read('src/screens/DonorScreens.tsx')).toMatch(/<KeyboardAvoider/);
  });
});
