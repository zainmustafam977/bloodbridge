import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Welcome: undefined;
  SignIn: undefined;
  SignUp: undefined;
  Main: undefined;
  CreateRequest: undefined;
  SmartMatches: { requestId: string };
  DonorDetails: { donorId: string; requestId?: string };
  RequestDetails: { requestId: string };
  IncomingRequests: undefined;
  Notifications: undefined;
  CompatibilityChart: undefined;
  AboutSafety: undefined;
  Settings: undefined;
};

export type TabParamList = {
  Home: undefined;
  Requests: undefined;
  Donors: undefined;
  History: undefined;
  Profile: undefined;
};

/**
 * Typed screen props (BB-033): every screen declares its route here, so a
 * wrong route name or missing param is a compile error, not a runtime one.
 * Tab screens get the composite type so they can navigate to root-stack
 * routes (CreateRequest, RequestDetails, ...) with full type checking —
 * no `navigation: any`, no untyped getParent() hops.
 */
export type RootScreenProps<RouteName extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, RouteName>;

export type TabScreenProps<RouteName extends keyof TabParamList> =
  CompositeScreenProps<
    BottomTabScreenProps<TabParamList, RouteName>,
    NativeStackScreenProps<RootStackParamList>
  >;
