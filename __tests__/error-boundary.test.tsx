import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { clearLogEntries, getLogEntries } from '../src/observability/logger';

function Boom({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('render exploded for phone 0300-1234567');
  }
  return <Text>Recovered content</Text>;
}

function allText(root: TestRenderer.ReactTestRenderer): string {
  return root.root
    .findAll(n => typeof n.props?.children === 'string')
    .map(n => n.props.children as string)
    .join(' ');
}

function press(root: TestRenderer.ReactTestRenderer, label: string) {
  const node = root.root.findAll(n => n.props?.accessibilityLabel === label)[0];
  expect(node).toBeDefined();
  return act(async () => {
    await node.props.onPress();
  });
}

describe('BB-009 top-level error boundary with reset-demo recovery', () => {
  beforeEach(() => {
    clearLogEntries();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'info').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows a recovery screen instead of white-screening, logs without PII', async () => {
    let root: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(
        <ErrorBoundary onResetDemo={async () => {}}>
          <Boom shouldThrow />
        </ErrorBoundary>,
      );
    });
    expect(allText(root!)).toMatch(/something went wrong/i);
    expect(allText(root!)).toMatch(/demo/i);
    const entries = getLogEntries();
    expect(entries.some(e => e.event === 'render_error')).toBe(true);
    expect(JSON.stringify(entries)).not.toContain('0300-1234567');
  });

  it('Try again re-renders children once the fault is gone', async () => {
    let shouldThrow = true;
    function Wrapper() {
      return <Boom shouldThrow={shouldThrow} />;
    }
    let root: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(
        <ErrorBoundary onResetDemo={async () => {}}>
          <Wrapper />
        </ErrorBoundary>,
      );
    });
    expect(allText(root!)).toMatch(/something went wrong/i);
    shouldThrow = false;
    await press(root!, 'Try again');
    expect(allText(root!)).toContain('Recovered content');
  });

  it('Reset demo data runs the reset handler and recovers', async () => {
    let shouldThrow = true;
    const onResetDemo = jest.fn(async () => {
      shouldThrow = false;
    });
    function Wrapper() {
      return <Boom shouldThrow={shouldThrow} />;
    }
    let root: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(
        <ErrorBoundary onResetDemo={onResetDemo}>
          <Wrapper />
        </ErrorBoundary>,
      );
    });
    await press(root!, 'Reset demo data');
    expect(onResetDemo).toHaveBeenCalledTimes(1);
    expect(allText(root!)).toContain('Recovered content');
  });

  it('failed reset keeps the recovery screen and says so', async () => {
    const onResetDemo = jest.fn(async () => {
      throw new Error('storage stuck');
    });
    let root: TestRenderer.ReactTestRenderer;
    await act(async () => {
      root = TestRenderer.create(
        <ErrorBoundary onResetDemo={onResetDemo}>
          <Boom shouldThrow />
        </ErrorBoundary>,
      );
    });
    await press(root!, 'Reset demo data');
    expect(allText(root!)).toMatch(/something went wrong/i);
    expect(allText(root!)).toMatch(/reset did not complete/i);
    expect(getLogEntries().some(e => e.event === 'demo_reset_failed')).toBe(
      true,
    );
  });
});
