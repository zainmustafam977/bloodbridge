import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';
import {
  BloodBadge,
  BrandMark,
  ChipRow,
  Field,
  ScorePill,
  SwitchRow,
} from '../src/components/ui';
import {
  DonorRow,
  PressablePhone,
  ScoreBreakdown,
} from '../src/components/cards';
import { colors } from '../src/theme';
import type { Donor } from '../src/domain/types';
import type { ScoredDonor } from '../src/domain/matching';

/** WCAG relative-luminance contrast ratio between two hex colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    const lin = rgb.map(c =>
      c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4),
    );
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const donor: Donor = {
  id: 'd1',
  name: 'Test Donor',
  bloodGroup: 'B+',
  city: 'Lahore',
  area: 'Gulberg',
  distanceKm: 3,
  phone: '0300-0000000',
  availability: 'now',
  lastDonationDate: null,
  totalDonations: 0,
  responseSuccess: 0,
  responseTotal: 0,
  verified: true,
};

describe('BB-034 accessibility', () => {
  it('placeholder colour meets 4.5:1 on the input surface', () => {
    expect(contrast(colors.placeholder, colors.surface)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it('input/chip boundary colour meets 3:1 on the surface (SC 1.4.11)', () => {
    expect(
      contrast(colors.borderStrong, colors.surface),
    ).toBeGreaterThanOrEqual(3);
  });

  it('Field renders the accessible placeholder colour', () => {
    let root: TestRenderer.ReactTestRenderer;
    act(() => {
      root = TestRenderer.create(
        <Field label="Email" placeholder="you@example.com" />,
      );
    });
    const input = root!.root.findAll(
      n => n.props?.placeholderTextColor !== undefined,
    )[0];
    expect(input.props.placeholderTextColor).toBe(colors.placeholder);
  });

  it('tap-to-call is a real Pressable with a >=48dp target', () => {
    let root: TestRenderer.ReactTestRenderer;
    act(() => {
      root = TestRenderer.create(
        <PressablePhone phone="0300-0000000" name="Test Donor" />,
      );
    });
    const button = root!.root.findAll(
      n => n.props?.accessibilityRole === 'button',
    )[0];
    const flat = StyleSheet.flatten(
      typeof button.props.style === 'function'
        ? button.props.style({ pressed: false })
        : button.props.style,
    );
    expect(flat.minHeight).toBeGreaterThanOrEqual(48);
    expect(button.props.accessibilityLabel).toContain('Call Test Donor');
  });

  it('chip options carry the group name; no inert radiogroup container (RC-010)', () => {
    let root: TestRenderer.ReactTestRenderer;
    act(() => {
      root = TestRenderer.create(
        <ChipRow
          label="Role"
          options={[
            { value: 'donor', label: 'Donor' },
            { value: 'requester', label: 'Requester' },
          ]}
          value="donor"
          onChange={() => {}}
        />,
      );
    });
    const radios = root!.root.findAll(
      n => n.props?.accessibilityRole === 'radio' && typeof n.type === 'string',
    );
    expect(radios.map(r => r.props.accessibilityLabel)).toEqual([
      'Role: Donor',
      'Role: Requester',
    ]);
    expect(radios[0].props.accessibilityState).toEqual({ selected: true });
    // The container must not pretend to be a labelled radiogroup:
    // without `accessible` that label is inert (RC-010).
    expect(
      root!.root.findAll(n => n.props?.accessibilityRole === 'radiogroup'),
    ).toHaveLength(0);
  });

  it('donor card is one accessible button whose label carries the visible facts, footer stays separate', () => {
    let root: TestRenderer.ReactTestRenderer;
    act(() => {
      root = TestRenderer.create(
        <DonorRow
          donor={donor}
          cooldownDays={90}
          onPress={() => {}}
          footer={<></>}
        />,
      );
    });
    const button = root!.root.findAll(
      n =>
        n.props?.accessibilityRole === 'button' &&
        String(n.props?.accessibilityLabel).startsWith('View donor'),
    )[0];
    expect(button.props.accessible).toBe(true);
    const label = button.props.accessibilityLabel as string;
    expect(label).toContain('Gulberg, Lahore');
    expect(label).toContain('3 km');
    expect(label).toContain('Available now');
    expect(label).toContain('Eligible');
  });

  it('score breakdown bars expose progressbar values', () => {
    const scored = {
      donor,
      total: 98,
      breakdown: {
        compatibility: 35,
        distance: 30,
        availability: 15,
        response: 10,
        eligibility: 8,
      },
      explanation: 'Exact match',
    } as ScoredDonor;
    let root: TestRenderer.ReactTestRenderer;
    act(() => {
      root = TestRenderer.create(<ScoreBreakdown scored={scored} />);
    });
    const bars = root!.root.findAll(
      n =>
        n.props?.accessibilityRole === 'progressbar' &&
        typeof n.type === 'string',
    );
    expect(bars.length).toBe(5);
    expect(bars[0].props.accessibilityValue).toEqual({
      min: 0,
      max: 35,
      now: 35,
    });
  });

  it('switch row is one >=48dp switch target including its label', () => {
    const onValueChange = jest.fn();
    let root: TestRenderer.ReactTestRenderer;
    act(() => {
      root = TestRenderer.create(
        <SwitchRow
          label="Available to donate now"
          title="I am available to donate"
          value={false}
          onValueChange={onValueChange}
        />,
      );
    });
    const sw = root!.root.findAll(
      n => n.props?.accessibilityRole === 'switch',
    )[0];
    const flat = StyleSheet.flatten(
      typeof sw.props.style === 'function'
        ? sw.props.style({ pressed: false })
        : sw.props.style,
    );
    expect(flat.minHeight).toBeGreaterThanOrEqual(48);
    expect(sw.props.accessibilityState).toEqual({
      checked: false,
      disabled: false,
    });
    act(() => {
      sw.props.onPress();
    });
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it('RC-010 switch track colours meet 3:1 non-text contrast (SC 1.4.11)', () => {
    let root: TestRenderer.ReactTestRenderer;
    act(() => {
      root = TestRenderer.create(
        <SwitchRow
          label="Available"
          title="Available"
          value={false}
          onValueChange={() => {}}
        />,
      );
    });
    const sw = root!.root.findAll(n => n.props?.trackColor !== undefined)[0];
    const { false: off, true: on } = sw.props.trackColor;
    for (const track of [off, on]) {
      expect(contrast(track, colors.surface)).toBeGreaterThanOrEqual(3);
      expect(contrast(track, colors.paper)).toBeGreaterThanOrEqual(3);
      // White thumb against the track it sits on.
      expect(contrast(colors.white, track)).toBeGreaterThanOrEqual(3);
    }
  });

  it('RC-010 labelled badge/logo/score views are actually accessible', () => {
    let root: TestRenderer.ReactTestRenderer;
    act(() => {
      root = TestRenderer.create(
        <>
          <BrandMark />
          <BloodBadge group="B+" />
          <ScorePill score={98} />
        </>,
      );
    });
    for (const label of [
      'BloodBridge logo',
      'Blood group B+',
      'Match score 98 out of 100',
    ]) {
      const node = root!.root.findAll(
        n =>
          n.props?.accessibilityLabel === label && typeof n.type === 'string',
      )[0];
      expect(node).toBeDefined();
      expect(node.props.accessible).toBe(true);
    }
  });
});
