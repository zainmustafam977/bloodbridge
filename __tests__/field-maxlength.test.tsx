import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { TextInput } from 'react-native';
import { Field } from '../src/components/ui';

describe('BB-018 text inputs are length-bounded', () => {
  it('Field applies a default maxLength when none is given', async () => {
    let root: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(<Field label="Notes" value="" />);
    });
    const input = root!.root.findByType(TextInput);
    expect(input.props.maxLength).toBe(500);
  });

  it('Field respects an explicit tighter maxLength', async () => {
    let root: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(
        <Field label="Mobile number" value="" maxLength={20} />,
      );
    });
    const input = root!.root.findByType(TextInput);
    expect(input.props.maxLength).toBe(20);
  });
});
