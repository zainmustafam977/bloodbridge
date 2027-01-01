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
