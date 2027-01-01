# BloodBridge — Risk Register

Recorded 2027-01-01 (BB-022); restructured 2027-01-01 (RC-020):
**issues** (already true today) separated from **risks** (uncertain
future events), exposure ranking added, and a QA-evidence column links
each entry to `docs/QUALITY-ATTRIBUTE-SCENARIOS.md` or the test suite.
Scope: semester demo build. Severity = impact if the risk materialises
**in the stated scope**; production severity is noted where it differs
and production blockers are flagged explicitly — a low demo exposure
must never be read as "safe to ship". Likelihood is qualitative
judgement, not measured probability. Owner = who can act. Current
test counts live in `docs/FIX-TRACKING-4-2027-01-01.md`, not here.

## Exposure scoring (RC-020)

Exposure = demo severity score × likelihood score, used only to rank
attention inside this demo programme:

- Severity score: Low = 1, Medium = 3, High = 5 (demo/grading scope).
- Likelihood score: Very low (fixed/guarded) = 1, Low = 2, Medium = 3,
  High = 4, Certain = 5.
- Issues are not exposure-scored: they are already happening, so they
  are priority-ordered instead. Production severity is a separate
  gate, not folded into the demo number.

## Issues — already true today (fix or accept explicitly)

| ID | Issue | Impact today | QA / evidence | Action + owner |
|---|---|---|---|---|
| I-01 (was R-07) | Fresh GitHub clone cannot build Android: 12 binary files missing from the public repo | High (submission): instructor clone fails | No QA scenario; CI android job will be honestly red on such a clone (RUNBOOK §6) | Blocked on Baba's explicit push approval (round-4 tracking, RD-031): add 12 files, verify fresh-clone `assembleDebug`. Binaries present locally/in zip. Owner: User (approval) |
| I-02 (was R-13) | Instructor name unconfirmed on proposal title page | Medium (grading): wrong name on submission | No QA scenario; flagged "subject to confirmation" everywhere, never asserted | Blocked on Baba confirming the name + editable source (RD-032; repo addendum RD-024 does not update the PDF), then regenerate proposal/README. Owner: Baba |
| I-03 (split from R-08) | Emulator Home-screen confirmation, screenshots, TalkBack/large-font and cold-start proof not yet recorded | Medium (grading): acceptance evidence incomplete | QA-3, QA-6, QA-7, QA-8 all carry an owner-acceptance remainder | Blocked owner-side on the Windows machine (RD-033): complete acceptance + screenshots before submission. Owner: Student |

## Risks — uncertain future events, ranked by demo exposure

| Rank | ID | Risk | Cause | Severity (demo / production) | Likelihood | Exposure | Mitigation in place | QA / evidence | Trigger / residual action | Owner |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | R-08 | Instructor runs the demo and it fails on their machine | Windows/JDK/SDK/emulator variance (SDK 37 requirement) | High (grading) / n/a | Medium (3) | 5×3 = **15** | README Windows steps + log watcher; Gradle BUILD SUCCESSFUL twice recorded; CI toolchain explicit (RC-013) | QA-3 (offline flow); RUNBOOK §1/§6 | Complete I-03 acceptance before submission; pre-built debug APK fallback | Student |
| 2= | R-03 | User treats app as medical authority / supply guarantee | Emergency context, over-trust | Medium / High | Medium (3) | 3×3 = **9** | Disclaimer in proposal/README/app; no supply guarantee; hospital screening final | QA-1 (correctness framing); REFERENCES doc | Any production claim → medical governance + legal review first. **Production blocker** | Student |
| 2= | R-04 | Entered personal/patient data read by next user of shared device | Plaintext AsyncStorage (ADR-0003) | Medium / High | Medium (3) | 3×3 = **9** | Sign-out isolation + Delete my data; log buffer cleared on sign-out/delete (RC-004); `allowBackup=false`; demo-details warning | QA-2, QA-4; sign-out-isolation tests | Real data use → encrypted/server storage required. **Production blocker** | Student |
| 2= | R-11 | Wrong cooldown setting misstates eligibility | User-editable cooldown (ADR-0006) | Medium / High | Medium (3) | 3×3 = **9** | Default 90 days (chosen constant, RC-016); disclaimer; hospital screening final | QA-1; cooldown boundary tests | Production → medically governed non-editable rules. **Production blocker** | Student |
| 2= | R-12 | Proposal seen as unoriginal donor list | Many donor-list apps exist | Medium (grading) / n/a | Medium (3) | 3×3 = **9** | Lead with explainable score, eligibility, privacy flow | QA-1 (98/75/72 + O- preservation demo) | Viva prep: demonstrate score breakdown explicitly | Student |
| 2= | R-14 | Scope creep into backend/maps/push before submission | Production vision larger than MVP | Medium / Medium | Medium (3) | 3×3 = **9** | Strict MVP/future split; ADR-0003/0004; scored options (RC-019) | ARCHITECTURE options/sensitivity | New feature request → check against proposal scope first | Student |
| 7= | R-02 | Matching/eligibility logic error ranks incompatible or ineligible donor | Compatibility/score/cooldown defect | Medium / High | Low (2) | 3×2 = **6** | Exhaustive 64-combination tests; canonical 98/75/72 pinned; hard filters before scoring | QA-1 — verified | Any weight/chart change → rerun matching suite + new ADR | Student |
| 7= | R-06 | Release APK signed with public debug keystore is distributed | Release signing not yet replaced | Medium / High | Low (2) | 3×2 = **6** | Release packaging fails without real signing config or explicit debug-signed acknowledgement (RD-018 enforced gate, source-verified); ProGuard rules real | No QA scenario; MANIFEST-AND-DEPENDENCIES | Before any distribution → real keystore outside repo + minified smoke test. **Production blocker** | Student |
| 7= | R-09 | Stored state corrupted or shape changes across versions | Whole-blob JSON, future schema change | Medium / Medium | Low (2) | 3×2 = **6** | schemaVersion envelope, full validation, safe refuse without overwrite; stepwise migration (RC-030); import caps + checksum (RC-005/006); save-failure banner + retry | QA-4 — verified | Schema change → migration step + tests before release | Student |
| 7= | R-15 | No crash visibility if app fails in viva | No crash-reporting backend (demo scope) | Medium / Medium | Low (2) | 3×2 = **6** | Central logger + capped ring buffer + Diagnostics surface; error boundary with reset | QA-4; logger-diagnostics tests | Production → crash reporting with PII controls | Student |
| 11 | R-10 | Double-submit / illegal transition corrupts counts | Unguarded reducer, enabled buttons | Medium / Medium | Very low (1, fixed) | 3×1 = **3** | Guarded idempotent pure reducer; disabled/loading buttons; closed pendings | QA-1/QA-2 lifecycle + reducer tests | New action added → guard + reducer test required | Student |
| 12= | R-01 | Donor phone numbers exposed beyond accepted request | Numbers client-resident; reveal gate is app logic only (ADR-0005) | Low (fictional numbers) / High | Low in demo scope (2); certain if real numbers stored | 1×2 = **2** | Fictional seed only; honest wording; hide on closure | QA-2 — verified at app-logic level only | Any real number entered → stop; production needs server-side withholding. **Production blocker** | Student |
| 12= | R-05 | Demo/simulated auth or simulation controls reach real users | Simulated auth, simulate-accept UI | Low / High | Low (2) | 1×2 = **2** | DEMO_MODE entry-point gate + persistent label (ADR-0007); signed-out/non-demo mutator guards (RC-001/002) | QA-2/QA-3; demo-mode-gate tests | Any distribution → real auth, remove simulation, re-audit. **Production blocker** | Student |

Reading the ranking honestly: R-08 (demo fails on the instructor's
machine, exposure 15) is the top demo-programme risk and is driven by
the still-open I-03 acceptance. The exposure-2 risks R-01/R-05 rank
last **only** inside demo scope; both are hard production blockers, as
flagged — ranking must not be used to argue they are minor.

Review rule: revisit this register when scope changes (backend,
real users, distribution) — several demo-accepted risks (R-01, R-04,
R-05, R-06) become blocking at that point. See also
`docs/THREAT-MODEL.md`.
