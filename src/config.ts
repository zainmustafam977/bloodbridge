/**
 * BB-017: explicit demo-mode gate.
 *
 * This semester build is a demo: authentication is simulated (any
 * well-formed email/password signs in, passwords are never stored),
 * donors are seeded and fictional, and donor responses/notifications
 * are simulated in-app. All of that is allowed ONLY while DEMO_MODE
 * is true, and the UI labels it visibly (DEMO_MODE_LABEL strip).
 *
 * Fail-closed rule: if DEMO_MODE is set to false, the simulated
 * sign-in/sign-up entry points refuse to create a session (see
 * AppContext) instead of silently failing open. Flipping this flag
 * alone does NOT make the app production-ready: production requires
 * real server-verified authentication (e.g. OTP/OAuth with server-side
 * session tokens), verified donor identity, server-side contact
 * withholding, and encrypted storage — see README "Limitations".
 */
export const DEMO_MODE = true;

export const DEMO_MODE_LABEL =
  'Demo mode · Simulated account · Fictional donors';
