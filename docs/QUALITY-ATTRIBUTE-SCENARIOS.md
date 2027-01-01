# BloodBridge — Quality Attribute Scenarios

Recorded 2027-01-01 (BB-023); rewritten 2027-01-01 (RC-023) in the
classic six-part form — **Source, Stimulus, Environment, Artifact,
Response, Response measure** — with a numeric measure in every
scenario. **Measure status is honest:** "Verified" = automated test or
recorded run exists; "Partially verified" = part tested, part
owner-acceptance; "Target, unmeasured" = no measurement has been
taken and none is claimed. Current test counts live in
`docs/FIX-TRACKING-4-2027-01-01.md`, not here. No timing figures are
invented.

Priority order for this app: (1) matching correctness, (2) contact
privacy, (3) recovery from bad state, (4) offline demo reliability,
(5) usability speed, (6) accessibility.

## QA-1 Matching correctness (correctness/safety)

| Part | Scenario |
|---|---|
| Source | Requester (demo user) |
| Stimulus | Creates the canonical B+ request: 2 units, critical urgency (ADR-0000) |
| Environment | Normal operation, seeded 19-donor demo data, DEMO_MODE on |
| Artifact | Matching engine (`src/domain/matching.ts`) + request creation (`src/state/requestActions.ts`) |
| Response | Hard filters remove incompatible / unavailable / in-cooldown / declined / committed / out-of-radius donors with on-screen reasons; survivors ranked by weights 35/30/15/12/8; top 10 notified (critical; 5 if not critical) |
| Response measure | Rank 1 exact B+ donor scores **98**, rank 2 O+ **75**, rank 3 new O- **72** (O- preserved, not ranked first); all **64/64** donor→patient blood-group combinations match the compatibility chart; score components sum to the displayed total (max 100) |

Status: **Verified** — Jest matching suite pins 98/75/72 and the
64-combination chart.

## QA-2 Contact privacy (privacy)

| Part | Scenario |
|---|---|
| Source | Requester viewing matches; then an accepted donor; then request closure |
| Stimulus | Views matches before acceptance → donor accepts that request → request fulfils/cancels/expires |
| Environment | Normal operation, fictional seeded numbers (`0300-00000xx`) |
| Artifact | `canRevealContact(response, request)` predicate + request-detail rendering |
| Response | Phone hidden before acceptance, shown only to the requester after that donor accepts that specific request, hidden again on closure |
| Response measure | **0** phone numbers rendered in search/profile/matches before acceptance; exactly **1** number (the accepted donor's) visible to the requester while the request is open; **0** visible again after closure; predicate false→true→false across the three states |

Status: **Verified at app-logic level** — lifecycle tests. Not a data
boundary in this build (ADR-0005); the production measure (server-side
withholding, 0 numbers in any client payload before acceptance) is
currently unmet by design and is a production blocker (RISKS R-01).

## QA-3 Offline operation (availability)

| Part | Scenario |
|---|---|
| Source | Demo user on one phone |
| Stimulus | Full flow with no network: create → match → accept → arrive → donate → fulfilled, then app restart |
| Environment | Airplane mode / no connectivity, single device |
| Artifact | Whole app (local-first state + AsyncStorage persistence) |
| Response | Every step completes locally; state persists across restart; no step waits on a network call |
| Response measure | **6/6** flow steps completable offline; **0** network calls in the flow; **0** INTERNET permission in the release manifest; persisted state identical after restart (hydration validation passes) |

Status: **Partially verified** — no network code and no release
INTERNET permission are source/manifest-verified, local persistence
tests pass; the on-device airplane-mode run is owner acceptance
(RD-033), not yet recorded.

## QA-4 Recovery from corrupt/incompatible stored state (reliability)

| Part | Scenario |
|---|---|
| Source | Stored payload (corrupt JSON, wrong shape, future schemaVersion, oversized import) or a failing save |
| Stimulus | App launch hydrates the bad payload; or a mutation triggers a save that fails; or a render throws |
| Environment | Fault condition, single device |
| Artifact | `parsePersistedState` validation + provider banner + error boundary |
| Response | Payload refused safely: fresh seeded demo shown, stored payload **not** overwritten and autosave blocked until explicit user action, banner explains; save failure shows banner with retry; render crash shows error boundary with reset |
| Response measure | **0** white screens; **0** silent overwrites of a refused payload; **1** explicit user action returns to a usable signed-out demo; import payloads over **2,000,000** chars or collections over their caps (donors/requests/notifications 1,000; responses/donations 5,000) refused whole with **0** partial application |

Status: **Verified** — persistence/provider/error-boundary/import
tests. RTO/RPO framing: ARCHITECTURE § Availability (RC-021).

## QA-5 Zero matches at maximum radius (usability under failure)

| Part | Scenario |
|---|---|
| Source | Requester |
| Stimulus | Request whose group/radius yields no eligible donors, widened through all radius levels (5 → 15 → 40 → **100 km** max) |
| Environment | Normal operation, seeded data |
| Artifact | Radius escalation (`RADIUS_LEVELS`) + Smart Matches empty state |
| Response | Empty state explains filtering reasons with hidden-donor counts and offers widen/edit actions instead of a blank list; widen disabled/hidden at max radius or on a closed request; a refusal (e.g. signed out) never claims "no additional donors" |
| Response measure | **0** crashes/blank lists at 0 matches; hidden-donor reason counts sum to the filtered-out donor count; widen action present at radius levels 1–3, absent at level 4 (100 km); notification fan-out stays within **5** (normal) / **10** (critical) per creation |

Status: **Partially verified** — radius escalation, closed-request and
refusal-copy behaviour unit-tested; exact empty-state rendering on
device is owner acceptance (RD-033).

## QA-6 Time to create a critical request (usability)

| Part | Scenario |
|---|---|
| Source | First-time demo user |
| Stimulus | Creates the B+ critical demo request from Home |
| Environment | Normal operation, no account/backend steps in the way; consequential fields start empty by design (RD-014), only profile city/area/contact pre-fill |
| Artifact | Home → Create request → Smart Matches flow |
| Response | "I need blood" dominant action, explicit blood-group/urgency/units/patient/hospital/needed-by entry, Find smart matches reachable directly |
| Response measure | Proposal target: request created and matches shown in **< 60 seconds** end to end for a first-time user |

Status: **Target, unmeasured** — no timed run has been recorded; see
`docs/REFERENCES-AND-SUCCESS-CRITERIA.md`. Do not claim met. Timing it
is part of owner acceptance (RD-033).

## QA-7 Accessibility (accessibility)

| Part | Scenario |
|---|---|
| Source | TalkBack user; large-text user |
| Stimulus | Navigates Home → Create → Matches; enables large font |
| Environment | Android accessibility services on device |
| Artifact | Screens/components (`src/screens/*`, `src/components/*`, `src/theme.ts`) |
| Response | Interactive elements expose role/label/state; form errors announced via live region; colour is never the sole signal (badges carry text) |
| Response measure | Touch targets **≥ 48dp**; text-token contrast **≥ 4.5:1** (audit-computed: placeholder 6.15:1, amber badge text 5.34:1 on amberSoft (RB-028)); non-text control contrast **≥ 3:1** (Switch off-track 3.77:1 on white, RC-010); **0** inert accessibilityLabels (RC-010) |

Status: **Partially verified** — source-level measures above are
test/audit-asserted (`__tests__/a11y.test.tsx`); TalkBack order and
large-font layout on device remain owner acceptance (RD-033), not
claimed.

## QA-8 Performance with seeded donor list (performance)

| Part | Scenario |
|---|---|
| Source | Demo user |
| Stimulus | Opens Donors tab / Smart Matches with the 19-donor seed; types in donor search |
| Environment | Normal operation, demo scale (19 donors); budgets in `docs/PERFORMANCE.md` |
| Artifact | Virtualised lists (FlatList/SectionList, memoised rows) + slice selectors (RC-011) |
| Response | List renders without jank blocking interaction; search typing not blocked by filtering (`useDeferredValue`); a settings-only change does not re-render user-slice subscribers |
| Response measure | Budgets (RC-029, `docs/PERFORMANCE.md`): production JS bundle **≤ 3.2 MiB** (current measured value recorded there, not duplicated here); cold start target **< 2 s** to interactive on a mid-range Android release build; **0** dropped-frame claim at 500 synthetic donors until that test exists |

Status: **Partially verified / target** — bundle size is measured and
budgeted in PERFORMANCE.md; list virtualisation, memoised rows and
selector isolation are test-asserted; frame time and cold start are
**unmeasured** (owner device, RD-033) and no performance claim beyond
the bundle is made until measured.
