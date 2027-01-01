import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { PrimaryButton, SecondaryButton } from '../src/components/ui';

describe('BB-002 action buttons honour disabled/processing state', () => {
  it('disabled primary button cannot be pressed and reports a11y state', () => {
    const onPress = jest.fn();
    let root: TestRenderer.ReactTestRenderer;
    act(() => {
      root = TestRenderer.create(
        <PrimaryButton label="Mark donated" onPress={onPress} disabled />,
      );
    });
    const pressable = root!.root.findAll(
      n => n.props?.accessibilityRole === 'button',
    )[0];
    expect(pressable.props.disabled).toBe(true);
    expect(pressable.props.accessibilityState).toEqual({ disabled: true });
  });

  it('loading primary button is disabled (processing)', () => {
    let root: TestRenderer.ReactTestRenderer;
    act(() => {
      root = TestRenderer.create(
        <PrimaryButton label="Saving" onPress={() => {}} loading />,
      );
    });
    expect(
      root!.root.findAll(n => n.props?.accessibilityRole === 'button')[0].props
        .disabled,
    ).toBe(true);
  });

  it('disabled secondary button cannot be pressed and reports a11y state', () => {
    const onPress = jest.fn();
    let root: TestRenderer.ReactTestRenderer;
    act(() => {
      root = TestRenderer.create(
        <SecondaryButton label="Decline" onPress={onPress} disabled danger />,
      );
    });
    const pressable = root!.root.findAll(
      n => n.props?.accessibilityRole === 'button',
    )[0];
    expect(pressable.props.disabled).toBe(true);
    expect(pressable.props.accessibilityState).toEqual({ disabled: true });
  });

  it('enabled buttons are not disabled', () => {
    let root: TestRenderer.ReactTestRenderer;
    act(() => {
      root = TestRenderer.create(
        <>
          <PrimaryButton label="Accept" onPress={() => {}} />
          <SecondaryButton label="Decline" onPress={() => {}} />
        </>,
      );
    });
    const pressables = root!.root.findAll(
      n =>
        n.props?.accessibilityRole === 'button' &&
        ['Accept', 'Decline'].includes(n.props?.accessibilityLabel),
    );
    expect(pressables.length).toBeGreaterThanOrEqual(2);
    for (const p of pressables) {
      expect(p.props.disabled).toBeFalsy();
    }
  });
});
