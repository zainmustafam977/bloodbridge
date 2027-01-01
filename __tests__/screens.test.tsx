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
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { AppProvider, useApp, type AppApi } from '../src/state/AppContext';
import {
  SignInScreen,
  SignUpScreen,
  WelcomeScreen,
} from '../src/screens/AuthScreens';
import { DonorDetailsScreen, DonorsScreen } from '../src/screens/DonorScreens';
import { HomeScreen } from '../src/screens/HomeScreen';
import {
  AboutSafetyScreen,
  CompatibilityChartScreen,
  HistoryScreen,
  NotificationsScreen,
  ProfileScreen,
  SettingsScreen,
} from '../src/screens/ProfileScreens';
import {
  CreateRequestScreen,
  SmartMatchesScreen,
} from '../src/screens/RequestFlowScreens';
import {
  IncomingRequestsScreen,
  RequestsScreen,
} from '../src/screens/RequestScreens';

// RC-003: hydration resolves on microtasks (mocked storage); flush
// until it lands instead of sleeping a fixed duration.
async function flushUntilHydrated(
  get: () => { hydrated: boolean } | null,
): Promise<void> {
  for (let i = 0; i < 50 && !get()?.hydrated; i++) {
    await act(async () => {});
  }
  if (!get()?.hydrated) {
    throw new Error('hydration did not complete');
  }
}

function mockNavigation() {
  return {
    navigate: jest.fn(),
    replace: jest.fn(),
    goBack: jest.fn(),
    setOptions: jest.fn(),
    addListener: jest.fn(() => () => {}),
  };
}

interface Harness {
  root: TestRenderer.ReactTestRenderer;
  api: () => AppApi;
  text: () => string;
  press: (label: string) => Promise<void>;
  unmount: () => void;
}

const liveRoots: TestRenderer.ReactTestRenderer[] = [];

async function renderScreen(
  node: React.ReactNode,
  signIn = true,
): Promise<Harness> {
  let captured: AppApi | null = null;
  function Capture() {
    captured = useApp();
    return null;
  }
  let root: TestRenderer.ReactTestRenderer;
  await act(async () => {
    root = TestRenderer.create(
      <AppProvider>
        <Capture />
        {node}
      </AppProvider>,
    );
  });
  await flushUntilHydrated(() => captured);
  if (signIn) {
    await act(async () => {
      captured!.signInDemo();
    });
  }
  const text = () =>
    root!.root
      .findAllByType(Text)
      .map(t => {
        const collect = (v: unknown): string =>
          Array.isArray(v)
            ? v.map(collect).join('')
            : v === null || v === undefined
            ? ''
            : String(v);
        return collect(t.props.children);
      })
      .join('\n');
  const press = async (label: string) => {
    const target = root!.root.findAll(
      n =>
        n.props?.accessibilityLabel === label &&
        typeof n.props?.onPress === 'function',
    )[0];
    if (!target) {
      throw new Error(`No pressable with label "${label}". Text:\n${text()}`);
    }
    await act(async () => {
      target.props.onPress();
    });
  };
  liveRoots.push(root!);
  return {
    root: root!,
    api: () => captured!,
    text,
    press,
    unmount: () => act(() => root!.unmount()),
  };
}

describe('RB-025 screen tests', () => {
  beforeEach(() => {
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    // Always unmount: provider interval / notification timer must not
    // leak into teardown (RB-004 flake class).
    while (liveRoots.length > 0) {
      const root = liveRoots.pop()!;
      act(() => root.unmount());
    }
    jest.restoreAllMocks();
  });

  it('Welcome renders honest demo labelling and navigates to Sign in', async () => {
    const navigation = mockNavigation();
    const h = await renderScreen(
      <WelcomeScreen navigation={navigation as never} route={{} as never} />,
      false,
    );
    expect(h.text()).toContain('BloodBridge');
    expect(h.text()).toMatch(/seeded fictional donors/i);
    expect(h.text()).toMatch(/Phone numbers appear only after a donor accepts/);
    await h.press('Sign in');
    expect(navigation.navigate).toHaveBeenCalledWith('SignIn');
    await h.press('Continue as demo requester');
    expect(h.api().state.user?.id).toBe('demo-user');
    h.unmount();
  });

  it('Sign in / Sign up render their forms', async () => {
    const navigation = mockNavigation();
    const signIn = await renderScreen(
      <SignInScreen navigation={navigation as never} route={{} as never} />,
      false,
    );
    expect(signIn.text()).toMatch(/sign in/i);
    signIn.unmount();
    const signUp = await renderScreen(
      <SignUpScreen navigation={navigation as never} route={{} as never} />,
      false,
    );
    expect(signUp.text()).toMatch(/I am joining as/);
    expect(signUp.text()).toMatch(/never shown publicly/);
    signUp.unmount();
  });

  it('Home renders for the demo user with availability control', async () => {
    const navigation = mockNavigation();
    const h = await renderScreen(
      <HomeScreen navigation={navigation as never} route={{} as never} />,
    );
    expect(h.text()).toMatch(/Assalam-o-Alaikum, Demo/);
    expect(h.text()).toMatch(/available to donate/i);
    h.unmount();
  });

  it('Donors list shows seeded donors without phone numbers; search filters', async () => {
    const navigation = mockNavigation();
    const h = await renderScreen(
      <DonorsScreen navigation={navigation as never} route={{} as never} />,
    );
    expect(h.text()).toContain('Amina Tariq');
    expect(h.text()).not.toMatch(/0300-\d{7}/);
    const search = h.root.root.findAll(
      n => n.props?.accessibilityLabel === 'Search donors',
    )[0];
    await act(async () => {
      search.props.onChangeText('Amina');
    });
    expect(h.text()).toContain('Amina Tariq');
    expect(h.text()).not.toContain('Bilal Ahmed');
    h.unmount();
  });

  it('Donor details keeps the phone protected before acceptance', async () => {
    const navigation = mockNavigation();
    const h = await renderScreen(
      <DonorDetailsScreen
        navigation={navigation as never}
        route={{ params: { donorId: 'donor-amina' } } as never}
      />,
    );
    expect(h.text()).toContain('Amina Tariq');
    expect(h.text()).toMatch(/Phone number protected/);
    expect(h.text()).not.toMatch(/0300-\d{7}/);
    h.unmount();
  });

  it('Create request requires an explicit blood group before submitting', async () => {
    const navigation = mockNavigation();
    const h = await renderScreen(
      <CreateRequestScreen
        navigation={navigation as never}
        route={{} as never}
      />,
    );
    expect(h.text()).toContain('I need blood');
    const before = h.api().state.requests.length;
    await h.press('Find smart matches');
    expect(h.text()).toMatch(/blood group.*explicitly/i);
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(h.api().state.requests).toHaveLength(before);
    h.unmount();
  });

  it('Smart matches ranks donors for a seeded request', async () => {
    const navigation = mockNavigation();
    const h = await renderScreen(
      <SmartMatchesScreen
        navigation={navigation as never}
        route={{ params: { requestId: 'req-seed-one' } } as never}
      />,
    );
    // Ranked donor rows with scores, and no phone numbers pre-acceptance.
    expect(h.text()).toMatch(/match|score/i);
    expect(h.text()).not.toMatch(/0300-\d{7}/);
    const { matches } = h.api().rankMatches('req-seed-one', 100);
    expect(matches.length).toBeGreaterThan(0);
    expect(h.text()).toContain(matches[0].donor.name);
    h.unmount();
  });

  it('Requests, Incoming, History, Profile, Notifications render', async () => {
    const navigation = mockNavigation();
    const cases: Array<[React.ReactNode, RegExp]> = [
      [
        <RequestsScreen
          key="r"
          navigation={navigation as never}
          route={{} as never}
        />,
        /request/i,
      ],
      [
        <IncomingRequestsScreen
          key="i"
          navigation={navigation as never}
          route={{} as never}
        />,
        /incoming/i,
      ],
      [<HistoryScreen key="h" />, /history|donation/i],
      [
        <ProfileScreen
          key="p"
          navigation={navigation as never}
          route={{} as never}
        />,
        /Demo Requester|profile/i,
      ],
      [
        <NotificationsScreen
          key="n"
          navigation={navigation as never}
          route={{} as never}
        />,
        /notification/i,
      ],
    ];
    for (const [node, pattern] of cases) {
      const h = await renderScreen(node);
      expect(h.text()).toMatch(pattern);
      h.unmount();
    }
  });

  it('Settings shows diagnostics session and export; About/Compatibility render', async () => {
    const h = await renderScreen(<SettingsScreen />);
    expect(h.text()).toMatch(/Diagnostics/);
    expect(h.text()).toMatch(/Session s-/);
    expect(h.text()).toMatch(/Export my data/);
    h.unmount();

    const about = await renderScreen(<AboutSafetyScreen />);
    expect(about.text()).toMatch(/demo|screening/i);
    about.unmount();

    const chart = await renderScreen(<CompatibilityChartScreen />);
    expect(chart.text()).toMatch(/B\+|compatibility/i);
    chart.unmount();
  });
});
