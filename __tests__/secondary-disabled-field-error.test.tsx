import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { StyleSheet, Text, TextInput } from 'react-native';
import { ChipRow, Field, SecondaryButton } from '../src/components/ui';
import { colors } from '../src/theme';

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

function render(node: React.ReactElement) {
  let root: TestRenderer.ReactTestRenderer;
  act(() => {
    root = TestRenderer.create(node);
  });
  return root!;
}

describe('RD-012 SecondaryButton disabled treatment', () => {
  it('disabled is a solid treatment, not an opacity wash', () => {
    const root = render(
      <SecondaryButton label="Decline" onPress={() => {}} disabled danger />,
    );
    const pressable = root.root.findAll(
      n => n.props?.accessibilityRole === 'button',
    )[0];
    const style = StyleSheet.flatten(
      typeof pressable.props.style === 'function'
        ? pressable.props.style({ pressed: false })
        : pressable.props.style,
    );
    expect(style.opacity).toBeUndefined();
    expect(style.backgroundColor).toBe(colors.sand);
    expect(style.borderColor).toBe(colors.borderStrong);
    const text = root.root.findAllByType(Text)[0];
    const textStyle = StyleSheet.flatten(text.props.style);
    expect(textStyle.color).toBe(colors.muted);
  });

  it('disabled label/border contrast is computed and clears WCAG floors', () => {
    // muted on sand = 5.05:1 (text, needs 4.5:1);
    // borderStrong on sand = 3.09:1 (non-text boundary, needs 3:1).
    expect(contrastRatio(colors.muted, colors.sand)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(
      contrastRatio(colors.borderStrong, colors.sand),
    ).toBeGreaterThanOrEqual(3);
  });

  it('enabled secondary keeps primary/danger identity', () => {
    const root = render(
      <SecondaryButton label="Decline" onPress={() => {}} danger />,
    );
    const pressable = root.root.findAll(
      n => n.props?.accessibilityRole === 'button',
    )[0];
    const style = StyleSheet.flatten(
      pressable.props.style({ pressed: false }),
    );
    expect(style.backgroundColor).toBe(colors.surface);
    expect(style.borderColor).toBe(colors.danger);
  });
});

describe('RD-012 field error programmatic association', () => {
  it('Field error is the input accessibilityHint and a polite live region', () => {
    const root = render(
      <Field
        label="Email"
        value="bad"
        error="Enter a valid email address."
        hint="We never share it."
      />,
    );
    const input = root.root.findAllByType(TextInput)[0];
    expect(input.props.accessibilityLabel).toBe('Email');
    expect(input.props.accessibilityHint).toBe(
      'Enter a valid email address.',
    );
    const live = root.root
      .findAllByType(Text)
      .filter(n => n.props?.accessibilityLiveRegion === 'polite');
    expect(live).toHaveLength(1);
    expect(live[0].props.children).toBe('Enter a valid email address.');
  });

  it('Field hint is associated when there is no error', () => {
    const root = render(<Field label="Email" hint="We never share it." />);
    const input = root.root.findAllByType(TextInput)[0];
    expect(input.props.accessibilityHint).toBe('We never share it.');
  });

  it('ChipRow error is each radio accessibilityHint + live region', () => {
    const root = render(
      <ChipRow
        label="Urgency"
        options={[
          { value: 'critical', label: 'Critical' },
          { value: 'planned', label: 'Planned' },
        ]}
        value={null}
        onChange={() => {}}
        error="Choose an urgency."
      />,
    );
    const radios = root.root.findAll(
      n => n.props?.accessibilityRole === 'radio',
    );
    expect(radios.length).toBeGreaterThanOrEqual(2);
    for (const radio of radios) {
      expect(radio.props.accessibilityHint).toBe('Choose an urgency.');
    }
    expect(
      root.root
        .findAllByType(Text)
        .filter(n => n.props?.accessibilityLiveRegion === 'polite'),
    ).toHaveLength(1);
  });
});
