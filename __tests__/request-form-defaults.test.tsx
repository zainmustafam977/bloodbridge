jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import React from 'react';
import { Text, TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { AppProvider, useApp, type AppApi } from '../src/state/AppContext';
import { CreateRequestScreen } from '../src/screens/RequestFlowScreens';

const liveRoots: TestRenderer.ReactTestRenderer[] = [];
afterEach(() => {
  for (const r of liveRoots.splice(0)) {
    act(() => r.unmount());
  }
});

async function renderForm() {
  let captured: AppApi | null = null;
  function Capture() {
    captured = useApp();
    return null;
  }
  const navigation = { replace: jest.fn(), navigate: jest.fn() };
  let root: TestRenderer.ReactTestRenderer;
  await act(async () => {
    root = TestRenderer.create(
      <AppProvider>
        <Capture />
      </AppProvider>,
    );
  });
  for (let i = 0; i < 50 && !(captured as AppApi | null)?.hydrated; i++) {
    await act(async () => {});
  }
  await act(async () => {
    captured!.signInDemo();
  });
  // Real navigation order: the form mounts only after sign-in, so
  // profile-derived pre-fill reads the signed-in user.
  await act(async () => {
    root!.update(
      <AppProvider>
        <Capture />
        <CreateRequestScreen navigation={navigation as never} route={{} as never} />
      </AppProvider>,
    );
  });
  const fieldValue = (label: string) =>
    root!.root
      .findAllByType(TextInput)
      .find(n => n.props.accessibilityLabel === label)?.props.value;
  const selectedRadios = (prefix: string) =>
    root!.root
      .findAll(
        n =>
          n.props?.accessibilityRole === 'radio' &&
          String(n.props?.accessibilityLabel).startsWith(prefix),
      )
      .filter(n => n.props.accessibilityState?.selected)
      .map(n => n.props.accessibilityLabel);
  const text = () =>
    root!.root
      .findAllByType(Text)
      .map(t => String(t.props.children ?? ''))
      .join('\n');
  const press = async (label: string) => {
    const target = root!.root.findAll(
      n =>
        n.props?.accessibilityLabel === label &&
        typeof n.props?.onPress === 'function',
    )[0];
    await act(async () => {
      target.props.onPress();
    });
  };
  liveRoots.push(root!);
  return { root: root!, navigation, fieldValue, selectedRadios, text, press };
}

describe('RD-014 request form has no consequential pre-filled defaults', () => {
  it('units/patient/hospital/needed-by start empty; urgency/needed unchosen', async () => {
    const h = await renderForm();
    expect(h.fieldValue('Units needed')).toBe('');
    expect(h.fieldValue('Patient code (not full name)')).toBe('');
    expect(h.fieldValue('Hospital')).toBe('');
    expect(h.fieldValue('Needed by date (YYYY-MM-DD)')).toBe('');
    expect(h.fieldValue('Needed by time (HH:MM, 24-hour, your timezone)')).toBe(
      '',
    );
    expect(h.selectedRadios('Urgency:')).toEqual([]);
    expect(h.selectedRadios('Needed:')).toEqual([]);
    expect(h.selectedRadios('Blood group needed:')).toEqual([]);
  });

  it('only profile-derived city/area/contact are pre-filled (own profile)', async () => {
    const h = await renderForm();
    // Demo profile values — the signed-in user's own profile, not
    // invented request facts.
    expect(h.fieldValue('City')).toBe('Lahore');
    expect(h.fieldValue('Area')).toBe('Johar Town');
    expect(h.fieldValue('Contact person')).toBe('Demo Requester');
  });

  it('choosing only a blood group still blocks with explicit errors', async () => {
    const h = await renderForm();
    await h.press('Blood group needed: B+');
    await h.press('Find smart matches');
    expect(h.navigation.replace).not.toHaveBeenCalled();
    const text = h.text();
    expect(text).toMatch(/urgency explicitly/i);
    expect(text).toMatch(/Units must be between 1 and 10/);
    expect(text).toMatch(/Patient name or code is required/);
    expect(text).toMatch(/Hospital name is required/);
    expect(text).toMatch(/needed-by date/i);
  });
});
