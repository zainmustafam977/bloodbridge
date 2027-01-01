# BloodBridge — References, Success Criteria, Originality Status

Recorded 2027-01-01 (BB-031). Rule for this file: **only sources
already cited in the proposal/README are listed; nothing is added,
and nothing is presented as verified that was not checked.**

## References (as cited in proposal p.16)
| # | Source as cited | Used for | Date status | Verification status |
|---|---|---|---|---|
| 1 | World Health Organization, FAQs: Safe Blood Donations — `https://cdn.who.int/media/docs/default-source/searo/blt/faqs-blood-donations_who.pdf` | Eligibility / donation-frequency guidance (proposal §6 paraphrase) | No publication date in proposal; accessed/verified 2027-01-01 (RC-016) | **Verified 2027-01-01** — fetched and pinpoint-checked, see RC-016 section below |
| 2 | Punjab Blood Transfusion Authority, Blood Safety Tips — `https://pbta.gop.pk/blood-safety-tips/` | Donor eligibility and donation intervals | No publication date in proposal; accessed/verified 2027-01-01 (RC-016) | **Verified 2027-01-01** — fetched and pinpoint-checked, see RC-016 section below |
| 3 | "Standard red-blood-cell compatibility chart (ABO/Rh): O- universal red-cell donor, AB+ universal red-cell recipient" | Compatibility logic (§8) | Undated | **Uncited** — no named source in proposal; chart correctness is instead pinned by exhaustive 64-combination unit tests, which verify the code against the chart as implemented, not against an external authority |

Known gaps: WHO/PBTA access dates and pinpoints were closed by
RC-016 (section below, accessed 2027-01-01 — not backfilled). Still
open: no named compatibility-chart source (reference 3), and the
existing-systems comparison (proposal §4) names no examined system
and should be labelled illustrative or sourced with dated examples.

Weights note: score weights 35/30/15/12/8 are **chosen design
constants** (rationale: compatibility first, distance second, O-
preservation), not evidence-derived values; no source is claimed
for them.

## RC-016 source verification (accessed 2027-01-01)

Both cited sources were fetched and read on **2027-01-01**; the
pinpoints below are what the live documents actually say. Access date
is the verification date — no earlier date is backfilled. Neither
document shows a publication/last-updated date on the fetched copy,
so none is claimed.

### 1. WHO — FAQs: Safe Blood Donations (PDF, cdn.who.int)

Fetched in full (160 lines of extracted text). Relevant pinpoints:

- "WHO CAN GIVE BLOOD AND HOW OFTEN": donor-selection criteria vary
  by country; eligible age commonly 17–65 (some countries 16, upper
  limit beyond 65); healthy adults can give regularly, at least twice
  a year; local blood service sets frequency. **No fixed day-count
  interval is given.**
- "WHAT HAPPENS WHEN I GIVE BLOOD": medical-history/health/lifestyle
  questions, brief examination (pulse, blood pressure, minimum
  weight), fingertip haemoglobin check; eligibility decided by the
  blood service.
- "WHO SHOULD NOT GIVE BLOOD": unwell, anaemic, pregnant/recently
  pregnant/breastfeeding, certain conditions/medications, recent
  transfusion-transmissible infection risk, etc.
- The PDF also carries a SARS-CoV-2 vaccination section referencing
  WHO interim guidance dated 17 February 2021 — the document is not
  brand-new; treat it as general guidance, not a current protocol.

### 2. PBTA — Punjab Blood Transfusion Authority, Blood Safety Tips

Note the expansion: **Punjab** Blood Transfusion Authority
(pbta.gop.pk, Lahore), not a national "Pakistan" authority.
Fetched in full (190 lines). Relevant pinpoints — including internal
inconsistencies on the page itself, recorded honestly:

- "Eligibility Requirements": donors must be in good health, at least
  18 years old, at least 110 lbs; donation-frequency table: whole
  blood every 56 days, platelets every 7 days, plasma every 28 days,
  double red cells every 112 days.
- "Donor Criteria" (same page): age 16–60, weight at least 45 kg,
  haemoglobin at least 12.5 g/dl, no infection symptoms for 1 week,
  no fever in last 3 weeks. **This conflicts with the 18-years /
  110-lbs (~50 kg) figures directly above it on the same page.**
- "Donation Intervals" (same page): whole blood → whole blood
  **12 weeks** (84 days), which conflicts with the 56-day frequency
  table above it.
- Screening list: Hepatitis B, Hepatitis C, HIV, Syphilis, Malaria.

### What this means for BloodBridge (honest mapping)

- The app's only eligibility rule is a configurable cooldown,
  default **90 days** (`settings.cooldownDays`), derived from last
  donation date. 90 days is **more conservative than every interval
  above** (WHO gives no day count; PBTA page says 56 days in one
  table and 84 days in another), so the default never marks a donor
  eligible earlier than either source suggests. It is a chosen
  design constant, not a figure quoted from WHO/PBTA — do not cite
  either source as the origin of "90".
- The app does **not** implement age, weight, haemoglobin, health or
  deferral screening, and must not claim WHO/PBTA eligibility
  compliance. Real eligibility is decided by the blood service at
  donation (both sources say so); the app only ranks/flags by
  cooldown and availability.
- Proposal wording that paraphrases WHO/PBTA should carry these
  pinpoints + "accessed 2027-01-01" and should not repeat the PBTA
  page's conflicting figures without noting the conflict.
- Compatibility chart (reference 3) remains uncited externally;
  correctness rests on the exhaustive 64-combination tests, as
  already recorded. Weights 35/30/15/12/8 remain chosen design
  constants with no source claimed.

## Success criteria (proposal §15/§18) — measurable form + status
| Criterion (source) | Measurable form | Status at 2027-01-01 |
|---|---|---|
| Request creation under one minute (§15 usability, §18) | Timed first-time-user run creating B+ critical request, recorded with date/device | **Unmeasured** — no timed run recorded; do not claim met |
| Correct compatibility filtering in all test cases (§18) | All 64 donor→patient combinations pass vs chart | **Met** — Jest matching suite |
| Ranked results with visible score reasons (§18) | Demo ranks 98/75/72 with breakdown + explanations shown | **Met in code/tests**; on-device visual confirmation pending (RD-033) |
| Contact privacy enforced in every flow (§18) | Phone hidden pre-acceptance, shown post-acceptance, hidden on closure, in tests | **Met at app-logic level** (BB-004); not a data boundary (ADR-0005) — wording must stay scoped |
| Functional flow: create→notify→accept/decline→reveal→count→close (§15) | Automated lifecycle/reducer tests + viva walkthrough | **Met in tests**; device walkthrough pending (RD-033) |
| Validation: empty/invalid/zero/past inputs error clearly (§15) | Validation unit tests | **Met in tests** for covered validators |
| Device testing: emulator + physical device, screen sizes, offline (§15) | Recorded runs per device | **Partial** — emulator build/install recorded (BB-029), Home confirmation pending (RD-033); physical-device and offline runs not recorded |

## Originality-check status (honest)
- **No plagiarism/AI-detection check has been performed** on the
  proposal or README, and no detector report exists in this repo.
- No "plagiarism-free / AI-free" guarantee is claimed anywhere; a
  detector score would only ever be one tool's estimate on a date,
  never proof of authorship.
- Nothing has been uploaded to any external detector. Running one
  combined scan (proposal text + README) requires the user's
  explicit permission naming the tool and file first; if run, file
  the dated report beside this note and record tool + date + scope.
- Template attribution: `android/` and `ios/` are React Native CLI
  template projects (see ARCHITECTURE layers); authored code is
  `App.tsx`, `src/`, `__tests__/`, `docs/`, `scripts/`. No LICENSE
  file exists in the repo root yet — adding one is a user decision
  (public repo), not done here.
