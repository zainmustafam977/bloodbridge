# BloodBridge — Full Audit Against Every Installed Skill

**Date:** 2027-01-01 · **Target:** `~/workspace/bloodbridge-app` (React Native 0.89.1, TypeScript, Android-first semester MVP) · **Repo:** github.com/zainmustafam977/bloodbridge @ `a61ef8aa` · **Canonical proposal:** `bloodbridge-complete-project-proposal.pdf`
**Method:** 7 parallel category auditors. Every custom SKILL.md (63) read in full; every system skill (59) screened, relevant ones read in full. Code, tests, docs, config and repo state inspected for evidence. Audit only — no app code was changed.

## Executive summary

**Overall verdict: PARTIAL — a sound, honestly-labelled semester MVP with a genuinely strong pure domain core, held back by (1) an unguarded state machine, (2) a broken fresh-clone build with no CI, and (3) missing process/architecture artifacts. Nothing critical or exploitable in current demo scope; several findings become high severity the moment this is deployed with real users.**

**Score: 58/100** (judgement score across the 47 applicable skills: domain/matching/privacy-gate design and honest demo labelling pull up; state-layer guards, delivery reproducibility, observability and artifact discipline pull down).

### Verdict counts (122 skills)

| Scope | PASS | PARTIAL | FAIL | NOT APPLICABLE | Total |
|---|---|---|---|---|---|
| Custom skills | 1 | 34 | 8 | 20 | 63 |
| System skills | 0 | 4 | 0 | 55 | 59 |
| **All** | **1** | **38** | **8** | **75** | **122** |

Applicable skills: 47. Only 1 clean PASS (`architecture_layered_architecture_designer`) — deliberate, not harsh: auditors were instructed that MVP scope is context, not an automatic pass, and nearly every applicable skill has at least one concrete evidenced gap. The 8 FAILs: `architecture_architecture_risk_assessor`, `architecture_quality_attribute_scenario_writer`, `superpowers_writing_plans`, `superpowers_executing_plans`, `superpowers_requesting_code_review`, `security_threat_modeling`, `observability_and_instrumentation`, `devops_github_actions`.

### Top findings, ranked by severity

1. **[HIGH] State machine enforced by buttons, not the store.** Reducer transitions RESPOND / MARK_ARRIVED / MARK_DONATED / CANCEL (`src/state/AppContext.tsx:169-288`) have no status/ownership guards: double "Mark donated" double-counts donations and response stats, donated→declined resurrects fulfilled requests, cancel overwrites fulfilled, others' requests are cancellable. Submit buttons are never disabled. Found independently by 4 auditors. *Not MVP-justified; cheap fix.*
2. **[HIGH] Fresh GitHub clone cannot build Android; no CI to catch it.** 12 binary files missing from the public repo (gradle-wrapper.jar, debug.keystore, 10 launcher PNGs); `.github/` does not exist despite ready test/typecheck/lint scripts. The delivered zip is also stale (173-line README, no `scripts/`). Anyone cloning for viva/submission hits a broken build.
3. **[HIGH] Cancelled/expired requests stay actionable; signed-in user is not a donor.** Incoming Requests lists all pending responses with no status filter (`RequestScreens.tsx:342`), cancel does not close pendings (proposal FR-12), accepted donor phone stays revealed after closure. Sign-up role/blood group/availability never enter the donor pool (`isCurrentUser` never set; FR-02 unimplemented) — role is cosmetic.
4. **[HIGH] Donor phone effectively optional.** `validateAuthInput` format-checks phone only if non-empty (`src/domain/lifecycle.ts:143-149`); Settings save validates nothing. This breaks the core contact-after-accept promise.
5. **[HIGH/MEDIUM] Silent failure + no observability.** AsyncStorage save errors swallowed (`.catch(() => {})`, `AppContext.tsx:373`), hydration accepts any payload with a `donors` array (`:345-347`), no error boundary, zero logging/crash reporting → one bad persisted payload permanently white-screens the app, invisibly.
6. **[MEDIUM] Privacy claim overstated.** `canRevealContact` (`lifecycle.ts:10-21`) correctly gates both render sites and is tested, but all donor phones are client-resident in seed/state, so "enforced, not just visually / a UI change cannot leak" (README, ARCHITECTURE.md:19-21) does not hold structurally. Fictional data caps current impact; production must withhold server-side. Plaintext PII in AsyncStorage + sign-out data bleed on shared devices compound this.
7. **[MEDIUM] Process artifacts missing.** No ADRs, options/tradeoff tables, QA scenarios, risk register, threat model, plan/ledger, or pre-merge review record; pushed straight to `main`. One good 91-line ARCHITECTURE.md carries decisions in prose only. TDD is real but domain-only: zero reducer/screen/persistence tests (72 of the 101 tests are generated compatibility cases).
8. **[MEDIUM] Deployment gates.** Release build signed with the debug keystore (`android/app/build.gradle:88-104`), ProGuard off, fail-open simulated auth not build-gated, unused INTERNET permission, unbounded text inputs, `.gitignore` `!debug.keystore` exception risks committing the keystore to the public repo on a future `git add .`.
9. **[MEDIUM] Proposal/submission hygiene.** Instructor "M. Shahbaz Ali (subject to confirmation)" still on proposal p.1 and README; no editable proposal source in repo; references are 3 undated lines, existing-systems table unsourced, success criteria unmeasured; README verification section stale vs the Windows BUILD SUCCESSFUL.
10. **[LOW] Polish/scale.** Default typeface, repeated card pattern, 32 accepted lint warnings (incl. `App.tsx:67` nested-component, contradicting README's "inline-style warnings only"), ScrollView+`.map` lists, whole-state context re-renders, placeholder contrast 3.19:1, 32dp tap-to-call target, `navigation: any` in all 6 screen files discarding the typed route contract.

### What is genuinely strong

- Pure domain layer: `src/domain/` imports only `./types`; matching weights 35/30/15/12/8, O-negative preservation, 98/75/72 demo, radius escalation and cooldown boundaries all tested; 64/64 compatibility matrix correct.
- Privacy gate centralised in one predicate, used at both render sites, unit-tested.
- Honest demo labelling on every screen; no invented stats; medical disclaimer present (Welcome/Home/About/README); seed data genuinely fictional; passwords never stored; no secrets, fetch, WebView, deep links or eval anywhere.
- Verification claims in README match fresh reruns almost exactly (see Utilization).

## Prioritized fix list

### Before submission (cheap, high value)
1. Guard reducer transitions by source status + ownership; disable submit buttons while processing; add reducer tests for double-donate/cancel-fulfilled/decline-after-donate.
2. Push the 12 binary files (normal git route) and verify a clean-clone `assembleDebug`; regenerate the zip from current tree (or attach dated zip + SHA-256 as a GitHub Release); state the canonical artifact in README.
3. Add `.github/workflows/ci.yml`: `npm ci`, typecheck, test, lint on push/PR (~30 lines, no secrets).
4. Filter Incoming Requests by request status; close pending responses on cancel/expire; hide revealed phone after closure.
5. Require a valid mobile for donor/both roles at sign-up; reuse the same validator in Settings.
6. Surface persistence errors (banner + log), validate hydrated shape fully (schemaVersion + migrate/refuse), add a React error boundary.
7. Confirm instructor name; regenerate proposal PDF without "subject to confirmation"; commit editable source under `docs/proposal/`; date and source the references.
8. Correct overstated claims (privacy enforcement wording; README lint/verification lines); add one-page risk register + threat model + 3-4 ADRs to `docs/`.
9. Confirm Home screen on the emulator and record screenshots (owner-side acceptance still pending).

### Later / before any real deployment
10. Server-side contact withholding, real auth build-gated away from demo mode, encrypted storage, delete-my-data, sign-out data isolation.
11. Release signing with a real keystore (never committed), ProGuard/R8 on, remove unused INTERNET permission, `maxLength` on inputs.
12. FlatList + memoised rows, split context, performance budgets; accessibility pass (contrast, 48dp targets, TalkBack verification); typed navigation props; component/persistence tests.
13. Donor-pool integration for the signed-in user (FR-02), exact needed-by datetime, cross-request double-commitment guard, expiry sweep beyond hydrate.

## Full matrix — every skill


### Architecture (15)

| # | Skill | Verdict | Severity of main gap |
|---|---|---|---|
| 1 | architecture_adr_writer | PARTIAL | medium |
| 2 | architecture_architecture_option_generator | PARTIAL | medium |
| 3 | architecture_architecture_risk_assessor | FAIL | high |
| 4 | architecture_availability_strategy_reviewer | PARTIAL | high |
| 5 | architecture_component_boundary_reviewer | PARTIAL | medium |
| 6 | architecture_deployment_view_writer | PARTIAL | high |
| 7 | architecture_integration_boundary_mapper | PARTIAL | medium |
| 8 | architecture_layered_architecture_designer | PASS | low (notes only) |
| 9 | architecture_monolith_vs_modular_monolith_reviewer | PARTIAL | low |
| 10 | architecture_quality_attribute_scenario_writer | FAIL | medium |
| 11 | architecture_runtime_view_writer | PARTIAL | medium |
| 12 | architecture_scalability_hotspot_detector | PARTIAL | low |
| 13 | architecture_service_decomposition_advisor | NOT APPLICABLE | — |
| 14 | architecture_tradeoff_analysis_writer | PARTIAL | medium |
| 15 | enterprise_engineering_orchestration | PARTIAL | medium |

### Superpowers workflow (11)

| # | Skill | Verdict | Severity of gap |
|---|---|---|---|
| 1 | superpowers_using_superpowers | PARTIAL | medium |
| 2 | superpowers_brainstorming | PARTIAL | medium |
| 3 | superpowers_writing_plans | FAIL | medium |
| 4 | superpowers_executing_plans | FAIL | medium |
| 5 | superpowers_subagent_driven_development | NOT APPLICABLE | low (choice unrecorded) |
| 6 | superpowers_dispatching_parallel_agents | NOT APPLICABLE | none |
| 7 | superpowers_test_driven_development | PARTIAL | high |
| 8 | superpowers_systematic_debugging | PARTIAL | medium |
| 9 | superpowers_requesting_code_review | FAIL | high |
| 10 | superpowers_receiving_code_review | NOT APPLICABLE | none (applies to this audit's findings) |
| 11 | superpowers_verification_before_completion | PARTIAL | medium |

### Security (6)

| Skill | Verdict | Headline |
|---|---|---|
| security_and_hardening | PARTIAL | Clean secrets/validation/no-network; plaintext PII storage, no deletion, demo auth, client-held phones |
| security_audit_context_building | PARTIAL | Architecture doc exists; key privacy assumption unenforced and misstated, no assumption register |
| security_differential_review | NOT APPLICABLE | Greenfield, no diff/baseline; no local .git |
| security_insecure_defaults | PARTIAL | Release signed with debug key; fail-open demo auth by design; gitignore keystore exception; no fallback secrets/weak crypto |
| security_threat_modeling | FAIL | No threat model/STRIDE/risk-acceptance artifact at all |
| cloudflare_security_audit | PARTIAL | One confirmed cross-principal issue (logout leakage, Medium); mobile IPC/deep-link/WebView surface clean; 3 needs-validation items |

### Frontend / quality / API / observability / performance / accessibility (9)

| # | Skill | Verdict | Headline |
|---|--------|---------|----------|
| 1 | frontend_design | PARTIAL | Distinct blood-red identity and good copy, but default typeface, ALL-CAPS eyebrows + middle-dot meta everywhere, one rounded-card kit |
| 2 | impeccable_design | PARTIAL | Two-pass record + semantic colour genuinely applied; still one repeated card pattern, token bypass, no render verification evidence |
| 3 | react_best_practices | PARTIAL | Next.js/server half N/A; transferable re-render rules mostly unapplied (whole-state context, no memo rows, defeated useMemo) — harmless at 19 donors |
| 4 | web_design_guidelines | PARTIAL | Web-only; bundled rules file `references/command.md` is missing from the installed skill, so full compliance is unverifiable; transferable parts mixed |
| 5 | accessibility_engineering | PARTIAL | Strongest area: labels/roles/live-regions/≥48dp targets/mostly-AA contrast; fails on placeholder + input-border contrast, 32dp phone target, no a11y testing |
| 6 | code_review_and_quality | PARTIAL | Clean tsc/lint, 101 domain tests, clear layers; but `navigation: any` everywhere, impure reducer, no UI/state tests, 32 accepted lint warnings |
| 7 | api_and_interface_design | PARTIAL | Typed domain contracts are good; state API has no transition guards, no idempotency (double mark-donated double-counts), inconsistent error semantics, shallow hydration validation |
| 8 | observability_and_instrumentation | FAIL | Zero logging, zero crash reporting, no error boundary, three silent `catch {}` sites; only a dev logcat script |
| 9 | performance_optimization | PARTIAL | Lean deps/Hermes/new-arch, but measure-first workflow entirely absent: no budgets, no profiling, ScrollView+map lists, artificial 1.1s splash, ProGuard off |

### DevOps + database (10)

| Skill | Verdict | Severity of main gap |
|---|---|---|
| devops_container_hardening | NOT APPLICABLE | — |
| devops_docker_management | NOT APPLICABLE | — |
| devops_github_actions | FAIL | High |
| devops_incident_response | NOT APPLICABLE | — (low future note) |
| devops_kubernetes_hardening | NOT APPLICABLE | — |
| devops_kubernetes_ops | NOT APPLICABLE | — |
| devops_linux_hardening | NOT APPLICABLE | — |
| devops_opentofu_terraform | NOT APPLICABLE | — |
| database_backups_ops | PARTIAL | Medium |
| database_engineering_performance | PARTIAL | Medium |

### Pre-existing / misc custom (12)

| Skill | Verdict | One-line basis |
|---|---|---|
| cloud_spec_provisioning | NOT APPLICABLE | No cloud account, spec, or provisioning; backend is roadmap-only |
| cv_repositioning_application_sprint | NOT APPLICABLE | No CV or job-application deliverable in this project |
| database_project_delivery | PARTIAL | Local data model only; no schema integrity, migration, or fresh-clone proof |
| decision_grade_research | PARTIAL | Honest proposal, but thin/undated sourcing, no evidence log, unmeasured success criteria |
| documents_originality_checks | PARTIAL | No false guarantee claimed, but no originality check/report or source record exists |
| governed_remote_operations | NOT APPLICABLE | No remote machine, SSH, or ops console involved |
| graduate_admissions_planning | NOT APPLICABLE | Undergraduate semester project; no admissions work |
| live_app_hardcore_audit | PARTIAL | Core flow + privacy gate solid; state machine unenforced below the UI, role/donor identity disconnected |
| narrated_explainer_video | NOT APPLICABLE | No video requested or produced; viva walkthrough is text |
| stepwise_quiz_preparation | NOT APPLICABLE | No quiz/chapter teaching; viva Q&A appendix is not stepwise prep |
| vpn_tunnel_reliability | NOT APPLICABLE | No VPN/tunnel anywhere in app or delivery |
| windows_service_executable_delivery | NOT APPLICABLE | Android app; `scripts/watch-logs.ps1` is a log watcher, not a Windows service/executable |

### System skills (59)

| # | Skill | Verdict | One-line evidence / reason |
|---|---|---|---|
| 1 | advertising-campaigns | NOT APPLICABLE | No ads/business promotion; semester MVP with fictional donors. |
| 2 | business-brief | NOT APPLICABLE | No business entity to brief; not a commercial product. |
| 3 | business-finance | NOT APPLICABLE | No bookkeeping/invoicing; voluntary donation, no payments (proposal §16). |
| 4 | custom-connector-setup | NOT APPLICABLE | No external API/MCP connector needed; local-first, no backend. |
| 5 | customer-outreach | NOT APPLICABLE | No customer list/campaign; donors are seeded fictional. |
| 6 | device-data | NOT APPLICABLE | App does not read cached contacts/calendar from Muse storage. |
| 7 | documents | **PARTIAL** | Strong README/proposal consistency, but instructor name unconfirmed, no editable proposal source in deliverable (see §1). |
| 8 | email-management | NOT APPLICABLE | No email feature; auth is demo-only, no mail sent. |
| 9 | event-tickets | NOT APPLICABLE | No events/ticketing. |
| 10 | experience-booking | NOT APPLICABLE | No tours/activities booking. |
| 11 | file-hosting | **PARTIAL** | Public repo clone missing 12 binaries; zip stale (173- vs 199-line README, no scripts/) (see §3). |
| 12 | financial-planning | NOT APPLICABLE | No personal finance decision in scope. |
| 13 | fitness-tracking | NOT APPLICABLE | No activity/sleep/recovery tracking; eligibility ≠ fitness data. |
| 14 | flight-booking | NOT APPLICABLE | No travel. |
| 15 | flight-tracking | NOT APPLICABLE | No flights. |
| 16 | food-ordering | NOT APPLICABLE | No food ordering. |
| 17 | forget | NOT APPLICABLE | No request to forget personal information; demo data reset is in-app (`ProfileScreens.tsx:298-328`). |
| 18 | form-design | **PARTIAL** | Good chips/validation, but donor phone optional, no role branching/eligibility fields, defaulted blood group (see §2). |
| 19 | generate_podcast | NOT APPLICABLE | No podcast deliverable. |
| 20 | goals | NOT APPLICABLE | Fully read; Muse goal-record guidance, no goal feature/record in deliverable (see §5–10). |
| 21 | groceries | NOT APPLICABLE | No grocery shopping. |
| 22 | health-review | NOT APPLICABLE | Fully read; no clinical records/visit prep — disclaimer duty met (see §5–10). |
| 23 | home-control | NOT APPLICABLE | No home devices. |
| 24 | home-search | NOT APPLICABLE | No property search. |
| 25 | hotel-booking | NOT APPLICABLE | No lodging. |
| 26 | image-search | NOT APPLICABLE | No web image sourcing; inline SVG icons only. |
| 27 | knowledge-organization | NOT APPLICABLE | Docs live in repo Markdown; no notes-app organization task. |
| 28 | live-page-checks | NOT APPLICABLE | No product price/stock checks. |
| 29 | marketplaces | NOT APPLICABLE | No buying/selling; blood must never be a marketplace (proposal §16). |
| 30 | media-library | NOT APPLICABLE | No user photo library use. |
| 31 | meeting-follow-up | NOT APPLICABLE | No meeting notes/follow-ups in deliverable. |
| 32 | messaging | NOT APPLICABLE | Fully read; no external messaging — simulated notifications + post-accept `tel:` only (see §5–10). |
| 33 | mortgage-comparison | NOT APPLICABLE | No loans/mortgages. |
| 34 | muse-early-access | NOT APPLICABLE | No early-access join request. |
| 35 | muse-feedback | NOT APPLICABLE | No feedback filing requested. |
| 36 | muse_db | NOT APPLICABLE | No Muse database inspection needed; app state is AsyncStorage. |
| 37 | music-discovery | NOT APPLICABLE | No music. |
| 38 | place-discovery | NOT APPLICABLE | Hospitals/areas are seeded text, not place search; live location is future scope (`README.md:198`). |
| 39 | proactive-work | NOT APPLICABLE | This audit is commissioned work, not unasked proactive scaffolding. |
| 40 | remember-products | NOT APPLICABLE | No shopping products to remember. |
| 41 | restaurant-reservations | NOT APPLICABLE | No dining reservations. |
| 42 | scheduling | **PARTIAL** | Relative needed-by chips work, but no exact time/timezone confirmation for planned requests (see §4). |
| 43 | self-awareness | NOT APPLICABLE | No self-referential identity question in scope. |
| 44 | share-ideas | NOT APPLICABLE | No Muse Idea publication requested; GitHub repo is the sharing route. |
| 45 | shopping | NOT APPLICABLE | No product shopping. |
| 46 | smb-product-shots | NOT APPLICABLE | No product photos for sale. |
| 47 | social-content-performance | NOT APPLICABLE | No social content/analytics. |
| 48 | social-publishing | NOT APPLICABLE | No social posting; public repo ≠ social publishing. |
| 49 | spoken-audio | NOT APPLICABLE | No voice note/narration deliverable. |
| 50 | store-operations | NOT APPLICABLE | No store/inventory/orders. |
| 51 | subscription-status | NOT APPLICABLE | No Muse subscription question. |
| 52 | task-management | NOT APPLICABLE | Fully read; no task app/feature — proposal §14 timeline only (see §5–10). |
| 53 | transcribe-recordings | NOT APPLICABLE | No audio/video transcription. (On disk; omitted from task's enumerated list.) |
| 54 | translation | NOT APPLICABLE | Fully read; Urdu/English explicitly future scope (`README.md:199`), strings hard-coded (see §5–10). |
| 55 | trip-planning | NOT APPLICABLE | No trip itinerary. |
| 56 | trip-transport | NOT APPLICABLE | Donor distance is seeded km, not transport booking. |
| 57 | wearables-comms | NOT APPLICABLE | No glasses calls/texts. |
| 58 | wide-research | NOT APPLICABLE | Fully read; fan-out workflow not required for single-topic proposal (see §5–10). |
| 59 | workout-planning | NOT APPLICABLE | No exercise programming. |


## Detailed findings by category

The seven category reports follow in full (evidence, gaps, severities, fixes per skill).


---

## Category: Architecture (15)

## BloodBridge — Architecture Skills Audit

Date context: 2027-01-01. Target: `~/workspace/bloodbridge-app` (React Native 0.89.1 / TypeScript, Android-first semester MVP, seeded fictional donors, local-first AsyncStorage, matching weights 35/30/15/12/8, privacy contact-reveal after donor acceptance, request lifecycle, 101 Jest tests claimed in README/ARCHITECTURE).

Method: read all 15 SKILL.md files in full (listed at end), then inspected `App.tsx`, `src/` (domain/state/screens/components/navigation/theme), `__tests__/`, `docs/ARCHITECTURE.md`, `README.md`, `package.json`, `android/` Gradle/manifest config. Audit only; no app code changed. Tests/build were not re-run in this audit; verification claims are cited as documented, plus parent-supplied facts (Gradle BUILD SUCCESSFUL on Windows emulator, Home-screen confirmation pending, 12 binary files missing from GitHub clone at commit a61ef8aa) where noted.

Verdict scale: PASS = skill deliverables substantially present and evidenced in code/docs. PARTIAL = direction correct / partially evidenced, deliverable or enforcement incomplete. FAIL = required deliverable essentially absent. NOT APPLICABLE = skill's subject correctly out of scope for this MVP.

Note on the skills themselves: 14 of the 15 are thin generic templates (Purpose / Expected inputs / Deliverables / identical 5-step procedure / identical quality gates). Verdicts below are therefore judged mainly against each skill's stated Deliverables and Purpose, applied to this system's context — not against an enterprise process the MVP never claimed.

### Summary table

| # | Skill | Verdict | Severity of main gap |
|---|---|---|---|
| 1 | architecture_adr_writer | PARTIAL | medium |
| 2 | architecture_architecture_option_generator | PARTIAL | medium |
| 3 | architecture_architecture_risk_assessor | FAIL | high |
| 4 | architecture_availability_strategy_reviewer | PARTIAL | high |
| 5 | architecture_component_boundary_reviewer | PARTIAL | medium |
| 6 | architecture_deployment_view_writer | PARTIAL | high |
| 7 | architecture_integration_boundary_mapper | PARTIAL | medium |
| 8 | architecture_layered_architecture_designer | PASS | low (notes only) |
| 9 | architecture_monolith_vs_modular_monolith_reviewer | PARTIAL | low |
| 10 | architecture_quality_attribute_scenario_writer | FAIL | medium |
| 11 | architecture_runtime_view_writer | PARTIAL | medium |
| 12 | architecture_scalability_hotspot_detector | PARTIAL | low |
| 13 | architecture_service_decomposition_advisor | NOT APPLICABLE | — |
| 14 | architecture_tradeoff_analysis_writer | PARTIAL | medium |
| 15 | enterprise_engineering_orchestration | PARTIAL | medium |

Counts: PASS 1 · PARTIAL 11 · FAIL 2 · NOT APPLICABLE 1 (total 15).

Cross-cutting theme: the architecture *as built* is sensibly simple and layered for a semester MVP; the architecture *as documented* is one good 91-line file (`docs/ARCHITECTURE.md`) that covers layers + key decisions, but lacks the per-skill artifacts (ADRs, options/tradeoff matrix, risk register, QA scenarios, runtime/deployment views). Two real code-level defects recur below: (a) reducer transitions have no precondition guards, and (b) persistence failure is silent. Neither is justified by MVP scope; both are cheap to fix.

---

### 1. architecture_adr_writer — PARTIAL (medium)

Skill deliverables: ADR draft(s) preserving context, options considered, rationale, consequences; open questions; follow-up actions; traceable decision summary.

Evidence:
- `docs/ARCHITECTURE.md:24-41` "Key decisions" lists 7 numbered decisions (RN CLI not Expo; Context+reducer not Zustand/Redux; AsyncStorage versioned key `bloodbridge-state-v1`; seeded distances not GPS; simulated donor responses; configurable 90-day cooldown; inline SVG icons) plus a "Rejected:" line (backend/Firebase, microservices/Kubernetes, storing credentials).
- Decisions are traceable to code, e.g. AsyncStorage key at `src/state/AppContext.tsx:33`, cooldown default at `src/state/AppContext.tsx:53`, weights at `src/domain/matching.ts:82` comment + `compatibilityScore` 35/22/14 at `matching.ts:104-113`.

Gap: No actual ADRs — no `docs/adr/`, no per-decision Status/Context/Options/Consequences structure, no dates, no open questions or follow-up actions. Consequences are mostly unstated: e.g. decision 3 does not state that AsyncStorage = single-device, unencrypted, whole-state JSON, no migration path beyond the `-v1` key suffix; decision 5 does not state that simulated responses mean the privacy rule is only UI-enforced (see §7). The canonical-source decision (proposal PDF weights 35/30/15/12/8 over the pasted-text variant) is recorded only as one line at `ARCHITECTURE.md:5-7`, without the rejected variant's values — exactly the kind of contested decision an ADR exists for.
MVP justification: A full ADR set is overkill for a semester MVP; a lightweight decision log is proportionate. But consequences/open-questions are cheap and viva-relevant, so absence is a real (medium) documentation gap, not scope-justified.

Fix: Convert the 7 key decisions into `docs/adr/0001-*.md` … (or one `docs/DECISIONS.md` with ADR-lite sections: Context / Decision / Alternatives / Consequences / Status). Add ADR-0000 for canonical proposal source (weights 35/30/15/12/8, B+ demo) naming the rejected variant. Add "Open questions" (backend choice, GPS source, auth) lifted from `README.md:187-199`.

### 2. architecture_architecture_option_generator — PARTIAL (medium)

Skill deliverables: architecture options table, tradeoff summary, recommended option, handoff recommendation.

Evidence:
- Options are visible in-line: RN CLI vs Expo (`ARCHITECTURE.md:26-27`), Context+reducer vs Zustand/Redux (`:28-29`), AsyncStorage local-first vs backend/Firebase (rejected, `:43-45`), seeded distance vs GPS/maps (`:32-34`), icon font vs inline SVG (`:39-41`). Classification at `ARCHITECTURE.md:3-7` states the chosen shape: single-codebase, Android-first, local-first, no backend.

Gap: No options table, no explicit evaluation criteria (team size = 1 student, semester deadline, viva demonstrability, no-network demo), no scoring of options against criteria, no handoff recommendation. Several "options" were proposal-mandated (RN CLI + TypeScript, `ARCHITECTURE.md:26`), which is fine, but the doc does not separate mandated constraints from free choices — the skill's core move ("separate facts, assumptions, constraints"). Alternatives never considered on paper: SQLite/WatermelonDB vs AsyncStorage; Expo with dev-client; a thin Firebase backend for real multi-device demo.
MVP justification: The chosen option is clearly right-sized; generating a formal options study would be process theatre. Medium only because the criteria that make the choice defensible in a viva are implicit.

Fix: Add a half-page options table to `ARCHITECTURE.md`: 3 credible shapes (A local-first RN CLI [chosen], B Expo + Firebase, C RN + custom Node/PostgreSQL backend) × criteria (demo reliability offline, build risk on Windows, privacy enforceability, semester effort, future path), marking proposal-mandated constraints as constraints.

### 3. architecture_architecture_risk_assessor — FAIL (high)

Skill deliverables: risk register, risk severity notes, mitigations and experiments, handoff recommendation.

Evidence (scattered risk mentions, no register):
- `README.md:187-193` Limitations: fictional donors, seeded distances, simulated notifications, self-reported eligibility, simulated auth, real deployment needs verified users/partnerships/secure backend/legal review/medical governance.
- Medical disclaimer `README.md:14-17`; cooldown configurability rationale `ARCHITECTURE.md:37-38`.
- Verification gap stated at `ARCHITECTURE.md:86-91` (Gradle/APK/emulator not verifiable in build VM) — now partly superseded by parent-supplied Windows BUILD SUCCESSFUL, Home-screen confirmation still pending; the doc has not been updated to reflect that.

Gap: No risk register anywhere (grep for risk/severity/mitigation across README+ARCHITECTURE returns only the icon-font line). Unassessed architectural risks include: (1) privacy rule enforced only in UI while `donor.phone` sits in global state readable by every screen (`src/domain/types.ts:50`, state shape `AppContext.tsx:35-44`) — in production this is a data-boundary failure, not a UI bug; (2) medical-safety risk if matching/eligibility logic is wrong (mitigated by 101 domain tests, but never stated as a risk+mitigation pair); (3) single-device data loss (AsyncStorage only, `android:allowBackup="false"` in AndroidManifest.xml, silent save failure `AppContext.tsx:373`); (4) state-shape evolution — `bloodbridge-state-v1` has no migration, hydration only checks `Array.isArray(parsed.donors)` (`AppContext.tsx:345-348`), so a future shape change can hydrate a half-valid state; (5) demo-auth teaching risk (well handled in code, unrecorded as risk). No severity, likelihood, owner, mitigation or experiment for any of these.
MVP justification: A formal risk process is not expected; but for a blood/medical-adjacent app, even a 6-row register is proportionate and viva-valuable. FAIL because the deliverable is absent, high because risk (1) is architectural and currently mis-described as solved (see §7).

Fix: Add `docs/RISKS.md` (or ARCHITECTURE section): table Risk / Cause / Severity / Mitigation in MVP / Production mitigation / Trigger to revisit. Minimum rows: contact-data boundary, medical correctness, single-device loss, state migration, simulated-auth misuse, seed-data mistaken for real.

### 4. architecture_availability_strategy_reviewer — PARTIAL (high)

Skill deliverables: availability findings, single points of failure, recovery recommendations.

Evidence (what exists):
- Local-first design is inherently offline-available for the demo: no network calls in `src/`; state persists via AsyncStorage (`AppContext.tsx:336-374`), debounced 250 ms save (`:365-374`).
- Corrupt-data recovery: JSON parse failure falls back to fresh seed (`AppContext.tsx:349-351`); expiry sweep on hydrate (`:110-118`); Reset Demo Data recovery path (`README.md:62-63`, reducer `RESET_DEMO` `AppContext.tsx:126-129`).
- Splash gate until hydration completes (`App.tsx:88-102`), so no half-hydrated UI.

Gap / SPOFs:
- Single device + single AsyncStorage blob is the only copy of all state; `android:allowBackup="false"` (AndroidManifest.xml) removes even platform backup. Acceptable for fictional demo data; fatal for any real request data.
- **Silent persistence failure**: `AsyncStorage.setItem(...).catch(() => {})` (`AppContext.tsx:373`) — if saves fail (storage full, corruption), the app keeps running and loses everything on restart with zero user signal. Real defect, not MVP-justified; one-line class of fix.
- Hydration read failure: `getItem` rejection is swallowed by `.finally` (`:354-358`) with no notice that demo data was reset — user cannot distinguish "my data" from "fresh seed".
- No React error boundary anywhere (grep: none) — a render throw in any screen white-screens the whole app during the viva.
- Expiry only evaluated on hydrate (`AppContext.tsx:110-118`): a request expiring while the app stays open remains `searching`/`accepted` indefinitely (see §11).
- No stated recovery expectations (RTO/RPO equivalents): what happens on reinstall, phone loss, corrupted state mid-demo — only Reset Demo exists.

Fix: (1) Surface save failure (state flag + banner, retry); (2) add a top-level error boundary in `App.tsx` with reset-demo recovery; (3) run expiry sweep on app foreground/interval, not only hydrate; (4) document SPOF + recovery expectations in ARCHITECTURE (one paragraph: single-device by design, fictional data, reset is the recovery).

### 5. architecture_component_boundary_reviewer — PARTIAL (medium)

Skill deliverables: boundary findings, dependency issues, refinement suggestions.

Evidence:
- Clean top-level split: `src/domain/` (types/matching/lifecycle/seed), `src/state/AppContext.tsx`, `src/screens/*`, `src/components/{ui,cards}.tsx`, `src/navigation/types.ts`, `src/theme.ts` (`README.md:171-185` structure; `ARCHITECTURE.md:9-22`).
- Domain purity verified: `src/domain/*` imports only `./types` (matching.ts:1, lifecycle.ts:1-7, seed.ts:1-7); no React/storage/navigation imports in domain (grep: none). Typed public API for state: `AppApi` interface `AppContext.tsx:299-327`; typed routes `src/navigation/types.ts:1-23`.
- No import cycles observed in the import graph (screens→components/state/domain; state→domain; domain→types only).

Gap:
- `ARCHITECTURE.md:9` claims dependency direction "screens → state → domain", but **every screen and both component files import domain directly** (grep: all 6 screen files + ui.tsx + cards.tsx import `../domain/*`), e.g. `RequestFlowScreens.tsx:20-27` calls `rankDonors` itself, `cards.tsx:5-11` imports `countUnits`/matching. Direction is still acyclic and arguably fine (presentation→domain pure functions), but the documented rule is inaccurate — the doc describes a stricter layering than the code has.
- `AppContext.tsx` is a 563-line god module: persistence + hydration + reducer (12 action types, `:96-108`) + notification construction + auth (signIn/signUp/demo user fabrication `:379-429`) + matching orchestration (`createRequest`/`notifyMoreDonors` `:431-500`) + seed/reset. Any change to persistence, auth or notifications touches the same file as lifecycle transitions.
- Screens are grouped by theme into multi-screen files up to 603 lines (`ProfileScreens.tsx` = Profile/Settings/Notifications/Compatibility/About/History-adjacent), which blurs per-screen boundaries and makes ownership/review harder; acceptable at this size, worth naming.
- Seed/demo data lives inside the domain layer (`src/domain/seed.ts`, 485 lines) — demo fixtures are not domain logic; in production this file must not ship, and nothing marks that boundary except comments (`seed.ts:24-28`).
- Validation boundary is split: domain validators exist (`lifecycle.ts:87-151`) but are invoked only by screens (`RequestFlowScreens.tsx:69`, `AuthScreens.tsx:79,145`); `createRequest` in state layer (`AppContext.tsx:431-462`) accepts `RequestInput` without re-validating, and cooldown bounds (1–365) are enforced only in `ProfileScreens.tsx:209-215`, not in `setCooldown`/reducer (`AppContext.tsx:123-124`). Boundary enforcement depends on every caller behaving.

Fix: Correct the layer diagram to "screens/components → state → domain, screens/components → domain (pure functions only)"; extract `src/state/persistence.ts` (load/save/version) and `src/state/notifications.ts` from AppContext; move seed to `src/demo/seed.ts`; enforce validation + cooldown bounds inside state-layer entry points, not only screens.

### 6. architecture_deployment_view_writer — PARTIAL (high)

Skill deliverables: deployment view, environment mapping, deployment risks.

Evidence:
- Windows run/deploy instructions are concrete: prerequisites (Node 22.11+, JDK 17, Android SDK), `npm install/test/typecheck/lint/start`, second-terminal `npm run android`, `gradlew.bat assembleDebug` APK path (`README.md:93-123`); realtime log watcher `scripts/watch-logs.ps1` documented `README.md:125-145`.
- Native config: `applicationId "com.bloodbridge"`, versionCode 1 / versionName "1.0", minSdk 24 / compile+targetSdk 37, Hermes + new architecture enabled (`android/app/build.gradle`, `android/build.gradle`, `android/gradle.properties`: `newArchEnabled=true`, `hermesEnabled=true`). iOS project present but explicitly not a deliverable (`ARCHITECTURE.md:16`).
- Parent-supplied: Gradle BUILD SUCCESSFUL twice on Windows emulator (Medium_Phone_API_37), Home-screen confirmation pending.

Gap:
- No deployment view: no mapping of elements→environments (dev VM / Windows laptop / emulator / physical phone / future Play Store), no environment table, no release process.
- **Fresh-clone deployment is broken**: parent-supplied fact — 12 binary files (launcher icons, gradle-wrapper.jar, debug.keystore) missing from the GitHub repo, so a clone cannot build Android until they are added. For a semester deliverable that an instructor may clone, this is the single highest deployment risk. (Local tree has them: `android/gradle/wrapper/gradle-wrapper.jar`, `android/app/debug.keystore`, mipmap icons.)
- Release build signs with the debug keystore (`android/app/build.gradle` release `signingConfig signingConfigs.debug`, template comment intact) and Proguard/minify off (`enableProguardInReleaseBuilds = false`) — fine for debug demo, must never be mistaken for a distributable release; undocumented as a decision.
- No CI (no `.github/workflows`): test/typecheck/lint/bundle gates are manual (`package.json` scripts only); nothing proves a fresh clone passes.
- `AndroidManifest.xml` requests `INTERNET` permission although the app makes no network calls (template residue; also `usesCleartextTraffic` placeholder) — deployment surface wider than the architecture needs.
- `ARCHITECTURE.md:86-91` verification section is stale: says Gradle/APK/emulator "not verifiable… acceptance remains with the student", while README/parent facts say Windows build succeeded. Deployment status in docs ≠ reality.

Fix: (1) Commit the 12 missing binaries (or document + script their regeneration) and verify fresh-clone build; (2) add a one-page deployment view (environments table + debug vs release signing + versioning rule); (3) add minimal CI (npm test/typecheck/lint on push); (4) remove INTERNET permission or justify it; (5) update ARCHITECTURE verification section with Windows result + pending Home-screen confirmation.

### 7. architecture_integration_boundary_mapper — PARTIAL (medium)

Skill deliverables: integration map, contract risks, boundary recommendations.

Evidence (integrations that exist):
- AsyncStorage (`AppContext.tsx:11,340,373`) — sole persistence integration, contract = whole-state JSON under `bloodbridge-state-v1`.
- React Navigation (native-stack + bottom-tabs, `App.tsx:8-10,44-176`) with typed param lists (`src/navigation/types.ts`).
- OS telephony via `Linking.openURL('tel:...')` (`RequestScreens.tsx:330`), failure swallowed.
- Build-time integrations: Metro, Gradle, Hermes (`package.json:7-15` scripts; gradle.properties).
- Future integrations named with seams: GPS replacing seeded `distanceKm` (`ARCHITECTURE.md:32-34`; field documented `types.ts:47-48`), backend/push/SMS (`README.md:195-199`).

Gap:
- No integration map: ownership, data movement and contract for each boundary are implicit. The AsyncStorage contract is unversioned in shape (key suffix only) with weak hydration validation (`AppContext.tsx:345-348` checks only `parsed.donors` is an array — `requests/responses/settings/user` shape is trusted blindly; a malformed-but-parseable blob can crash screens later).
- **Privacy boundary is not a data boundary**: `canRevealContact` (`lifecycle.ts:10-21`) gates rendering in `DonorScreens.tsx:236-244` and `RequestScreens.tsx:219,244-251`, but `donor.phone` is present in global state (`types.ts:50`, `AppContext.tsx:35-44`) readable by any component via `useApp()`. `ARCHITECTURE.md:19-21` claims "a UI change cannot accidentally leak them pre-acceptance" — that overstates it: any new screen reading `state.donors` can render phone without touching the predicate. True today only by convention + fictional numbers. In production this must be a server-side authorization boundary (phone never sent to client pre-acceptance); the doc should say so.
- No repository/port abstraction: state layer talks directly to AsyncStorage and domain functions; swapping in a backend later means rewriting AppContext rather than implementing an interface. The one good seam is `distanceKm` as data.
- `tel:` integration has no contract/fallback (catch-swallow at `RequestScreens.tsx:330`); acceptable demo behaviour, unrecorded.

Fix: Add integration map table (boundary / owner / data / contract / failure mode) to ARCHITECTURE; strengthen hydration with a shape validator + version field inside the payload; correct the privacy claim and record "production: server must withhold phone until acceptance" as an explicit boundary requirement; introduce a thin `storage` port interface so backend swap is an implementation change.

### 8. architecture_layered_architecture_designer — PASS (low notes)

Skill deliverables: layer breakdown, responsibility map, dependency rules.

Evidence:
- Layer table with files + responsibilities and stated dependency direction: `ARCHITECTURE.md:9-22` (Domain pure / State / Presentation / Native).
- Rules actually kept where it matters: domain imports only `./types` (matching.ts:1, lifecycle.ts:1-7, seed.ts:1-7; grep confirms no React/storage in domain), so matching/lifecycle are unit-testable without RN — evidenced by `__tests__/matching.test.ts` (298 lines) + `__tests__/lifecycle.test.ts` (140 lines), 101 tests per README:153-156.
- Scoring centralized in domain: weights 35/30/15/12/8 implemented once (`matching.ts:104-207`), screens call `rankDonors`/`scoreDonor` rather than reimplementing (`RequestFlowScreens.tsx:184-195`); contact-reveal predicate centralized (`lifecycle.ts:10-21`); passwords never persisted (form state only; `AppContext.tsx:371` comment + no password field in `User` type `types.ts:29-39`).
- Cross-cutting concerns placed sensibly: theme tokens `src/theme.ts` (47 lines), navigation types separate, validation in domain.

Notes (low, do not block PASS): documented direction omits presentation→domain direct imports (see §5); seed data inside domain layer; state layer is one large module. These are refinements, not layer violations — dependency graph is acyclic and responsibilities are coherent for the scale.

Fix (optional): amend diagram per §5; move seed out of domain when productionizing.

### 9. architecture_monolith_vs_modular_monolith_reviewer — PARTIAL (low)

Skill deliverables: decision framing, option comparison, risks/caveats, recommended next step.

Evidence:
- Correct choice, clearly implemented: single codebase, single deployable, internally modular by layer/feature (`ARCHITECTURE.md:3-7` classification; structure `README.md:171-185`); microservices/Kubernetes explicitly rejected as "absurd at this scale" (`ARCHITECTURE.md:43-45`); Context+reducer over heavier state libs (`:28-29`) is the same right-sizing instinct.
- Module seams that would allow later extraction exist: pure domain (matching/lifecycle) has no RN dependency and could move server-side unchanged.

Gap: No decision framing as such — team size (1), deployment (single phone), scaling need (19 seeded donors), change/failure patterns are never stated as the inputs to the monolith decision; no comparison vs modular-monolith-with-backend or BaaS; no trigger conditions for revisiting (e.g. "when real donors > X or multi-device needed, extract matching+notifications behind API"). The conclusion is right; the reasoning artifact is one sentence.
MVP justification: Strong — anything more would be ceremony. Low severity; recorded as PARTIAL rather than PASS because the skill's deliverable (framing + comparison + next step) is not present, and no-inflation rule applies.

Fix: Three sentences in ARCHITECTURE: inputs (solo dev, one device, demo scale), decision (modular monolith, layers as modules), revisit trigger (real users/multi-device → backend modular monolith first, services only on proven scaling/ownership pressure).

### 10. architecture_quality_attribute_scenario_writer — FAIL (medium)

Skill deliverables: quality attribute scenarios (stimulus → response → measure), priority notes, measurement ideas.

Evidence (implicit quality goals only):
- Correctness of matching: weights + worked example 98/75/72 (`README.md:67-84`), 101 tests incl. all 64 compatibility combinations (`README.md:153-156`).
- Privacy: contact reveal rule (`README.md:38-41`, `lifecycle.ts:10-21`, tests `lifecycle.test.ts:42` describe block).
- Usability/accessibility: ≥52dp touch targets, labels/roles, live-region errors (`ARCHITECTURE.md:54-56`).
- Configurability: cooldown 90-day default editable (`README.md:46-47`).

Gap: No quality attribute scenarios anywhere — no stimulus/response/measure triples, no priorities, no measurable targets for the qualities an emergency app lives or dies by: time-to-first-match, time-to-contact after acceptance, behaviour with 0 matches at max radius, offline behaviour, data-loss tolerance, render performance with large donor lists, accessibility conformance level. "Emergency" urgency is a domain field (`types.ts:12`) but never an architecture-driving scenario (e.g. "critical request created → top-10 donors ranked and notified within N seconds on a mid-range Android phone"). Without scenarios, later tradeoffs (§14) have no criteria to trade against.
MVP justification: Full QA scenario workshops are out of scope; 5-6 concrete scenarios are not, and would strengthen the viva. FAIL = deliverable absent; medium because implicit goals are at least partially tested.

Fix: Add `docs/QUALITY-SCENARIOS.md` with ~6 scenarios in stimulus/response/measure form: matching correctness (98/75/72 example), privacy pre-acceptance, critical-request latency, zero-match radius escalation, corrupt-state recovery, offline demo continuity — each with current measured/observed result or "unmeasured".

### 11. architecture_runtime_view_writer — PARTIAL (medium)

Skill deliverables: runtime view summary, interaction flow notes, failure and recovery notes.

Evidence:
- Main flow is documented as viva walkthrough (`README.md:67-84`): launch → demo sign-in → create B+ request → ranked matches → simulated accept → contact reveal → arrived → donated → fulfilled → cooldown update.
- Runtime structure in code: `App.tsx:178-190` provider composition (SafeArea → AppProvider → RootNavigator), splash/hydration gate (`App.tsx:88-102`), auth-gated stack (`App.tsx:112-174`), reducer action set (`AppContext.tsx:96-108`) effectively defines the runtime event model; lifecycle statuses `types.ts:15-27`, derivation `lifecycle.ts:44-59`.
- Async behaviour: hydration on mount (`AppContext.tsx:336-362`), debounced persistence (`:364-374`), simulated notifications generated inside reducer (`notify()` `:59-76`).

Gap:
- No runtime view artifact: no sequence/flow diagram for create-request → rank → notify → respond → reveal; async boundaries (hydration race, 250 ms save debounce window where a kill loses last action) undocumented.
- **Failure paths / illegal transitions unguarded in reducer**: `RESPOND` (`AppContext.tsx:170-200`) accepts any current status — a declined donor can be flipped to accepted, a donated response can be flipped to declined; `MARK_ARRIVED`/`MARK_DONATED` (`:202-262`) have no precondition (donate without accept/arrive; double-donate increments `totalDonations` and adds duplicate `DonationRecord` every dispatch, `:230-250`); `CANCEL_REQUEST` (`:264-279`) can cancel a fulfilled request. The unit-cap guard lives only in the `respond()` wrapper (`:502-515`), not the reducer. UI currently only offers legal actions, so this is latent — but the runtime contract is enforced by button visibility, not by the state machine. Real defect (medium), cheap fix, exactly what a runtime view would have exposed.
- Expiry is hydrate-only (`AppContext.tsx:110-118`); no runtime tick/foreground sweep, so long-running sessions never expire requests, and `respond` does not check expiry/cancelled status.
- Notification "runtime" is simulated in-reducer; the doc states simulation (`ARCHITECTURE.md:35-36`) but not the production runtime replacement (push/SMS) or its failure modes.

Fix: Add runtime section with one sequence diagram (create→rank→notify→accept→reveal→donate) + state-transition table; add precondition guards in reducer for RESPOND/MARK_ARRIVED/MARK_DONATED/CANCEL (legal source statuses only, idempotent donate); sweep expiry on foreground; document save-debounce loss window.

### 12. architecture_scalability_hotspot_detector — PARTIAL (low)

Skill deliverables: hotspot list, bottleneck hypotheses, mitigation ideas, workload assumptions.

Evidence (current scale + shape):
- Workload today: 19 seeded donors (`seed.ts`, grep count 19), ranking is O(n log n) over in-memory array (`matching.ts:229-278`) — trivially fast; radius levels 5/15/40/100 km (`matching.ts:285-290`).
- Whole-state persistence: every state change re-serializes entire `AppState` to one AsyncStorage key (`AppContext.tsx:372-373`, 250 ms debounce).
- Single context: 16 `useApp()` consumers; any state change re-renders all consumers (api memo depends on whole `state`, `AppContext.tsx:517-555`).
- Lists render via `ScrollView` + `.map` everywhere (e.g. `DonorScreens.tsx:70,115`, `RequestScreens.tsx:53,86-101`); no `FlatList`/virtualization anywhere (grep: none). Notifications array grows unbounded (`notify()` prepends, `AppContext.tsx:59-76`; only mark-read, no cap/prune). Per-request response filtering is repeated linear scans (`syncRequest` `:79-88`, screens filter `state.responses` per render).

Gap: No hotspot analysis or workload assumptions documented; future scope (`README.md:195-199`: cloud backend, push, analytics) is named without identifying which current choices break first (whole-blob persistence, client-side ranking over full donor set, single-context rendering, unvirtualized lists). At demo scale none of this matters; at even 10k donors, client-side full-set ranking + whole-state JSON + ScrollView lists are the first three walls, in that order.
MVP justification: Strong for the code — optimizing now would be waste. Low severity; PARTIAL because the analysis artifact is absent while production ambitions are stated.

Fix: Add short "Scaling limits & hotspots" note: current envelope (tens of donors, one device), first bottlenecks in order, mitigation per bottleneck (server-side matching API, normalized/paginated storage, FlatList, selector-based state), and the trigger to act.

### 13. architecture_service_decomposition_advisor — NOT APPLICABLE

Rationale: The skill assesses service boundaries/decomposition candidates. BloodBridge has no backend and no services by explicit, correct decision (`ARCHITECTURE.md:3-7` local-first no backend; `:43-45` microservices rejected; `README.md:187-193` limitations). Decomposing a single-device semester MVP into services would be an anti-pattern; the skill's own failure mode ("do not recommend a style because it sounds modern… ignore team size/operational cost") points at not splitting. The correct architectural posture — modular monolith with a pure, extractable domain core (`src/domain/` has zero RN imports) — is already in place, which is the prerequisite if decomposition is ever warranted.

Caveat (not a gap for MVP): when a backend arrives, candidate boundaries are already visible (identity, matching, notifications, request lifecycle) and should be assessed then, starting as a backend modular monolith (§9). No action now.

### 14. architecture_tradeoff_analysis_writer — PARTIAL (medium)

Skill deliverables: tradeoff matrix, narrative rationale, recommended option, handoff recommendation.

Evidence:
- Tradeoffs are present in prose: Context+reducer "one store, no extra dependency, auditable for viva" (`ARCHITECTURE.md:28-29`); seeded distances keep scoring GPS-ready (`:32-34`); configurable cooldown vs hard-coded medical rule (`:37-38`); inline SVG avoids native font-linking risk (`:39-41`); limitations/future scope (`README.md:187-199`) honestly state what local-first gives up (real users, verification, push).

Gap: No tradeoff matrix, no explicit criteria, and the *cost* side of several choices is unstated: AsyncStorage whole-blob (no queries, no encryption, migration burden) vs SQLite; Context single-store (re-render breadth, god module) vs Zustand; simulated responses (privacy rule unprovable end-to-end) vs real second device/backend; seeded distance (matching quality unvalidatable) vs GPS. Gains are argued, losses are mostly left for the reader — the opposite of the skill's "show what is gained and lost with each path". No sensitivity analysis (which criterion flip would change the decision, e.g. instructor requiring real multi-device demo → backend becomes mandatory).
MVP justification: Choices are defensible and mostly right; a matrix is documentation polish. Medium because tradeoff reasoning is core viva material for this project and currently one-sided.

Fix: Add tradeoff matrix (decision × gained / lost / risk accepted / revisit trigger) for the 7 key decisions; one sensitivity line per decision.

### 15. enterprise_engineering_orchestration — PARTIAL (medium)

Skill requirements: discover+read smallest sufficient skill set before executing; staged delivery (requirements → architecture options/tradeoffs/ADRs → plan → implementation → security/quality gates → production readiness); simplest architecture, record rejected options; TDD for meaningful changes; security by design; quality gates before declaring complete, name remaining risks, never fabricate results; concise utilization record (classification, skills selected/consulted, workflow, verification, skipped+reasons).

Evidence:
- Utilization record exists: `ARCHITECTURE.md:58-84` — classification, 6 skills read/applied (orchestration, layered designer, TDD, impeccable+frontend design, accessibility, security hardening), skipped with reasons (React/Next.js skill, DevOps/AWS/database, API design). This matches the skill's record format closely.
- Simplest architecture + rejected options recorded (`ARCHITECTURE.md:24-45`); TDD claimed with RED→GREEN detail (`:72-73`) and corroborated by domain-only test suite shape; security-by-design evidenced in code (no stored passwords `types.ts:29-39`, domain-gated contact reveal `lifecycle.ts:10-21`, input validation `lifecycle.ts:87-151`, fictional data labelling `seed.ts:24-28`).
- Quality gates documented: Jest 101, typecheck clean, ESLint 0 errors, Metro bundle builds (`ARCHITECTURE.md:86-91`, `README.md:147-160`); unverified items named honestly there.

Gap:
- Architecture stage was thin relative to the skill's staging: only 1 of 14 architecture skills (layered designer) is in the utilization record; options/tradeoff/ADR/risk/QA-scenario artifacts are missing or prose-only (§1,2,3,10,14) — this audit is effectively the missing architecture review, done after implementation.
- Production-readiness stage not reached and partly mis-stated: ARCHITECTURE verification section stale vs Windows BUILD SUCCESSFUL (Home-screen confirmation still pending per parent facts); fresh-clone build broken by 12 missing binaries (§6); no CI gate; release signing = debug keystore.
- Remaining risks are named as limitations (`README.md:187-193`) but not as a risk register with severity (§3); silent persistence failure and unguarded transitions (§4, §11) survived the quality gates because gates covered domain logic only — no state-layer/reducer tests exist (`__tests__/` has only matching+lifecycle; AppContext transitions untested).
- Utilization record cannot be independently verified from the repo (no per-skill artifacts); taken at face value, it is still the best-evidenced part of this category.

Fix: Extend utilization record with this audit's outcome; add reducer/state tests for transition guards + persistence failure; add CI; update verification section to current truth (Windows build OK, Home-screen pending, clone binaries pending); close §3 risk register before any "production-ready" claim.

---

### Top findings (ranked)

1. **HIGH — Fresh-clone build broken + deployment view absent** (§6): 12 binary files missing from GitHub; release signed with debug keystore; no CI; stale verification docs.
2. **HIGH — No risk register; privacy boundary overstated** (§3, §7): `donor.phone` in global state, `canRevealContact` is UI convention, ARCHITECTURE claims stronger guarantee than code provides. Fictional data keeps current impact low; production impact high.
3. **HIGH — Silent persistence failure + no error boundary** (§4): `AppContext.tsx:373` swallows save errors; single-device SPOF with `allowBackup=false`; viva white-screen risk.
4. **MEDIUM — Unguarded reducer transitions** (§11): RESPOND/MARK_*/CANCEL accept illegal source states; double-donate duplicates records; expiry hydrate-only.
5. **MEDIUM — Architecture artifacts missing** (§1,2,10,14): no ADRs, options table, QA scenarios, or tradeoff matrix — one good ARCHITECTURE.md carries all of it in prose.
6. **MEDIUM — Boundary documentation inaccurate + god module** (§5): screens import domain directly despite documented direction; AppContext 563 lines mixes persistence/auth/notifications/lifecycle; validation enforced only in screens.
7. **LOW — Monolith/scalability reasoning implicit** (§9, §12): right choices, reasoning/triggers unwritten.

What is genuinely good (no inflation, evidenced): pure domain layer with centralized scoring/privacy predicate (§8 PASS), honest limitations/disclaimer, typed navigation + state API, right-sized local-first shape, skill-utilization record present at all.

### SKILL.md files actually read (15/15, in full)

- ~/workspace/custom-skills/architecture_adr_writer/SKILL.md
- ~/workspace/custom-skills/architecture_architecture_option_generator/SKILL.md
- ~/workspace/custom-skills/architecture_architecture_risk_assessor/SKILL.md
- ~/workspace/custom-skills/architecture_availability_strategy_reviewer/SKILL.md
- ~/workspace/custom-skills/architecture_component_boundary_reviewer/SKILL.md
- ~/workspace/custom-skills/architecture_deployment_view_writer/SKILL.md
- ~/workspace/custom-skills/architecture_integration_boundary_mapper/SKILL.md
- ~/workspace/custom-skills/architecture_layered_architecture_designer/SKILL.md
- ~/workspace/custom-skills/architecture_monolith_vs_modular_monolith_reviewer/SKILL.md
- ~/workspace/custom-skills/architecture_quality_attribute_scenario_writer/SKILL.md
- ~/workspace/custom-skills/architecture_runtime_view_writer/SKILL.md
- ~/workspace/custom-skills/architecture_scalability_hotspot_detector/SKILL.md
- ~/workspace/custom-skills/architecture_service_decomposition_advisor/SKILL.md
- ~/workspace/custom-skills/architecture_tradeoff_analysis_writer/SKILL.md
- ~/workspace/custom-skills/enterprise_engineering_orchestration/SKILL.md



---

## Category: Superpowers workflow (11)

## BloodBridge — Superpowers Workflow Skills Audit

Target: `~/workspace/bloodbridge-app` (React Native 0.89.1, TypeScript, Android-first semester MVP).
Category: the 11 Superpowers process/workflow skills in `~/workspace/custom-skills/`.
Method: each `SKILL.md` read in full; app code/tests/docs inspected; verification commands rerun fresh (below). Process evidence is judged from artifacts + known history (proposal-first, canonical PDF chosen, domain tests, Metro port episode, GitHub state). Where process evidence is absent/unverifiable from artifacts, this audit says so rather than assuming. Audit only — no app code changed.

Context that matters for fairness: the Superpowers skills were installed text-only on 2027-01-01, the same day the app was built, and `docs/ARCHITECTURE.md:63-82` (skill-utilization record) lists exactly **one** of the 11 — `superpowers_test_driven_development` — as read/applied. So for most of these skills the honest finding is "not evidenced as invoked," which is a process-record gap, not proof the underlying work is bad. MVP scope is context, not an automatic pass.

### Verification commands rerun (fresh, this audit)

Run in `~/workspace/bloodbridge-app`:

| Command | Result | Exit |
|---|---|---|
| `npm test` | **101 passed, 101 total; 2 suites passed** (`__tests__/matching.test.ts`, `__tests__/lifecycle.test.ts`); 0 snapshots; 4.445 s | 0 |
| `npm run typecheck` (`tsc --noEmit`) | Clean, no output/errors | 0 |
| `npm run lint` (`eslint .`) | **0 errors, 32 warnings**: 31× `react-native/no-inline-styles`, 1× `react/no-unstable-nested-components` at `App.tsx:67` (component defined during render inside `MainTabs`) | 0 |

Notes:
- The 101 tests come from 31 `it(...)` declarations; 72 of the 101 are generated by the compatibility loops in `__tests__/matching.test.ts:47-60` (64 donor→patient combinations + 8 `compatibleDonorGroups` chart checks). That is legitimate exhaustive coverage of the chart, but "101 tests" should not be read as 101 distinct behaviours.
- README's claim "`npm run lint` — ESLint, 0 errors (inline-style warnings only)" (`README.md:158`) is **inaccurate**: one of the 32 warnings is `react/no-unstable-nested-components` (`App.tsx:67`), a real render-identity issue (tab icon component recreated per render), not an inline style.
- Local `~/workspace/bloodbridge-app` is **not a git repository** (`git status` → fatal). The only VCS record is the public GitHub repo (main, commit `a61ef8aa`, per task history), which is missing 12 binary files, so a fresh clone cannot build Android as-is.
- Only two Markdown files exist in the project: `README.md` and `docs/ARCHITECTURE.md`. No `docs/superpowers/specs/`, no `docs/superpowers/plans/`, no `.superpowers/` ledger/workspace.

### Summary table

| # | Skill | Verdict | Severity of gap |
|---|---|---|---|
| 1 | superpowers_using_superpowers | PARTIAL | medium |
| 2 | superpowers_brainstorming | PARTIAL | medium |
| 3 | superpowers_writing_plans | FAIL | medium |
| 4 | superpowers_executing_plans | FAIL | medium |
| 5 | superpowers_subagent_driven_development | NOT APPLICABLE | low (choice unrecorded) |
| 6 | superpowers_dispatching_parallel_agents | NOT APPLICABLE | none |
| 7 | superpowers_test_driven_development | PARTIAL | high |
| 8 | superpowers_systematic_debugging | PARTIAL | medium |
| 9 | superpowers_requesting_code_review | FAIL | high |
| 10 | superpowers_receiving_code_review | NOT APPLICABLE | none (applies to this audit's findings) |
| 11 | superpowers_verification_before_completion | PARTIAL | medium |

**Counts: PASS 0 · PARTIAL 5 · FAIL 3 · NOT APPLICABLE 3 (of 11).**

No PASS is deliberate, not harshness for its own sake: every applicable skill has at least one material, evidenced gap (untested state layer, no plan/ledger/review artifacts, inaccurate lint claim, unresolved Metro confirmation). The two strongest areas — domain TDD and honest verification reporting — are genuinely good and are credited as such under PARTIAL.

---

### 1. superpowers_using_superpowers — PARTIAL (medium)

**Skill requires:** invoke any skill with even a 1% chance of applying *before* any response/action; announce "Using [skill] to [purpose]"; process skills first (brainstorming for "build X", systematic-debugging for "fix this bug"); checklist → todo per item.

**Evidence for:** Skill routing demonstrably happened at the ecosystem level: `docs/ARCHITECTURE.md:63-82` records skills read/applied (orchestration, layered architecture, TDD, design, accessibility, security) and skills skipped with reasons. That is the spirit of this skill — deliberate selection, not random action.

**Gap:** Of the 11 Superpowers skills, only TDD is recorded as invoked. There is no artifact evidence that brainstorming, writing-plans, executing-plans/SDD, requesting-code-review, or verification-before-completion were invoked as skills (even where the behaviour partially happened, e.g. verification). No "Using [skill]…" announcements or per-skill checklists survive in artifacts — unverifiable either way from the repo. The skill's own red-flag table ("I remember this skill", "this doesn't need a formal skill") is exactly the failure mode a same-day install invites.

**Fix:** For the next feature/fix, record invocation in the skill-utilization record *as it happens* (skill, purpose, checklist outcome), starting with brainstorming/systematic-debugging as the process entry point. Do not backfill this build's record as if skills were invoked when they weren't.

### 2. superpowers_brainstorming — PARTIAL (medium)

**Skill requires:** understand what/why before building; lay out 2–3 approaches in their own message and have the human pick; write a design doc (project-size: `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md`, committed by path); builder-check subagent for a project; hard gate — nothing built until the human approves the design; then invoke writing-plans and no other skill.

**Evidence for:** This was genuinely proposal-first. A complete proposal existed before code; a real conflict between two proposal versions (weights 35/30/15/12/8 + B+ demo in the polished PDF vs 30/25/15/15/10/5 + A+ demo in the pasted text) was surfaced and the canonical source explicitly chosen and recorded (`docs/ARCHITECTURE.md:6-7`, `README.md:3-6`). Baba chose to start the React Native build and chose the public-repo route — human decisions at the right points. Alternatives were considered and rejected with reasons (`docs/ARCHITECTURE.md:43-45`: backend/Firebase, microservices, credential storage; decisions 1–7 at lines 25–41).

**Gap:** No design doc in the prescribed form/location, no approaches message with a recorded human pick between implementation approaches (the recorded picks are scope/canonical-source/repo-visibility, not architecture approaches), no builder-check, and the hard gate is unverifiable from artifacts — `docs/ARCHITECTURE.md` (mtime after the code) reads as a design *record*, not an approved pre-build design. The proposal PDF lives outside the repo (`~/workspace/user/files/bloodbridge-complete-project-proposal.pdf`), so the repo alone does not carry its spec.

**Fix:** Copy or link the canonical proposal into the repo (or a `docs/specs/` summary pinning weights/demo/cooldown/disclaimer) so the spec travels with the code; for the next substantial feature, run the approaches → design doc → approval gate explicitly and commit the doc by path.

### 3. superpowers_writing_plans — FAIL (medium)

**Skill requires:** a saved implementation plan at `docs/superpowers/plans/YYYY-MM-DD-<feature-name>.md` with the mandated header (goal, architecture, tech stack, spec path, global constraints, review focus), bite-sized checkbox tasks each with files/interfaces/RED-GREEN steps/expected outputs/commit step, self-review against the spec, and an execution-method handoff.

**Evidence:** None. No plan file exists anywhere in the project (only `README.md` + `docs/ARCHITECTURE.md`). The proposal is a product spec, not an implementation plan: it does not name files, interfaces, test cases per task, or commit steps. An engineer who had not seen this codebase could not rebuild it task-by-task from the artifacts — which is precisely the test this skill sets.

**Impact:** Medium, not critical — the MVP got built and is well documented after the fact. But there is no plan to audit execution against, no review-focus list of untested failure modes (which would likely have named the untested reducer/persistence and fresh-clone build), and no recorded execution-method choice (see §4/§5).

**Fix:** Do not fabricate a retrospective plan dressed as contemporaneous. For the next feature, write the plan in the prescribed format before code; optionally add a clearly-labelled retrospective implementation record for this build if viva documentation needs it.

### 4. superpowers_executing_plans — FAIL (medium)

**Skill requires:** execute a written plan inline, task by task; never on main (branch first unless the human explicitly asked for main); isolated worktree; ledger at `.superpowers/sdd/<plan>/progress.md` with rulings for every deviation; TDD per task with watched RED; per-task completion contract with test evidence; one fresh-context whole-branch review at the end; rulings/deferred minors in the final message.

**Evidence for (partial behaviours):** Continuous execution to a complete MVP; at least one genuine ruling recorded (canonical PDF over conflicting text version, `docs/ARCHITECTURE.md:6-7`); verification evidence reported with commands (README verification section).

**Gap:** The skill's core artifacts are all absent: no plan to execute (§3), no ledger, no `.superpowers/` workspace, no per-task commits (local tree is not even a git repo; GitHub received 59 text files pushed to **main** in essentially one push over the provider's initial README commit, then one follow-up commit for `scripts/watch-logs.ps1`). "Never on main" was not followed and no explicit main-consent is recorded in artifacts. No final whole-branch fresh review occurred before the push (see §9).

**Fix:** Next plan: branch/worktree first, ledger from Task 1, commit per task, final review before merge. For this repo specifically, initialise/track the local tree properly so history exists where the work happens, and complete the GitHub clone (12 missing binaries) so "main" is actually buildable.

### 5. superpowers_subagent_driven_development — NOT APPLICABLE (low)

**Skill requires (when chosen):** fresh implementer subagent per task with brief/report files, task review (spec + quality) after each, fix loops, ledger, final whole-branch review; never parallel implementers.

**Judgement:** SDD and executing-plans are alternatives chosen at the writing-plans handoff. No plan/handoff exists, so neither was formally chosen; the build was in fact single-builder inline work, audited under §4. Marking SDD FAIL as well would double-count the same missing plan. There is no evidence of per-task implementer/reviewer dispatch, briefs, or review packages — nor was there a requirement to use this path if inline was the intent.

**Residual gap (low):** the execution-method choice itself was never recorded, which is a writing-plans handoff failure (§3), not an SDD failure. Note: this current multi-auditor audit is subagent work, but it is post-hoc review, not SDD execution of the build, and earns the project no credit here.

**Fix:** Record the chosen execution method in the next plan's handoff; if SDD is chosen, the ledger/brief/review-package discipline applies in full.

### 6. superpowers_dispatching_parallel_agents — NOT APPLICABLE (none)

**Skill requires (when triggered):** one agent per independent problem domain for 3+ unrelated failures/subsystems, focused self-contained prompts, parallel dispatch, then integration verification. Explicitly *not* for related failures, shared state, or exploratory debugging.

**Judgement:** No triggering situation is evidenced in the build history: the one significant debugging episode (Metro port, §8) was a single related issue, and the build itself was one tightly-coupled codebase where parallel implementers would have shared state. Not dispatching was correct per the skill's own "when NOT to use" rules. No gap.

### 7. superpowers_test_driven_development — PARTIAL (high)

**Skill requires:** iron law — no production code without a failing test first; watch RED fail for the expected reason; minimal GREEN; refactor; every new function/method has a test; real code over mocks; edge cases/errors covered; pristine output.

**Evidence for (strong, in the domain layer):** `docs/ARCHITECTURE.md:70-71` records domain tests written first, watched fail, then implemented to green. The tests themselves are good TDD artefacts: real production code, **zero mocks** (no `jest.mock` anywhere in `__tests__/`), behaviour-describing names (`__tests__/matching.test.ts:116` "Donor A scores exactly 98 (35+30+15+10+8)", `:194` O- preservation, `:76` cooldown boundary "on the day is eligible"; `__tests__/lifecycle.test.ts:43-48` contact-reveal privacy), exhaustive 64-combination compatibility chart (`matching.test.ts:35-60`), leap-year/month/year boundary cases (`:63-80`), hard-filter exclusion reasons (`:148`), score cap and deterministic tie-breaking (`:243`, `:254`). Rerun: 101/101 pass.

**Gaps:**
1. **Coverage stops at the domain boundary.** Tests import only `src/domain/matching.ts` and `src/domain/lifecycle.ts`. Untested production code includes the entire state layer — `src/state/AppContext.tsx` (563 lines, 12-action reducer at `:110`, AsyncStorage hydration/persistence/expiry sweep) — plus `src/domain/seed.ts` (485 lines), all screens/components (~2,900 lines), and `App.tsx`. The skill's checklist ("every new function/method has a test") is not met; accept/decline/arrive/donate/cancel/reset transitions and persistence are core lifecycle behaviour with no automated test.
2. **The viva demo itself is unpinned.** The 98/75/72 scenario is tested with hand-built donor fixtures, not against the actual seed data. If `seed.ts` drifts, the README walkthrough breaks and no test notices.
3. **RED evidence is self-reported and weak-form.** The recorded RED was "module-not-found" (`docs/ARCHITECTURE.md:70-71`) — an import error, which the skill's Verify-RED step distinguishes from a test failing because the feature is missing. File mtimes (tests and domain files within the same second, batch-copied) cannot independently corroborate test-first order. This audit cannot verify RED was watched per behaviour; it can only verify the claim was recorded.
4. **Some tests bundle behaviours** the skill says to split: `lifecycle.test.ts:115` (bad units + missing hospital + past required-by in one test), `matching.test.ts:148` (five exclusion reasons in one test), `:127` (two scores in one test). Minor, but contrary to "one behaviour / 'and' in name? Split it."
5. **Output is not pristine:** lint carries 32 warnings (§11), including the non-style `App.tsx:67` warning.

**Severity high** because the untested reducer/persistence layer is where a demo-breaking or data-corrupting bug would live, and the project claims TDD as an applied skill — the claim currently holds for ~445 lines of domain code, not for the app.

**Fix:** Add reducer tests (extract/export the reducer or test through the provider) for create/respond/arrive/donate/cancel/expire/reset and corrupt-storage fallback; add a seed-scenario test asserting the seeded B+ demo ranks 98/75/72 with the documented hidden-donor reasons; split the bundled tests; fix or explicitly waive the `App.tsx:67` warning. For future work, RED should be an assertion failure against a stub, not module-not-found.

### 8. superpowers_systematic_debugging — PARTIAL (medium)

**Skill requires:** no fixes without root-cause investigation; reproduce consistently; gather evidence per component boundary; single hypothesis, minimal test, one change at a time; failing test before fix; verify fix and no regressions; 3+ failed fixes → question architecture; if truly environmental, document investigation + add logging/monitoring.

**Evidence for:** The Metro episode was diagnosed to a plausible root cause (port 8081/8082 mismatch behind "Unable to load script from Metro"), not random thrashing, and it produced durable instrumentation: `scripts/watch-logs.ps1` (realtime logcat watcher, pushed and verified at commit `a61ef8aa`) plus a README debugging section covering Metro terminal, logcat, and Android Studio Logcat. That matches the skill's "document + add monitoring" outcome for an environment-class issue. The GitHub missing-binaries issue likewise has a correctly identified root cause (connector push excluded 12 binary files) rather than a mystery.

**Gaps:**
1. **Verification phase incomplete:** the episode ends at "Metro reset-cache Dev server ready on 8081" with app reload / Home-screen confirmation still pending. Per Phase 4, the fix is not verified until the original symptom is shown resolved; a ready bundler is not a rendered Home screen. The reset-cache step was also bundled with the port correction, so which change mattered is unisolated (one-variable rule).
2. **No recorded hypothesis/reproduction/failing-test artifact** for the episode; the investigation trail lives in chat history, not the repo (no debugging log/notes file).
3. **Known root cause left unfixed:** the 12 missing binaries mean a fresh GitHub clone does not build — diagnosed but not closed, with no tracked issue/record in the repo warning a cloner.
4. **Evidence-swallowing in code:** `src/state/AppContext.tsx:373` — `AsyncStorage.setItem(...).catch(() => {})` silently discards persistence failures, the opposite of the skill's gather-evidence stance; a failed save would present as mysteriously lost state with no log.

**Fix:** Close the Metro loop with the pending reload/Home confirmation and record the outcome; add a short debugging/known-issues note to the repo (port rule, missing-binaries warning until fixed, then fix the clone); log persistence errors (at minimum `console.warn`) instead of swallowing them.

### 9. superpowers_requesting_code_review — FAIL (high)

**Skill requires:** mandatory review after completing a major feature and before merge to main; dispatch a fresh reviewer subagent with crafted context (description, plan/requirements, BASE_SHA, HEAD_SHA) — never session history; fix Critical immediately, Important before proceeding; never skip because "it's simple."

**Evidence:** No review artifact exists: no PR, no reviewer dispatch record, no findings list, no BASE/HEAD review range. The major feature (the whole MVP) was pushed directly to main on GitHub. Independent re-verification of test/typecheck/lint counts did happen, but re-running the author's own checks is not a code review — it cannot catch spec gaps, untested layers, or a non-building clone. This present audit is the first evidenced fresh-context review, and it is post-merge by construction; it does not retroactively satisfy "before merge to main."

**Severity high:** a pre-merge review with a fresh-clone check would very likely have caught the 12 missing binaries (clone doesn't build), the untested state layer, and the inaccurate lint claim — all still open.

**Fix:** Treat this audit's findings as the (late) review and work them through §10's discipline; for all future merges, branch + reviewer dispatch with BASE/HEAD SHAs before main, including a fresh-clone build check in the review package.

### 10. superpowers_receiving_code_review — NOT APPLICABLE (none — applies now)

**Skill requires (when feedback arrives):** read fully, restate, verify against codebase reality before implementing, evaluate technically, no performative agreement ("You're absolutely right!"), clarify unclear items before implementing any, implement one item at a time testing each, push back with technical reasoning when wrong, YAGNI-check "proper" features.

**Judgement:** No code-review feedback was received during the build (§9), so there is nothing to grade — neither compliance nor violation is evidenced. The canonical-PDF conflict resolution shows verify-before-building behaviour, but that was spec reconciliation, not review feedback, and earns no credit here.

**Forward note:** This skill becomes applicable the moment this audit's findings are acted on. Expected handling: verify each finding against the code (several are directly checkable, e.g. `App.tsx:67`, `AppContext.tsx:373`), clarify anything unclear before batch-fixing, fix blocking items first (clone binaries, reducer/seed tests), test each fix individually, and push back with evidence where a finding is wrong.

### 11. superpowers_verification_before_completion — PARTIAL (medium)

**Skill requires:** iron law — no completion claims without fresh verification evidence; identify the proving command, run it in full, read output/exit code, then claim with evidence; requirements checked line-by-line, not just "tests pass"; agent success reports independently verified (VCS diff), not trusted.

**Evidence for (genuinely strong):** `README.md:148-163` is a model of the honest half of this skill: it states the build VM has no Java/Android SDK so APK/emulator "could not be proven there," lists exactly what was verified with commands, and leaves emulator acceptance explicitly pending rather than implying completion. Claims match fresh reruns in this audit exactly: 101 tests pass, typecheck clean, lint 0 errors. Test results were also independently re-verified during the build history rather than taken from the builder's word. Gradle BUILD SUCCESSFUL on Windows was reported as such, with Home-screen confirmation still flagged pending — claim scoped to evidence.

**Gaps:**
1. **Inaccurate lint claim:** "0 errors (inline-style warnings only)" (`README.md:158`) — actually 31 inline-style warnings **plus** `react/no-unstable-nested-components` at `App.tsx:67`. Small, but this skill's whole point is that claims match output exactly.
2. **Push verified, clone not:** GitHub state was verified as "59 text files pushed on main," but the completion-relevant claim for a public repo is "a fresh clone builds" — which is false (12 binaries missing) and was not part of the verification. Verification checked the author's side of the boundary, not the consumer's.
3. **Requirements not line-by-line:** no checklist mapping proposal requirements → evidence exists in artifacts; "101 tests passing" stands in for requirement verification, which the skill explicitly lists as insufficient ("Requirements met → line-by-line checklist; tests passing ✗"). The untested reducer/seed (§7) is the concrete hole this would have exposed.
4. **Bundle claim not rerun here:** `npm run bundle:android` success is recorded in README/ARCHITECTURE but was outside this audit's mandated commands; it is taken as recorded, not freshly verified.

**Fix:** Correct the README lint line (or fix `App.tsx:67` and recount); add fresh-clone build to the verification set once binaries are restored; add a proposal-requirements checklist with per-item evidence (test name, screen, or "pending: emulator") to `docs/ARCHITECTURE.md` or README.

---

### Top findings (cross-skill)

1. **No plan, ledger, branch, or pre-merge review artifacts exist** (writing-plans FAIL, executing-plans FAIL, requesting-code-review FAIL). The build was single-pass to main; the process record is a post-hoc architecture doc. This is the category's central gap.
2. **TDD is real but domain-only** (PARTIAL/high): exemplary 101-test domain suite, zero tests for the 563-line state/reducer/persistence layer, seed scenario, or any screen. The claimed skill covers the purest ~10% of the code.
3. **Verification reporting is honest but imperfect** (PARTIAL): exact test/typecheck claims and openly-pending emulator acceptance, undermined by the inaccurate "inline-style warnings only" lint claim and a public repo whose fresh clone cannot build (12 missing binaries) — verified from the pusher's side only.
4. **Metro debugging reached root cause + instrumentation but not verified resolution** (PARTIAL): port mismatch identified, `watch-logs.ps1` added, Home-screen confirmation still pending; plus a silent `.catch(() => {})` on persistence (`AppContext.tsx:373`) that will hide the next failure.
5. **Only 1 of 11 Superpowers skills is recorded as invoked** (using-superpowers PARTIAL): skill selection happened at ecosystem level, but the Superpowers process chain (brainstorm → plan → execute → review → verify) was not run as a chain. Brainstorming's substance (proposal-first, canonical-source ruling) is PARTIAL credit; its form (design doc, approval gate) is absent.
6. **Correctly not used:** dispatching-parallel-agents and subagent-driven-development were not triggered/chosen — NOT APPLICABLE, no penalty. Receiving-code-review becomes applicable to this audit's findings.



---

## Category: Security (6)

## BloodBridge — Security Skills Audit

Target: `~/workspace/bloodbridge-app` (React Native 0.89.1 / TypeScript, local-first semester MVP, public GitHub repo per brief). Audit only; no code changed. All 6 SKILL.md files read in full; insecure-defaults reference categories and Cloudflare DESKTOP-MOBILE-AND-LOCAL-IPC companion also read. No real secret values are printed in this report (none found; the only credential literals are the standard public Android debug-keystore values, described by location only).

### Cross-cutting evidence base (checked once, cited per skill)

- **Secrets sweep:** grep for api-key/secret/token/password/credential/bearer/private-key patterns across `src/`, `App.tsx`, `index.js`, `android/`, `scripts/`, `docs/`, `README.md`, `app.json` → no API keys, tokens, or real credentials. Only hits: form-state password handling and the standard debug signing config in `android/app/build.gradle:88-94`. No `.env*` files exist.
- **Network:** zero `fetch`/`axios`/`XMLHttpRequest`/`WebSocket`/http(s) URLs in app code. Only outbound action is `Linking.openURL('tel:...')` at `src/screens/RequestScreens.tsx:330`, fed by a seeded fictional number with dashes stripped. No WebView, no deep-link scheme, no eval/Function/innerHTML, zero `console.*` calls in `src/`/`App.tsx`.
- **Storage:** entire app state (user profile incl. name/email/phone/blood group, all donors incl. phone numbers, requests incl. patient code/contact person/notes, responses, donations, notifications) is JSON-serialised **unencrypted** to AsyncStorage under one key (`src/state/AppContext.tsx:33`, `:373`). Passwords are never in state (form state only, `src/screens/AuthScreens.tsx:75,137`; comment `AppContext.tsx:371`). Hydration trusts stored JSON after only an `Array.isArray(parsed.donors)` check (`AppContext.tsx:343-346`); corrupt JSON falls back to seed.
- **Auth:** simulated. Any well-formed email + ≥6-char password signs in (`AuthScreens.tsx:79-82` → `AppContext.tsx:396-414`); one-tap demo sign-in (`AppContext.tsx:380-394`); every identity is the same `id: 'demo-user'`. Clearly labelled demo in UI (`AuthScreens.tsx:96,175`; `ProfileScreens.tsx:471-475`).
- **Contact reveal:** domain predicate `canRevealContact` (`src/domain/lifecycle.ts:10-20`) returns true only for accepted/arrived/donated; both render sites gate on it (`RequestScreens.tsx:218,245`, `DonorScreens.tsx:173,238`); tested (`__tests__/lifecycle.test.ts:42-52`). **But** every donor's phone is already on-device in seed/state (`src/domain/seed.ts:21-25,51ff`; `types.ts:47-48`), so enforcement is presentation+domain-predicate only, not data withholding. README/ARCHITECTURE overstate this ("enforced … not just visually", `README.md:44-47`; "a UI change cannot accidentally leak them", `docs/ARCHITECTURE.md:20-21`) — any future UI code reading `donor.phone` directly leaks it; nothing structural prevents that.
- **Seed data:** 19 fictional donors, phones generated as `0300-00000xx` (`seed.ts:21-25`), fictional hospital, disclaimer comment `seed.ts:27-31`. Names are plausible Pakistani names but paired with impossible numbers — acceptable. 14 donors flagged `verified: true` in seed; UI labels it "Verified (demo)" (`DonorScreens.tsx:191`).
- **Medical disclaimer:** present and good — `README.md:15-18`, welcome screen (`AuthScreens.tsx:64-66`), Home (`HomeScreen.tsx:180`), About & Safety (`ProfileScreens.tsx:457-458,466-468` incl. "contact hospital/emergency services, do not wait for an app").
- **Android:** only permission is `INTERNET` (`AndroidManifest.xml:3`) despite zero network use; `allowBackup="false"` (`:10`, good); only exported component is the launcher activity (`:20`, correct); `usesCleartextTraffic` is a manifest placeholder (`:12`) whose release value depends on the RN Gradle plugin (not verified in a merged manifest — no Android SDK here). Release build is signed with the **debug keystore** (`android/app/build.gradle:98-104`, template comment acknowledges production needs its own) and `enableProguardInReleaseBuilds = false` (`build.gradle:58`). `.gitignore` ignores `*.keystore` **but re-includes `!debug.keystore`** (RN template default), so a future `git add .` would commit the keystore to the public repo; per brief it is currently excluded from GitHub but present in the local project/zip.
- **Validation:** domain validators exist and are used (`lifecycle.ts:87-151`; call sites `AuthScreens.tsx:79,145`, `RequestFlowScreens.tsx:69`): units 1–10, future required-by, notes ≤300 chars, email shape, PK mobile pattern, password ≥6. Gaps: **no `maxLength` anywhere** (0 hits) and no length caps on patientCode/hospital/contactPerson/name/city/area; Settings save does not validate phone format (`ProfileScreens.tsx:210-228`) although sign-up does; email regex is permissive (fine for demo).
- **Lifecycle/privacy:** sign-out only nulls the user (`AppContext.tsx:524`); requests, patient details, donations and notifications persist in AsyncStorage and are visible to the next sign-in on the same device (same `demo-user` id). No delete-my-data/account-erasure path (only Reset Demo, which keeps the user, `AppContext.tsx:118-121`). No retention limit.
- **Dependencies:** small, current dependency set with committed `package-lock.json` (`package.json`); no CI (`.github/` absent), no audit script. `npm audit` was attempted and blocked by registry policy (403), so advisory status is **unverified**, not clean.

---

### 1. security_and_hardening — PARTIAL

**Passing evidence:** no secrets in source; passwords never stored (better than hashing for a demo — nothing to leak); input validated in the domain layer at form boundaries; no injection/XSS/eval surface; no sensitive logging (no logging at all); fictional seed data; medical disclaimer; privacy predicate in domain layer with tests; `allowBackup=false`.

**Gaps:**
| # | Gap | Severity | Fix |
|---|---|---|---|
| 1.1 | Real user-entered PII/health-adjacent data (name, email, phone, blood group, patient code, hospital, notes) stored **plaintext** in AsyncStorage (`AppContext.tsx:373`). App-sandbox + allowBackup=false mitigate other-app/backup extraction, but rooted/forensic/shared-device access reads everything. Forms invite a real phone number (`AuthScreens.tsx:197-200`). | Medium | For MVP: warn "use demo details" on sign-up/settings, or store via encrypted storage (e.g. MMKV encryption / Keychain-Keystore-backed). Production: server-side with field-level access control. |
| 1.2 | Auth is fail-open by design: any email + 6-char password, demo button, shared `demo-user` id (`AppContext.tsx:380-414`). Justified and labelled for a semester demo; **critical if ever deployed as-is**. Password minimum 6 is also below modern guidance, though moot since unchecked/unstored. | High (deployment) / Low (current demo) | Keep demo labelling; before any real deployment replace with verified accounts + server auth; raise minimum and check against breached-password lists if passwords are ever real. |
| 1.3 | Contact-reveal is not a data boundary: all donor phones ship in the bundle/seed and sit in state (`seed.ts:21-25`). In production this defeats the headline privacy feature entirely (any client can read every number). | High (deployment) / Low (fictional data now) | Production: server withholds phone until acceptance, returns it per-request only. Now: correct the overclaim in README/ARCHITECTURE. |
| 1.4 | No deletion/retention: sign-out retains prior requests/patient data for the next user of the device (`AppContext.tsx:524`); no erase path. Skill's privacy section (minimise, retention, deletion) unmet for user-entered data. | Medium | Clear or partition state on sign-out; add "Delete my data" that removes the AsyncStorage key; state retention in About screen. |
| 1.5 | Unbounded text inputs (no maxLength, no caps except notes) → local storage bloat / UI breakage; Settings phone unvalidated (`ProfileScreens.tsx:210-228`). Self-impact only. | Low | Add maxLength + domain caps for all fields; reuse `validateAuthInput` phone rule in Settings. |
| 1.6 | Dependency audit not run in CI and unverifiable here (registry 403); no `.github` workflows. Skill: native audit against lockfile before release. | Low | Add CI with `npm audit` + typecheck/test; triage by reachability. |
| 1.7 | `INTERNET` permission with zero network use (`AndroidManifest.xml:3`) — least-privilege miss, template default. | Low | Remove until a backend exists (Metro dev needs it in debug; use a debug-only manifest overlay). |

### 2. security_audit_context_building — PARTIAL

**Evidence:** `docs/ARCHITECTURE.md` gives layers, dependency direction, key decisions and rejected alternatives — a usable orientation dossier at system level. Domain rules are small, pure and test-covered, so invariants are traceable (e.g. reveal predicate, lifecycle derivation).

**Gaps:**
| # | Gap | Severity | Fix |
|---|---|---|---|
| 2.1 | No per-function invariant/assumption records; the one security-critical assumption — "UI change cannot leak phone numbers" (`ARCHITECTURE.md:20-21`) — is **unenforced: nothing found** that withholds `donor.phone` from presentation code. The skill's core output (assumptions marked `nothing found`, open questions) does not exist in the repo, and the doc asserts the opposite of the traceable truth. | Medium | Add a short `docs/SECURITY-CONTEXT.md`: invariants with file:line, assumptions with what enforces each (or "nothing found"), open questions (merged-manifest cleartext value, dependency advisories). Correct the leak claim. |
| 2.2 | Trust boundaries (device storage, simulated roles, tel: intent) are implicit, never enumerated for a future auditor. | Low | One boundary table in the same doc. |

### 3. security_differential_review — NOT APPLICABLE

The skill explicitly says not to use it for greenfield code with no baseline, and there is no PR/diff in scope. The local checkout has no `.git` directory, so git-history/blame phases cannot run here; the public repo's commits (per brief, HEAD `a61ef8aa`) were not diff-reviewed in this audit. No verdict on change-level regressions is claimed. When the next change lands, this skill applies — high-risk files to watch: `src/domain/lifecycle.ts` (reveal/validation), `src/state/AppContext.tsx` (persistence/auth), `android/app/build.gradle` + manifest (signing/permissions).

### 4. security_insecure_defaults — PARTIAL

Manual sweep per the skill's Muse adaptation, across its six reference categories (default-credentials, fallback-secrets, fail-open, permissive-access, weak-crypto, debug-features), each candidate traced to the decision it reaches:

- **Default credentials — CONFIRMED (conditional):** release build signs with the debug keystore whose credential literals are the standard public template values (`android/app/build.gradle:88-94,103`). Harmless for a debug semester build; if a release APK signed this way were distributed, anyone could sign a malicious "update" — update-trust failure. **Severity: High if distributed, Low now.** Fix: generate a real release keystore outside the repo, inject via gradle properties/env, fail the release build if absent.
- **Fail-open — CONFIRMED by design:** authentication accepts anything well-formed and donor accept/decline can be simulated by the requester (`RequestScreens.tsx` simulate actions; labelled in UI). This is the demo's stated design, not a hidden default — but it is exactly the pattern this skill flags, and it must not survive into any real deployment. **Severity: Low now / Critical if deployed.** Fix: gate simulation behind a build flavour/`__DEV__`-style flag that a release build cannot enable.
- **Permissive access — minor:** `INTERNET` permission unused; `!debug.keystore` gitignore exception makes the keystore committable to the public repo (currently excluded per brief; debug key secrecy is nil, but committing it normalises keystore-in-repo and the zip already carries it). **Severity: Low.** Fix: remove the `!debug.keystore` exception; remove INTERNET or move to debug manifest.
- **Fallback secrets:** none — no env vars, no signing/session/token machinery to fall back. **Pass.**
- **Weak crypto:** none — no hashing/encryption primitives at all (passwords unstored rather than weakly hashed). **Pass** for scope; note absence of encryption-at-rest is finding 1.1, not weak crypto.
- **Debug features:** no debug endpoints/flags/stack-trace exposure in app code; `scripts/watch-logs.ps1` streams logcat to a local `logs/` file (gitignored) — operator tool, no app-side exposure; app emits no logs. ProGuard/minify off in release (`build.gradle:58`) is a hardening default, not a debug leak. **Pass with Low note:** enable minify for any distributed build.
- **Good defaults present:** `allowBackup=false`, only launcher exported, iOS ATS arbitrary loads off (`ios/BloodBridge/Info.plist:32-33`).

### 5. security_threat_modeling — FAIL

**Evidence:** no threat model exists — grep for threat/STRIDE/attacker/trust-boundary across README, docs and src finds nothing (only the emergency-services line, `ProfileScreens.tsx:466`). No DFD, no STRIDE worksheet, no risk register, no documented risk-acceptance for the simulated-auth / client-held-phones / plaintext-storage decisions. Informal mitigations exist (disclaimer, fictional data, reveal predicate, About & Safety boundaries `ProfileScreens.tsx:471-475`), which is why this is a documentation/process failure rather than an exploitable one — but against this skill, the artifact and the analysis are simply absent. The cost is visible: a 30-minute STRIDE pass would have caught findings 1.3/2.1 (privacy claim vs client-held data) and 1.4 (shared-device retention) at design time.

| # | Gap | Severity | Fix |
|---|---|---|---|
| 5.1 | No threat model (STRIDE/DFD/risk acceptance) for a health-adjacent app whose headline feature is a privacy guarantee. | Medium | Add `docs/THREAT-MODEL.md`: actors (requester, donor, shared-device next user, repo reader, future backend attacker), boundaries, STRIDE per boundary, explicit accepted risks for demo scope with the deployment conditions that invalidate each acceptance. |

### 6. cloudflare_security_audit — PARTIAL

Applied in guidance/focused mode with the DESKTOP-MOBILE-AND-LOCAL-IPC companion (full unit-review machinery is disproportionate for ~5.6k LOC and was not run; no target code executed).

**Boundary analysis:** realistic principals are (a) the device owner, (b) a second person using the same device/app install, (c) another app on the device, (d) a reader of the public repo. Against (c): no exported components beyond launcher, no deep links, no WebView/bridge, no IPC, `allowBackup=false` — clean. Against (d): no secrets; seed data fictional; only the debug-keystore gitignore exception is a latent issue. Against (a): everything is self-impact (state tampering via AsyncStorage can flip a response to accepted, but reveals only fictional numbers to oneself) — not a finding under this skill's discipline.

**Confirmed finding (the one real cross-principal issue):**
| # | Finding | Severity | Fix |
|---|---|---|---|
| 6.1 | **Logout/account-switch leakage:** sign-out retains requests, patient details, donations and notifications in plaintext AsyncStorage (`AppContext.tsx:373,524`); the next sign-in (any email, same `demo-user` id) sees the previous person's data. Affected principal: prior user of a shared device; data can be real if entered. | Medium | Clear/partition per-user state on sign-out; add erase-data action. |
| 6.2 | Overstated invariant in docs (README/ARCHITECTURE claim reveal is enforced beyond UI while phones are client-resident) — a stated property that does not hold, per the skill's history/invariants lens. Fictional data caps impact. | Low | Correct docs now; server-side withholding in production. |

**Needs validation (not assumed either way):** merged-manifest `usesCleartextTraffic` value in release; dependency advisories (npm audit blocked by registry policy, 403); whether the distributed zip's debug.keystore matches the public repo's exclusion (per brief it does).

---

### Summary

| Skill | Verdict | Headline |
|---|---|---|
| security_and_hardening | PARTIAL | Clean secrets/validation/no-network; plaintext PII storage, no deletion, demo auth, client-held phones |
| security_audit_context_building | PARTIAL | Architecture doc exists; key privacy assumption unenforced and misstated, no assumption register |
| security_differential_review | NOT APPLICABLE | Greenfield, no diff/baseline; no local .git |
| security_insecure_defaults | PARTIAL | Release signed with debug key; fail-open demo auth by design; gitignore keystore exception; no fallback secrets/weak crypto |
| security_threat_modeling | FAIL | No threat model/STRIDE/risk-acceptance artifact at all |
| cloudflare_security_audit | PARTIAL | One confirmed cross-principal issue (logout leakage, Medium); mobile IPC/deep-link/WebView surface clean; 3 needs-validation items |

**Counts:** PASS 0 · PARTIAL 4 · FAIL 1 · NOT APPLICABLE 1.

**Top findings:** (1) Medium — plaintext AsyncStorage PII + sign-out retention visible to next device user (1.1/1.4/6.1). (2) Medium — no threat model; privacy invariant overstated vs client-held phone data (5.1/2.1/6.2). (3) High-if-deployed — simulated fail-open auth + simulate-accept + client-resident donor phones must not reach production (1.2/1.3). (4) High-if-distributed — release APK signed with public debug keystore (skill 4). Nothing critical or exploitable in the current fictional-data demo scope; the serious items are deployment gates, and the docs should say so precisely instead of claiming enforcement that does not exist.



---

## Category: Frontend / quality / API / observability / performance / accessibility (9)

## BloodBridge — Frontend / Quality / API / Observability / Performance / Accessibility Audit

Target: `~/workspace/bloodbridge-app` (React Native 0.89.1, TypeScript, Android-first semester MVP, 19 seeded donors, AsyncStorage, context+reducer).
Method: read all 9 SKILL.md files in full (see list at end); inspected `App.tsx`, `src/theme.ts`, `src/components/{ui,cards}.tsx`, all 6 screen files, `src/state/AppContext.tsx`, `src/domain/{matching,lifecycle,types}.ts`, `src/navigation/types.ts`, lint/tsconfig/babel/metro config, `package.json`, `android/gradle.properties`, `android/app/build.gradle`.
Checks run (read-only): `tsc --noEmit` clean; `eslint App.tsx src __tests__` 0 errors / 32 warnings (all `react-native/no-inline-styles`); `jest` 101/101 passed (2 suites, domain only). Contrast ratios computed from theme hex values (WCAG relative-luminance formula). No app code changed. No device/TalkBack/rendered screenshot inspection was performed — visual and screen-reader claims below are source-level only.
Verdict scale: PASS / PARTIAL / FAIL / NOT APPLICABLE. MVP scope treated as context, not a pass.

### Summary table

| # | Skill | Verdict | Headline |
|---|--------|---------|----------|
| 1 | frontend_design | PARTIAL | Distinct blood-red identity and good copy, but default typeface, ALL-CAPS eyebrows + middle-dot meta everywhere, one rounded-card kit |
| 2 | impeccable_design | PARTIAL | Two-pass record + semantic colour genuinely applied; still one repeated card pattern, token bypass, no render verification evidence |
| 3 | react_best_practices | PARTIAL | Next.js/server half N/A; transferable re-render rules mostly unapplied (whole-state context, no memo rows, defeated useMemo) — harmless at 19 donors |
| 4 | web_design_guidelines | PARTIAL | Web-only; bundled rules file `references/command.md` is missing from the installed skill, so full compliance is unverifiable; transferable parts mixed |
| 5 | accessibility_engineering | PARTIAL | Strongest area: labels/roles/live-regions/≥48dp targets/mostly-AA contrast; fails on placeholder + input-border contrast, 32dp phone target, no a11y testing |
| 6 | code_review_and_quality | PARTIAL | Clean tsc/lint, 101 domain tests, clear layers; but `navigation: any` everywhere, impure reducer, no UI/state tests, 32 accepted lint warnings |
| 7 | api_and_interface_design | PARTIAL | Typed domain contracts are good; state API has no transition guards, no idempotency (double mark-donated double-counts), inconsistent error semantics, shallow hydration validation |
| 8 | observability_and_instrumentation | FAIL | Zero logging, zero crash reporting, no error boundary, three silent `catch {}` sites; only a dev logcat script |
| 9 | performance_optimization | PARTIAL | Lean deps/Hermes/new-arch, but measure-first workflow entirely absent: no budgets, no profiling, ScrollView+map lists, artificial 1.1s splash, ProGuard off |

Counts: **PASS 0 · PARTIAL 8 · FAIL 1 · NOT APPLICABLE 0.** Several PARTIALs are near-pass for a semester MVP (accessibility, impeccable_design, api domain layer); none is a clean PASS against its own skill's verification checklist.

---

### 1. frontend_design — PARTIAL

Applicability: written for web, but identity/typography/copy/restraint principles transfer directly to RN; hero/CSS-selector parts do not.

Evidence for:
- Subject-grounded identity: deep-red masthead `#5E0A15`, primary `#8C1220`, warm paper `#FBF7F3` (`src/theme.ts:11-28`), blood badge + score pill + urgency rail are vernacular to the domain, not generic SaaS. One dominant action per screen ("I need blood", `src/screens/HomeScreen.tsx:73-91`).
- Copy follows the skill's writing rules: active, specific CTAs ("Find smart matches", "Widen search: Across the city"), empty states give direction (`EmptyState`, `src/components/ui.tsx:340-361`), errors say what to fix (`src/domain/lifecycle.ts` validation messages), demo/simulation limits stated plainly on-screen.
- No gradients, no emoji icons (stroke SVG set, `ui.tsx:15-79`), no glassmorphism, no rainbow status colours.

Gaps:
- **Medium — typography is the platform default.** No `fontFamily` anywhere in `App.tsx`/`src`; the skill's core lever ("typography carries the personality… choose deliberately, not the default families") is unexercised. Type scale exists (`theme.ts:33-45`) but is bypassed by ~30 hard-coded `fontSize` values in screens/components.
- **Low — two named AI-default tells are systematic:** tracked ALL-CAPS eyebrow above nearly every heading (`type.eyebrow` `theme.ts:40-44`, 12 `eyebrow=` usages; skill: "avoid all caps for labels" / template chrome), and middle-dot meta strings (`·`) in 30 places (e.g. `cards.tsx:70`, explanation join in `matching.ts` `scoreDonor`). Warm-cream background `#FBF7F3` is adjacent to the skill's cluster colour `#F4F1EA` — defensible here (blood/paper brief) but worth naming.
- **Medium — SaaS-card kit:** donor, request, history, profile, notification and chart rows are all white, 1px `#E4D5CE` border, `radius.lg/md` (20 usages of those two radii), no shadow variation. The skill: "content chopped into identical rounded cards, one border-radius on everything."
- **Low — no motion at all.** No `Animated`/`LayoutAnimation` anywhere; the one orchestrated moment (splash) is static for a forced 1100ms (`App.tsx:99`). Reduced-motion is trivially satisfied, but action-answering motion (accept → phone reveal, the emotional peak of the flow) is absent.
- **Low — hard-coded hex outside tokens:** `#F3C6CC`/`#F7E3E6`/`#E9B9C0` repeated in `App.tsx:215,229`, `AuthScreens.tsx:256,267,277`, `HomeScreen.tsx:196,206`, `RequestScreens.tsx:445`; placeholder `#A08B90` at `ui.tsx:182`. Palette is 17 named tokens plus these orphans.

Fix: pick/embed one display face (or explicitly record "system font" as a decision with a stronger weight/size scale), add `onDark`/`onDarkMuted`/`placeholder` tokens and delete orphan hexes, vary card treatment by component (ledger row vs panel vs chart), drop eyebrows on secondary screens, add one purposeful accept/reveal transition honouring reduced-motion.

### 2. impeccable_design — PARTIAL

Applicability: Baba's own skill, written for web/Space dashboards; surface-type, anti-slop, semantic-colour and two-pass rules transfer to RN. This is the skill the app was explicitly built against, and it shows.

Evidence for:
- Two-pass record exists and is specific: `src/theme.ts:1-10` header + `docs/ARCHITECTURE.md` "Design record" (emergency-operate surface, masthead, KPI strip, ledger rows, urgency rail, score bars; anti-slop removals listed).
- Semantic colour only: critical red / urgent amber / planned slate / success green (`ui.tsx:257-265` `URGENCY_STYLE`, status badge `ui.tsx:276-303`); flat solid buttons; no neon/gradient/glow/emoji; hierarchy is clear (display 32 → title 24 → heading 18 → body 16).
- Components do have distinct character at the top level: masthead (`HomeScreen.tsx:47-92`), KPI strip (`HomeScreen.tsx:95-112`), score-breakdown bars (`cards.tsx:118-148`), compatibility chart (`ProfileScreens.tsx:389-442`), dashed empty state (`ui.tsx:496-505`).
- Harden states present: empty states on every list, not-found states for donor/request (`DonorScreens.tsx:149`, `RequestScreens.tsx:130`), form errors, confirm dialogs for destructive actions.

Gaps:
- **Medium — anti-slop detector still hits "one repeated card pattern":** below the masthead/KPI layer, every list item is the same white bordered rounded card (see §1). `docs/ARCHITECTURE.md` claims "identical rounded cards everywhere" was removed in critique; source does not fully support that claim — radii/shadows (none) are uniform.
- **Medium — design system recorded but not enforced:** 50 inline `style={{…}}` objects, 32 `no-inline-styles` lint warnings accepted, hard-coded font sizes/hexes (above), spacing values like `paddingBottom: 44/36`, `gap: 12` repeated instead of `spacing` tokens. Skill: "reuse the recorded system on every screen; do not re-guess per component."
- **Low — single text treatment:** skill asks for multiple (serif display, mono eyebrows/numerals, sans body); app is one sans family, numerals not tabular/mono (score pill, KPI, unit panel will jitter in width).
- **Medium — verify step has no evidence:** skill requires render/inspect at multiple sizes, contrast + focus check, "ask Baba to check the exact screen." No screenshots, no small/large-width or large-font-scale check in repo; fixed-height tab bar (68dp, `App.tsx:60`) and fixed-width breakdown label (132dp, `cards.tsx:273`) are untested at 200% font scale. (Device acceptance may exist outside the repo; not evidenced in it.)
- **Low — loading state is dead code:** `PrimaryButton loading` (`ui.tsx:106-137`) is never passed by any screen; the only loading surface is the timed splash.

Fix: enforce tokens (lint-warn → fix the 32, add on-dark tokens), differentiate list-row treatments, add tabular numerals, capture phone screenshots at default + largest font scale and record the check, wire or delete the `loading` prop.

### 3. react_best_practices — PARTIAL

Applicability: Vercel React/Next.js guide. Categories 1 (waterfalls, partly), 3 (server), most of 2/6 (bundle/hydration/DOM) are NOT APPLICABLE to a local-first RN app — no SSR, no API routes, Metro not webpack. Audited on transferable rules: re-render (cat. 5), client storage (cat. 4), JS performance (cat. 7), advanced (cat. 8).

Evidence for:
- No barrel files; direct imports throughout (`bundle-barrel-imports` ✓). Lean dependency set: 8 runtime deps (`package.json`).
- No async waterfall: single `AsyncStorage.getItem` hydration (`AppContext.tsx:340-362`), debounced save (250ms, `AppContext.tsx:365-375`).
- Stable keys from entity ids everywhere; no index keys. Ternary conditional rendering predominates (`rendering-conditional-render` ✓). No components defined inside components (`rerender-no-inline-components` ✓; `PressablePhone` is module-level, `RequestScreens.tsx:324`).
- `useMemo` on the genuinely expensive derivation (ranking, `RequestFlowScreens.tsx:180-202`) and donor filtering (`DonorScreens.tsx:44-66`); `Map` lookups for donor/response by id (`js-index-maps` ✓); `Set` for declined/committed/existing ids in `rankDonors`/`notifyMoreDonors`.
- Versioned storage key `bloodbridge-state-v1` (`AppContext.tsx:32`, `client-localstorage-schema` partly ✓).

Gaps:
- **Medium — whole-state context re-renders everything.** One context carries `state` + all actions; `api` memo depends on `state` (`AppContext.tsx:517-548`), so every dispatch re-renders every `useApp()` consumer on every mounted screen. No `React.memo` on `DonorRow`/`RequestCard` (zero `memo` in codebase), inline `onPress` closures and inline `footer` JSX recreated per render. At 19 donors this is invisible; it is the first thing that breaks at real donor counts. (`rerender-memo`, `rerender-defer-reads`, `rerender-derived-state` ✗)
- **Medium — a `useMemo` that can never hit:** `SmartMatchesScreen` derives `responses` by `.filter` in render (`RequestFlowScreens.tsx:174`), then memoises `responseByDonor` on `[responses]` (`:175-178`) — new array identity every render, memo is pure overhead. Same pattern: `RequestDetailsScreen` filter at `RequestScreens.tsx:120`. The ranking memo (`:180-202`) correctly depends on `state.responses` but needs an eslint-disable to say so.
- **Low — unmemoised render-time filtering:** `HomeScreen.tsx:22-40` (three filters + eligibility scan per render), `HistoryScreen`/`ProfileScreens.tsx:33-45`, per-card `state.responses.filter(...)` inside `.map` (`HomeScreen.tsx:140,155`, `RequestScreens.tsx:90,105`) — O(requests × responses) with fresh array props defeating any future row memo.
- **Low — derived-state-in-effect:** Settings syncs cooldown text via `useEffect` (`ProfileScreens.tsx:204-206`, `rerender-derived-state-no-effect` ✗); `new Date()` called in render in 15 places (incl. every `DonorRow`, `cards.tsx:57`) making renders impure/non-deterministic.
- **Low — storage schema has version but no migration/validation:** key says `v1`, hydration accepts anything with a `donors` array (see §7); save timer not cleared on unmount and not flushed on backgrounding — last <250ms of state can be lost on kill.
- **Low — three `exhaustive-deps` disables** (`DonorScreens.tsx:65`, `ProfileScreens.tsx:338`, `RequestFlowScreens.tsx:196`) instead of restructuring deps; each is currently benign, each is a stale-closure trap for the next editor.

Fix: split context (state vs actions, or selector hook), `React.memo` rows + stable callbacks, hoist `responses` filtering into memoised selectors keyed on `state.responses`, replace disables with correct deps, add schema-version check + migration stub at hydration.

### 4. web_design_guidelines — PARTIAL (partial applicability; rules file missing)

Applicability: **the skill as installed cannot be fully applied** — `SKILL.md` instructs reading bundled `references/command.md`, but `~/workspace/custom-skills/web_design_guidelines/` contains only `SKILL.md` + `skill.yaml`; the guidelines snapshot is absent. That is an installation gap, not an app defect, but it means "compliance with Web Interface Guidelines" is unverifiable from the skill. Verdict is on the transferable interface principles (forms, focus, contrast, touch, semantics) only. Web-only rules (hover, keyboard focus rings, `prefers-reduced-motion` media query, URL/SEO, semantic HTML) are NOT APPLICABLE to RN; their RN equivalents are noted where they exist.

Evidence for (transferable): visible labels on every input (`Field`, `ui.tsx:170-193`), correct `keyboardType`/`autoCapitalize`/`secureTextEntry`, `autoComplete` on sign-in email/password (`AuthScreens.tsx:105,115`), pressed-state feedback on all Pressables, ≥48dp targets (mostly), sentence-case buttons, destructive actions confirmed, no layout shift from late content (all local data).

Gaps:
- **Medium — no focus indication equivalent:** Pressables style only `pressed`; there is no `focused` state styling for keyboard/switch-access/TV navigation, and no `accessibilityHint` anywhere.
- **Low — incomplete form semantics:** sign-up email/phone/name fields lack `autoComplete` (`AuthScreens.tsx:190-220` vs sign-in which has it); phone field lacks `textContentType`; numeric fields (units, cooldown) use `number-pad` but accept free text validated only on submit.
- **Low — no dark mode / colour-scheme support:** `useColorScheme`/`Appearance` absent, `StatusBar` hard-coded `light-content` (`App.tsx:197`); app is light-only with a dark masthead. Acceptable if deliberate; not recorded as a decision.
- **Low — text truncation/overflow unhandled:** no `numberOfLines`/`ellipsizeMode` anywhere; long hospital/patient names in cards and KPI labels rely on wrapping inside fixed structures.
- Placeholder contrast 3.19:1 and input-border contrast 1.43:1 fail the guidelines' contrast floor (detail in §5).

Fix: restore `references/command.md` to the skill install (owner action, outside app), add focused-state styles, complete `autoComplete`/`textContentType`, record light-only as a decision or add dark tokens.

### 5. accessibility_engineering — PARTIAL

Applicability: WCAG 2.2 AA via axe/pa11y is web tooling (NOT APPLICABLE as commands); the underlying criteria transfer to RN/TalkBack and are audited as such. No automated a11y tooling exists in the repo (no `@testing-library/react-native`, no a11y lint plugin) and no manual TalkBack pass is evidenced — per the skill, automated+manual verification is mandatory, so PASS is unavailable regardless of source quality. Source quality is, however, genuinely strong.

Evidence for:
- Interactive semantics: `accessibilityRole="button"` + label + disabled state on buttons (`ui.tsx:122-125,153-154`), radio role + selected state on chips (`ui.tsx:214-216`), header roles on screen/section titles (`cards.tsx:228`, `ui.tsx:329`, auth titles), decorative icons hidden (`accessibilityElementsHidden`, `ui.tsx:62`), descriptive composite labels on donor/request cards (`cards.tsx:101-104,165-166`), unread count in bell label (`HomeScreen.tsx:57`).
- Form errors announced: `accessibilityLiveRegion="polite"` (`ui.tsx:186`); labels programmatically tied via `accessibilityLabel` on inputs (`ui.tsx:181`).
- Touch targets: primary 54dp, secondary 52dp, chips 48dp, inputs 54dp, bell 52×52dp (`ui.tsx:386,395,415,433`, `HomeScreen.tsx:210-211`) — meets 44dp AAA target, not just 24dp AA.
- Contrast (computed): ink/paper 15.91:1, muted/paper 5.77:1, muted/white 6.15:1, primary/white 9.45:1, amber/amberSoft 4.51:1, success/successSoft 4.61:1, slate/slateSoft 6.47:1, white/success 5.33:1, danger/white 6.54:1, eyebrow-on-dark 8.99:1 — all pass 4.5:1 for normal text (amber/success badges only just).
- Colour is not the sole indicator: urgency/status badges carry text labels; eligibility line is text, not just green/amber (`cards.tsx:74-87`).
- Font scaling not disabled (no `allowFontScaling={false}` anywhere) — system scaling works by default; `minHeight` (not fixed `height`) on buttons/inputs/chips lets them grow.

Gaps:
- **High — placeholder text contrast 3.19:1** (`#A08B90` on white, `ui.tsx:182`) fails 4.5:1; placeholders carry real guidance ("At least 6 characters (demo)").
- **Medium — input boundary contrast 1.43:1** (`border #E4D5CE` on white) fails 3:1 for UI components (SC 1.4.11); fields are identified mainly by their labels. Chip borders same colour.
- **Medium — phone call target is 32dp tall** (`RequestScreens.tsx:458-463`, `minHeight: 32`, no `hitSlop`) and is a `Text` with `onPress` rather than a Pressable — the single most important action in the app (call the accepted donor) has the smallest target. Also no pressed feedback.
- **Medium — nested focusables inside card buttons:** `DonorRow` Pressable (`cards.tsx:100-114`) contains `BloodBadge`/`ScorePill` with their own `accessibilityLabel`s (`ui.tsx:244,311`) and is not marked `accessible` as one element; TalkBack users likely get fragmented/duplicate stops, and the composite label omits distance/eligibility/availability that sighted users see.
- **Medium — progress/score bars have no semantics:** score breakdown bars (`cards.tsx:127-145`) and unit progress (`cards.tsx:198-210`) are plain Views — no `accessibilityRole="progressbar"`/value; the breakdown container label (`cards.tsx:126`) is on a non-accessible View and may never be announced.
- **Low — small text:** score caption 11px (`ui.tsx:481`), badge text 13px, caption 12.5px, tab labels 13px in a fixed 68dp bar (`App.tsx:60-66`) — clipping risk at large font scales, untested.
- **Low — inconsistent error announcement:** Settings form error is a plain `Text` with no live region (`ProfileScreens.tsx` ~:291), unlike `Field` errors; all other feedback is `Alert.alert` (accessible, but modal-heavy).
- **Low — Switch labels not tappable** (label `Text` beside `Switch`, `HomeScreen.tsx:111-129`, `ProfileScreens.tsx:477-488`); unread notification state conveyed by border colour only, absent from any label; chip groups have no `radiogroup` container role; masthead greeting has no header role.

Fix: darken placeholder to ≥4.5:1 (e.g. reuse `muted` 6.15:1), darken input/chip borders or add filled background to reach 3:1, make phone a ≥48dp Pressable, set `accessible` on card Pressables with a fuller label, add progressbar semantics, live-region the Settings error, then run one TalkBack pass + largest-font-scale pass and record it.

### 6. code_review_and_quality — PARTIAL

Five-axis review of the codebase as-is.

Correctness: domain logic is the strong suit — pure `matching.ts`/`lifecycle.ts`, deterministic ranking with full tie-break chain, boundary-safe UTC date handling, 101 tests covering compatibility (all 64 combos), scoring weights, eligibility boundaries, lifecycle transitions. `tsc` clean, eslint 0 errors. Weak spots are at the state boundary (unguarded transitions, shallow hydration — §7) and untested UI/state layers: **zero component, screen, reducer or persistence tests**; jest config has no coverage threshold. A regression in `AppContext` (the most complex file, 563 lines) would ship green.
Readability: naming is descriptive and consistent; comments explain why (O- preservation, cooldown configurability, privacy gate); no dead code found except the unused `loading` prop and unused `type.display` partially. Multi-screen files are large but coherent (`ProfileScreens.tsx` 603 lines / 6 screens, `ui.tsx` 530, `AppContext.tsx` 563 — under the skill's ~1000-line inspection signal, but `ProfileScreens` mixes History/Profile/Settings/Notifications/Chart/About).
Architecture: clean dependency direction screens → state → domain, domain imports no React/storage (`docs/ARCHITECTURE.md` rules actually hold in source); contact-reveal gated by domain predicate `canRevealContact`. **But the typed navigation contract is thrown away at every screen:** `navigation: any` / `route: any` in all 6 screen files (`AuthScreens.tsx:18`, `DonorScreens.tsx:31`, `HomeScreen.tsx:17`, `ProfileScreens.tsx:31`, `RequestFlowScreens.tsx:29`, `RequestScreens.tsx:32`) while `RootStackParamList`/`TabParamList` exist (`src/navigation/types.ts`) and are used only in `App.tsx:41`. A wrong route name or missing `requestId` param compiles fine — exactly the class of bug TypeScript was adopted to prevent. Severity: **high** for quality (trivial fix: `NativeStackScreenProps<RootStackParamList,'SmartMatches'>` etc., plus a composite type for tab screens using `getParent()`).
Security (frontend slice only): passwords never persisted (form state only, verified in `AppContext` — no password field in state/storage); phone reveal gated; no secrets in code; demo data clearly fictional. `Linking.openURL('tel:…')` built from stored phone with silent catch (`RequestScreens.tsx:330`).
Performance: see §9.
Other gaps:
- **Medium — reducer is impure:** `notify()`/`newId()`/`new Date()` called inside reducer cases and `next.notifications = …` mutation of the just-created object (`AppContext.tsx:139,161,191,213,258,272,281`). Works, but breaks reducer purity/replayability and makes transitions untestable without clock/id mocking; also no `StrictMode` (`index.js`) to surface double-invoke issues in dev.
- **Medium — duplicated simulate-accept/decline logic** across `RequestFlowScreens.tsx:308-330`, `RequestScreens.tsx:254-274`, `RequestScreens.tsx:383-408` (three copies of button rows + alert handling); duplicated `BLOOD_GROUPS.map(g => ({value:g,label:g}))` in 5 places. Canonical-helper smell per the skill.
- **Low — 32 lint warnings accepted as baseline** (inline styles) with no `--max-warnings` gate; `.eslintrc.js` is the bare template (`extends: '@react-native'`) — no a11y, import-order or `no-restricted-syntax` rules; prettier config present but no format check script.
- **Low — inconsistent validation return types:** `validateRequestInput` returns `Partial<Record<keyof RequestInput,string>>`, `validateAuthInput` returns `Record<string,string>`; Settings validates inline in the screen (phone not validated at all there; `parseInt('90abc')` → 90 accepted) instead of reusing domain validators.
- Dependency discipline is good: 8 runtime deps, all mainstream, lockfile committed; no `npm audit` evidence in repo.

Fix: type all screen props (highest value/effort ratio in this audit), extract shared response-action row, move id/time generation out of the reducer (action creators), add reducer + hydration tests, set lint `--max-warnings 0` after fixing inline styles.

### 7. api_and_interface_design — PARTIAL

Applicability: no HTTP API exists; audited surfaces are the domain module API (`matching.ts`/`lifecycle.ts` exports), the state API (`AppApi`, `AppContext.tsx:305-329`), component props, navigation params, and the AsyncStorage schema as a persisted interface. REST/pagination/idempotency-key mechanics are NOT APPLICABLE literally; their internal equivalents (bounded lists, safe retry/double-tap, additive schema change) are applicable and audited.

Evidence for:
- Contract-first typing: `MatchingOptions`/`RankOptions`/`ScoreBreakdown`/`ScoredDonor`/`ExcludedDonor` with typed `ExclusionReason` union (`matching.ts`), discriminated string unions for status/availability/urgency/role (`types.ts`), input/output separation (`RequestInput` vs `BloodRequest`, `lifecycle.ts`), `AppApi` interface as the single state contract.
- Deterministic, documented behaviour: ranking sort is total (score → distance → response → name → id); exclusion reasons are explicit data, surfaced in UI ("Why other donors are hidden"); `compatibleDonorGroups` returns a copy, not the internal array.
- Validation at the form boundary with field-level errors (`validateRequestInput`, `validateAuthInput`); storage key versioned (`bloodbridge-state-v1`); corrupt-JSON fallback to seed instead of crash.
- Predictable naming mostly: verb actions (`createRequest`, `notifyMoreDonors`, `markDonated`), `isEligible`/`canDonateTo`/`canRevealContact` boolean prefixes.

Gaps:
- **High — state transitions are unguarded and non-idempotent.** Reducer cases apply regardless of current status: `MARK_DONATED` on a pending/declined/already-donated response increments `totalDonations`, `responseSuccess/Total` and appends a donation record every time (`AppContext.tsx:221-270`); `CANCEL_REQUEST` cancels even a fulfilled request (`:272-288`); `RESPOND` in the reducer has no units/status guard (the guard lives only in the `respond` wrapper, `:502-515`, so the invariant is in the wrong layer). Double-tap on "Mark donated" or "Find smart matches" (submit buttons never disabled — `loading` prop unused) creates duplicate donations/requests. Internal equivalent of the skill's idempotency red flag.
- **High — hydration trusts persisted data after a one-field check:** `JSON.parse(raw) as AppState` accepted if `Array.isArray(parsed.donors)` (`AppContext.tsx:345-347`). A v1 payload missing `requests`/`settings`/`notifications` (partial write, older build, manual edit) hydrates and crashes later in render — with no error boundary (§8) that's a permanent white screen until app data is cleared. Third-party/persisted data must be validated at the boundary; a cast is not validation.
- **Medium — validation lives in screens, not at the API boundary:** `createRequest` accepts any `RequestInput` (units 0/999, past `requiredBy`) if called without the form; `signIn(email)` accepts unvalidated email; `setCooldown(days)` accepts 0/negative/NaN; `updateUser(Partial<User>)` lets callers overwrite `id`/`email`. The interface is easy to misuse — the opposite of the skill's goal.
- **Medium — inconsistent error semantics:** throw (`useApp`, `AppContext.tsx:557-562`), boolean (`respond`), count (`notifyMoreDonors`), id string (`createRequest`), void+Alert (most), error-record (validators), silent swallow (storage save `AppContext.tsx:373`, `Linking` catch). A consumer cannot predict failure behaviour.
- **Medium — domain functions don't defend their inputs:** `scoreDonor` with `responseSuccess > responseTotal` yields response score >12 (total can exceed breakdown caps); negative `distanceKm` scores max distance points; future `lastDonationDate` yields negative eligibility score (no floor at 0); `parseDateOnly('garbage')` → `Invalid Date` → NaN propagating silently through `daysBetween`/`isEligible`. Internal callers are trusted, but seed/persisted data is exactly where bad values enter.
- **Low — unbranded string ids:** `donorId`/`requestId`/`userId` are all `string`; swapping them compiles (skill's branded-types pattern would catch it — relevant given `respond(requestId, donorId, …)` positional args).
- **Low — mutable exported constants:** `BLOOD_GROUPS` and `RADIUS_LEVELS` are exported mutable arrays; any consumer can mutate global matching behaviour. `readonly`/`as const` would close it.
- **Low — unbounded collections:** notifications/requests/responses grow without cap or pagination equivalent; whole state serialised to AsyncStorage on every change (fine at demo scale, a cliff later). Naming nits: `read`/`verified` booleans without is/has prefix; lowercase enum values (consistent internally, fine).

Fix: guard transitions inside the reducer (ignore/no-op illegal or repeated transitions — makes double-tap harmless), validate full persisted shape (or version-check + field defaults) at hydration, validate inside `createRequest`/`setCooldown`/`updateUser` (restrict patch type to editable fields), clamp score components, `readonly` the constants, consider branded ids.

### 8. observability_and_instrumentation — FAIL

Applicability: full production telemetry (RED metrics, tracing, alerting, runbooks) is disproportionate for an offline semester MVP with no backend — those parts are NOT APPLICABLE. The skill's floor, however, applies to any shipped code: structured logging instead of silence, errors must be visible somewhere, instrumentation written alongside features. The app is below that floor.

Evidence:
- **Zero** `console.*` calls in `App.tsx`/`src`/`index.js`; no logger, no analytics, no crash reporting (no Sentry/Crashlytics in `package.json`), no `ErrorBoundary`/`componentDidCatch`/`getDerivedStateFromError` anywhere. A render throw (e.g. from the shallow hydration in §7, or `useApp` outside provider) is an unrecoverable red/white screen with no record.
- **Three silent failure sites:** corrupt persisted JSON swallowed (`AppContext.tsx:349-351`, comment only), AsyncStorage save failure swallowed (`.catch(() => {})`, `AppContext.tsx:373`) — user believes data persisted when it didn't, `Linking.openURL` failure swallowed (`RequestScreens.tsx:330`) — tap-to-call silently does nothing. Additionally `AsyncStorage.getItem` chain has `.then/.finally` but no `.catch` (`AppContext.tsx:340-362`): a storage read rejection is an unhandled promise rejection.
- In-app "notifications" are a product feature (simulated push), not telemetry; `scripts/watch-logs.ps1` + README logcat section are dev-time debugging aids, not runtime observability. No on-call questions, event names, correlation ids, or feature counters (requests created, matches shown, accept rate — the exact numbers a viva examiner or future backend migration would want) exist anywhere.
- Credit where due: the one observability-adjacent rule fully satisfied is "never log secrets/PII" — trivially, by logging nothing; passwords are never stored, phone numbers never leave the device.

Severity: **high** if this ever reaches real users (emergency context: a silent failure is a person not finding blood); **medium** for the semester demo as scoped. Verdict FAIL either way — there is nothing to grade PARTIAL against.

Fix (MVP-proportionate): add an `ErrorBoundary` with a recovery screen (reset demo data) around `RootNavigator`; a tiny `log(event, fields)` facade (structured, no PII — event names like `hydration_failed`, `storage_save_failed`, `request_created`) writing to console in dev and a capped in-memory/AsyncStorage ring buffer viewable in Settings; surface save failures to the user; add `.catch` to hydration. Crash reporting (Sentry/Crashlytics) only if/when a backend exists.

### 9. performance_optimization — PARTIAL

Applicability: Core Web Vitals/Lighthouse/RUM are web-only (NOT APPLICABLE); the workflow — measure, identify, fix, verify, guard — and RN equivalents (startup time, JS-thread work, list virtualisation, bundle/APK size) apply. The app is probably fast enough at demo scale; it cannot demonstrate that, which is the skill's central complaint.

Evidence for:
- Lean runtime: 8 dependencies, no image assets (inline SVG icons), no heavy libraries; Hermes enabled and New Architecture enabled (`android/gradle.properties`: `hermesEnabled=true`, `newArchEnabled=true`).
- Matching is O(n log n) with Set lookups; ranking memoised; save debounced; native-stack + native screens for navigation; tab screens are the only always-mounted set.
- A bundle script exists (`bundle:android` in `package.json`) — the measurement hook is there, unused as a budget.

Gaps:
- **Medium — measure-first workflow entirely absent:** no startup/TTI measurement, no bundle-size budget or record, no profiling notes, no perf regression guard in CI (no CI config in repo at all). "It's fast on my machine" is the only evidence — a named red flag in the skill.
- **Medium — artificial 1100ms splash** (`App.tsx:99-103`): content waits for a timer even when hydration finished earlier; perceived startup is deliberately worsened by ~1s on every cold start. Show splash until hydrated, not until hydrated + timer.
- **Medium — every list is `ScrollView` + `.map`** (Donors `DonorScreens.tsx:115`, Matches `RequestFlowScreens.tsx:282`, Requests, History, Notifications, Incoming): all rows mount at once, no `FlatList`/virtualisation/`getItemLayout` anywhere. Correct and simple for 19 donors; notifications/requests are unbounded (§7) so this is a growth cliff, and search-as-you-type on Donors re-renders the full list per keystroke with no debounce/`useDeferredValue`.
- **Low — re-render surface** as detailed in §3 (whole-state context, no memo rows, filter-in-render, fresh array props per card).
- **Low — release build not minified:** `enableProguardInReleaseBuilds = false` (`android/app/build.gradle:60`, template default left as-is) — larger APK, no shrinking/obfuscation; no Hermes bytecode/bundle-size check recorded.
- **Low — whole-state serialisation on every dispatch** (debounced 250ms): `JSON.stringify(state)` of donors+requests+responses+notifications each change; trivial now, O(state) per keystroke-adjacent action later.

Fix: record three numbers (cold-start to interactive, release bundle/APK size, donor-list render at e.g. 500 synthetic donors) as a baseline in README; drop the splash timer to hydration-only; switch Donors/Matches/Notifications to `FlatList` with memoised rows before any real-data milestone; enable ProGuard for release and verify.

---

### Top findings (cross-skill, by severity)

1. **High (api/quality):** unguarded, non-idempotent state transitions — double "Mark donated" double-counts donations; cancel overwrites fulfilled (`AppContext.tsx:221-288`).
2. **High (api/observability):** shallow hydration validation (`Array.isArray(parsed.donors)` only, `AppContext.tsx:345-347`) + no error boundary = one bad persisted payload permanently white-screens the app.
3. **High (observability):** zero logging/crash reporting and three silent `catch {}` sites (storage save, corrupt JSON, tel: link); unhandled hydration rejection.
4. **High (quality):** `navigation: any`/`route: any` in all 6 screen files discards the typed route contract that already exists.
5. **High (a11y):** placeholder contrast 3.19:1; **Medium:** input-border 1.43:1, 32dp tap-to-call target, nested focusables in cards, unlabelled progress bars, no TalkBack/automated a11y verification.
6. **Medium (react/perf):** whole-state context + no memoised rows + `ScrollView`+map lists + defeated `useMemo` (`RequestFlowScreens.tsx:174-178`) — fine at 19 donors, cliff at real scale; no performance measurement of any kind; forced 1.1s splash.
7. **Medium (design):** default typeface, systematic ALL-CAPS eyebrows/middle-dot meta, one repeated rounded-card pattern, 50 inline styles / 32 accepted lint warnings, orphan hard-coded hexes — design system recorded but not enforced; ARCHITECTURE.md slightly overclaims the anti-slop pass.
8. **Medium (skill install):** `web_design_guidelines/references/command.md` missing — that skill cannot be applied as written until restored.

### Skills actually read (in full)

`frontend_design` (70 lines), `impeccable_design` (85), `react_best_practices` (145), `web_design_guidelines` (47 + `skill.yaml`; referenced `references/command.md` absent), `accessibility_engineering` (133), `code_review_and_quality` (403), `api_and_interface_design` (377), `observability_and_instrumentation` (238), `performance_optimization` (267) — all under `~/workspace/custom-skills/<name>/SKILL.md`.



---

## Category: DevOps + database (10)

## BloodBridge — DevOps + Database Skills Audit

Target: `~/workspace/bloodbridge-app` (React Native 0.89.1, TypeScript, Android-first
semester MVP, local-first AsyncStorage; no backend/server/containers).
Public repo: github.com/zainmustafam977/bloodbridge @ a61ef8aa (per brief; local tree inspected).
Method: all 10 SKILL.md files read in full; repo inspected (`.github/`, `package.json`,
`.gitignore`, `src/state/AppContext.tsx`, domain layer, README, Android manifest/Gradle).
`npm test` re-run: 101/101 pass. `npm run typecheck`: clean. Audit only — no code changed.

### Summary

| Skill | Verdict | Severity of main gap |
|---|---|---|
| devops_container_hardening | NOT APPLICABLE | — |
| devops_docker_management | NOT APPLICABLE | — |
| devops_github_actions | FAIL | High |
| devops_incident_response | NOT APPLICABLE | — (low future note) |
| devops_kubernetes_hardening | NOT APPLICABLE | — |
| devops_kubernetes_ops | NOT APPLICABLE | — |
| devops_linux_hardening | NOT APPLICABLE | — |
| devops_opentofu_terraform | NOT APPLICABLE | — |
| database_backups_ops | PARTIAL | Medium |
| database_engineering_performance | PARTIAL | Medium |

Counts: PASS 0 · PARTIAL 2 · FAIL 1 · NOT APPLICABLE 7.

Cross-cutting evidence (fresh-clone break): the GitHub clone is missing 12 binary files
(10 launcher PNGs under `android/app/src/main/res/mipmap-*/`, `android/gradle/wrapper/gradle-wrapper.jar`,
`android/app/debug.keystore`), so a fresh clone cannot build Android (`gradlew` has no wrapper jar;
manifest references `@mipmap/ic_launcher`; `android/app/build.gradle:88-94` signs debug with
`debug.keystore`). Local tree and delivered zip contain all 12, and Gradle BUILD SUCCESSFUL was
proven on Baba's Windows emulator. Root cause is the connector push route, not `.gitignore`:
`.gitignore` ignores `*.keystore` but explicitly un-ignores `!debug.keystore`, and does not ignore
`*.png` or `*.jar` at all. Fix: push the 12 binaries via a normal git client (or Git LFS — unnecessary
at this size), then verify with a clean clone + `gradlew assembleDebug`. Severity: **high** for
reproducibility/submission-from-GitHub; the zip path is unaffected.

---

### 1. devops_container_hardening — NOT APPLICABLE
Skill scope: Dockerfile hardening (minimal base, non-root USER), container runtime flags
(read-only FS, cap-drop), K8s securityContext, Trivy image scanning/signing.
Evidence: no Dockerfile, no image, no container runtime anywhere in the repo (find for
Dockerfile*/docker-compose* returned nothing). A phone app distributed as an APK has no
container surface to harden. The nearest analogue is already sane and is not this skill:
`AndroidManifest.xml` requests only `INTERNET`, sets `android:allowBackup="false"`.
No gap charged. (Release build still signs with the debug keystore and
`enableProguardInReleaseBuilds = false`, `android/app/build.gradle:60,100-106` — a release-signing
issue for a production/store skill, not container hardening; noted here so it is not lost, severity
low for a semester demo, high before any Play Store release.)

### 2. devops_docker_management — NOT APPLICABLE
Skill scope: building/tagging/running Docker images and Compose stacks for deployment/dev.
Evidence: no Dockerfile/Compose; nothing to containerise — dev environment is Windows +
Android Studio/emulator (README "Run on Windows": Node 22.11+, JDK 17, Android SDK), and the
deliverable is an APK, not a service. Dockerising an RN Android build is possible but
disproportionate for a semester MVP and would not fix the actual reproducibility gap
(missing binaries + no CI, see §3). Reproducibility slices that do exist: `package-lock.json`
(lockfileVersion 3) for `npm ci`, Gradle wrapper properties pin Gradle 9.4.1
(`android/gradle/wrapper/gradle-wrapper.properties`), `engines.node >= 22.11.0` in package.json.
Minor: no `.nvmrc`/`.node-version`, and lockfile root version `0.0.1` vs package.json `1.0.0`
(cosmetic drift; regenerate lockfile on next install). No gap charged to this skill.

### 3. devops_github_actions — FAIL (high)
Skill scope: CI/CD workflows in `.github/workflows/` — build/test on push/PR, caching,
artifacts, pinned actions, least-privilege permissions, secrets handling.
Evidence: the repo **is** on GitHub and is CI-ready — `package.json` scripts `test` (jest),
`typecheck` (tsc --noEmit), `lint` (eslint), `bundle:android`; lockfile present for `npm ci`;
both test and typecheck verified green in this audit — but **`.github/` does not exist at all**:
zero workflows, so nothing runs on push/PR, and the missing-binary fresh-clone break (§summary)
survived precisely because no clean-checkout build ever ran. That is the skill's core use case
left unimplemented on a repo where it directly applies → FAIL, not N/A. Severity high
(reproducibility/submission risk), not critical (zip + local build proven; no production deploy).
Concrete fix (~30 lines, no secrets needed):
- `.github/workflows/ci.yml`: `on: [push, pull_request]`, `permissions: contents: read`,
  concurrency cancel-in-progress; job on `ubuntu-latest`: `actions/checkout@v4`,
  `actions/setup-node@v4` (node 22, cache npm), `npm ci`, `npm test`, `npm run typecheck`,
  `npm run lint`.
- Second job (after the 12 binaries are pushed): `actions/setup-java@v4` (JDK 17),
  Gradle cache, `cd android && ./gradlew assembleDebug`, `actions/upload-artifact@v4`
  (app-debug.apk, retention-days 14). This job is the regression check that would have caught
  the missing wrapper jar/keystore/icons.
- Note: `bundle:android` writes to `/tmp/...` (package.json) — fine on Linux CI, broken on
  Windows (README already documents the manual Windows variant); make the path relative for
  cross-platform use.

### 4. devops_incident_response — NOT APPLICABLE
Skill scope: security-incident handling — IR team/on-call, severity tiers, evidence/forensics
collection, containment/eradication, breach notification templates.
Evidence: no production system, no real users, no server, fictional seeded data only
(README limitations; `docs/ARCHITECTURE.md` "no backend"). There is no incident surface for
this skill to govern. The proportionate operational slice is present and good for the scale:
README "Realtime logs and debugging" (Metro/logcat/Android Studio), `scripts/watch-logs.ps1`
(timestamped log capture, adb discovery, device check), corrupt-data fallback and Reset Demo
Data as recovery paths. Future note (low, only if it ever ships to real users): no crash
reporting and no React error boundary anywhere in `src/`/`App.tsx` (grep: no
Sentry/componentDidCatch), so a field crash would be invisible — add both before any real release.
No gap charged now.

### 5. devops_kubernetes_hardening — NOT APPLICABLE
Skill scope: Pod Security Standards, securityContexts, NetworkPolicies, RBAC, etcd encryption.
Evidence: no cluster, no manifests (no YAML in repo at all); `docs/ARCHITECTURE.md:44`
explicitly rejects "microservices/Kubernetes (absurd at this scale)" — correct call for a
local-only mobile MVP. Nothing to harden.

### 6. devops_kubernetes_ops — NOT APPLICABLE
Skill scope: Deployments/Services/Ingress, HPA, PVCs, rolling updates/rollbacks on a cluster.
Evidence: same as §5 — no containerised workload exists to deploy or scale; distribution is an
APK on one phone. Correctly absent.

### 7. devops_linux_hardening — NOT APPLICABLE
Skill scope: CIS-style Linux **server** hardening — sshd_config, PAM password policy, UFW/iptables,
sysctl, auditd, fail2ban.
Evidence: the project operates no Linux server (build VM aside, which is not part of the product);
Android runs on the user's phone under the OS vendor's hardening, not the app's. The app-side
least-privilege analogue is fine (single INTERNET permission, `allowBackup="false"`).
Nothing in scope to audit.

### 8. devops_opentofu_terraform — NOT APPLICABLE
Skill scope: Terraform→OpenTofu IaC migration, state backends, provider registries, IaC CI.
Evidence: no cloud resources, no `.tf`/`.tfvars` files, no state backend — there is no
infrastructure to declare. README future scope (Node+PostgreSQL/Firebase backend) is the trigger
to revisit IaC then; adding it now would be ceremony. Correctly absent.

### 9. database_backups_ops — PARTIAL (medium)
Skill scope (server form): automated pg_dump/mysqldump/mongodump, offsite/S3, retention,
3-2-1, tested restores, RTO/RPO. That form is N/A — no server DB. Transferable slice audited:
local-data backup/migration/restore discipline for the AsyncStorage store. Verdict PARTIAL
because the slice exists but is single-copy and lossy:
- Present: versioned storage key `bloodbridge-state-v1` (`src/state/AppContext.tsx:33`);
  corrupt-JSON fallback to fresh seed (`AppContext.tsx:344-352`); debounced persistence
  (250 ms, `:366-375`); Reset Demo Data with destructive-confirmation Alert
  (`src/screens/ProfileScreens.tsx` Settings, "Keep my data / Reset"); passwords never stored
  (`AppContext.tsx:372` comment + demo auth); `allowBackup="false"` keeps data out of Android
  cloud backup (privacy-positive).
- Gaps: (a) **Single copy, no previous-good snapshot** — one key holds the whole state;
  a corrupt/partial write or bad hydrate destroys the only copy, and the fallback silently
  reseeds (user's requests/responses gone, no warning, no quarantined corrupt blob to inspect).
  (b) **No export/import** — no way to back up or move demo state off-device; uninstall =
  total loss. (c) **Save failures swallowed** — `AsyncStorage.setItem(...).catch(() => {})`
  (`:373`): a failed write is invisible and unretried; also no flush on unmount/background,
  so a kill inside the 250 ms debounce loses the last action. (d) No restore test of any kind
  (tests cover only matching/lifecycle domain logic).
- Severity: medium — data is fictional/demo, so impact is a ruined viva state, not real loss;
  would be high the moment real donor/request data exists. 3-2-1/PITR/S3 are explicitly
  **not** required at this scale.
- Concrete fix (small): keep `bloodbridge-state-v1-backup` = last successfully-parsed state,
  rotate only after the new write validates; on parse/validation failure, restore backup and
  surface a notice instead of silent reseed; add Settings → Export/Import demo data (JSON via
  share sheet / file picker); log/surface save errors and flush pending save on AppState
  background. Add one Jest test: corrupt primary → backup restored.

### 10. database_engineering_performance — PARTIAL (medium)
Skill scope: schema-from-access-patterns, integrity constraints in the engine, index choice
from real queries, profile-before-optimising, N+1/unbounded results/pagination, safe migrations
(expand-migrate-contract + rollback), consistency invariants, evidence-based verification.
No SQL engine exists, so audited as local-store equivalents. Verdict PARTIAL:
- Present (genuinely good for scale): typed schema in `src/domain/types.ts` (User/Donor/
  BloodRequest/RequestResponse/DonationRecord/Notification/Settings, FK-style ids
  `requestId`/`donorId`); invariants enforced in the reducer/domain, not just UI — duplicate
  response prevention via Set (`AppContext.tsx:149-156`), contact-reveal predicate in domain
  (`src/domain/lifecycle.ts`), derived request status re-synced from responses
  (`syncRequest`, `AppContext.tsx:81-89`), expiry sweep on hydrate (`:112-119`), units cap on
  accept (`respond`, `:494-506` — note: enforced in the callback, not the reducer, so a future
  second caller could bypass it). Matching is a single O(n) pass with Set lookups for
  declined/committed (`src/domain/matching.ts:229-278`); some screens build id→entity Maps
  (`RequestScreens.tsx:123,343-344`). At 19 seeded donors all of this is far inside budget.
- Gaps: (a) **No schema version/migration path** — version lives only in the key name
  (`bloodbridge-state-v1`); the stored blob has no `schemaVersion` field and there is no
  migrate function, so the first shape change forces either silent data loss (bump to v2,
  orphan v1) or a crash (see b). This is the skill's "safe migrations" item unmet.
  (b) **Shallow hydrate validation** — only `Array.isArray(parsed.donors)` is checked
  (`AppContext.tsx:346`); a semantically corrupt or old-shape blob (e.g. missing `requests`
  or `settings`) passes the gate and then crashes in HYDRATE (`action.state.requests.map`,
  `:116`) or later (`state.settings.cooldownDays`) — i.e. invalid data is not refused at the
  boundary, the exact failure the skill's constraint rule targets. (c) **Unbounded growth +
  whole-blob writes** — notifications/requests/responses are never pruned or capped, every
  state change re-serialises the entire state (`:373`), lists render via ScrollView + `.map`
  (no FlatList/virtualisation/pagination anywhere in `src/screens/`), and Home/Requests do a
  `responses.filter` per request card (`HomeScreen.tsx:140,155`, `RequestScreens.tsx:90,105`)
  — an N+1-shaped O(requests×responses) scan. All harmless at demo scale; all become the
  bottleneck before any server does. (d) No persistence/hydration tests (only
  `__tests__/matching.test.ts`, `lifecycle.test.ts`).
- Severity: medium for (a)+(b) — first post-submission feature that changes state shape can
  wipe or crash existing installs; low for (c) at current scale.
- Concrete fix: store an envelope `{ schemaVersion: 1, state }`; `migrate(parsed)` chain
  (v1→v2→…) with defaults filled for missing fields; validate/normalise every top-level
  collection on hydrate (fall back per-collection, not all-or-nothing crash); move the units
  cap into the reducer; cap notifications (e.g. keep latest 100) and prune expired/cancelled
  requests on hydrate; switch long lists to FlatList when counts grow; add hydrate/migration
  Jest tests (old-shape blob, missing fields, corrupt JSON). No SQL/index work is warranted
  until a real backend exists — and then this skill applies in full.

---

### Top findings (ranked)
1. **High** — No GitHub Actions CI at all on a GitHub-hosted repo with ready test/typecheck/lint
   scripts; a clean-checkout Android build job would have caught the 12 missing binary files
   that break fresh-clone builds. (devops_github_actions FAIL)
2. **High** — Fresh GitHub clone cannot build Android (missing gradle-wrapper.jar, debug.keystore,
   10 launcher PNGs); zip/local tree fine; `.gitignore` is not the cause. Push binaries via git.
3. **Medium** — AsyncStorage state is single-copy with silent reseed on corruption, no
   export/import, swallowed save errors, no restore test. (database_backups_ops PARTIAL)
4. **Medium** — No schemaVersion/migration path and shallow hydrate validation
   (`Array.isArray(donors)` only) → old/corrupt-shape state can crash or be silently lost on
   the first shape change. (database_engineering_performance PARTIAL)
5. **Low** — Release build signs with debug keystore, ProGuard off (fine for demo, blocker for
   store); no crash reporting/error boundary (only matters post-release); lockfile version drift
   0.0.1 vs 1.0.0; `bundle:android` /tmp path is Linux-only.

Skills actually read in full (10/10): devops_container_hardening, devops_docker_management,
devops_github_actions, devops_incident_response, devops_kubernetes_hardening,
devops_kubernetes_ops, devops_linux_hardening, devops_opentofu_terraform,
database_backups_ops, database_engineering_performance.



---

## Category: Pre-existing / misc custom (12)

## BloodBridge — Misc / Pre-existing Custom Skills Audit

Target: `~/workspace/bloodbridge-app` (React Native 0.89.1, TypeScript, Android-first
semester MVP, Muhammad Zain F2023266257, UMT) + proposal PDF
`~/workspace/user/files/bloodbridge-complete-project-proposal.pdf` (16 pp, canonical).
Method: each of the 12 SKILL.md files read in full; code/docs/tests/proposal inspected
locally. Nothing uploaded anywhere; no app code changed. Verification run by auditor:
`npm test` 101/101 pass, `npm run typecheck` clean, `npm run lint` 0 errors / 32 warnings.
No live device/emulator run was performed in this audit (per task context: emulator build
succeeded on the student's Windows machine, Home-screen confirmation still pending), so
all runtime behaviour below is code-inspection evidence, labelled as such — unverified
stays unverified, per the hardcore-audit skill.

### Summary table

| Skill | Verdict | One-line basis |
|---|---|---|
| cloud_spec_provisioning | NOT APPLICABLE | No cloud account, spec, or provisioning; backend is roadmap-only |
| cv_repositioning_application_sprint | NOT APPLICABLE | No CV or job-application deliverable in this project |
| database_project_delivery | PARTIAL | Local data model only; no schema integrity, migration, or fresh-clone proof |
| decision_grade_research | PARTIAL | Honest proposal, but thin/undated sourcing, no evidence log, unmeasured success criteria |
| documents_originality_checks | PARTIAL | No false guarantee claimed, but no originality check/report or source record exists |
| governed_remote_operations | NOT APPLICABLE | No remote machine, SSH, or ops console involved |
| graduate_admissions_planning | NOT APPLICABLE | Undergraduate semester project; no admissions work |
| live_app_hardcore_audit | PARTIAL | Core flow + privacy gate solid; state machine unenforced below the UI, role/donor identity disconnected |
| narrated_explainer_video | NOT APPLICABLE | No video requested or produced; viva walkthrough is text |
| stepwise_quiz_preparation | NOT APPLICABLE | No quiz/chapter teaching; viva Q&A appendix is not stepwise prep |
| vpn_tunnel_reliability | NOT APPLICABLE | No VPN/tunnel anywhere in app or delivery |
| windows_service_executable_delivery | NOT APPLICABLE | Android app; `scripts/watch-logs.ps1` is a log watcher, not a Windows service/executable |

Counts: PASS 0 · PARTIAL 4 · FAIL 0 · NOT APPLICABLE 8.

---

### 1. cloud_spec_provisioning — NOT APPLICABLE
Skill scope: legitimate free-tier account creation, spec-to-checklist provisioning,
inventory/protect existing cloud resources, shadow-cutover gates. BloodBridge has no
cloud account, no spec, no provisioned resource; it is local-first AsyncStorage with
seeded data (`README.md:8-10`, `docs/ARCHITECTURE.md:3-5`). The only cloud mention is
future scope ("cloud backend (Node.js + PostgreSQL or Firebase)", `README.md:198-199`),
which is a roadmap line, not a provisioning task. Forcing this skill would invent work.

### 2. cv_repositioning_application_sprint — NOT APPLICABLE
Skill scope: reposition a source CV from verified facts only, ATS audit, live-verified
job targets. No CV, cover note, or application exists in the repo or task. The app may
one day be portfolio evidence for Zain, but that is a different deliverable; nothing to
audit against this skill now.

### 3. database_project_delivery — PARTIAL
Applicable only in its local-data-model sense (per task framing); judged on that scope,
not on a SQL engine the project never claimed.

What is good:
- Typed entities for all six proposal entities (`src/domain/types.ts:30-107`), pure
  domain layer, seeded data with relative dates so the demo never goes stale
  (`src/domain/seed.ts:36-40`), versioned storage key `bloodbridge-state-v1`
  (`src/state/AppContext.tsx:33`), corrupt-JSON fallback to fresh seed
  (`AppContext.tsx:345-353`), passwords never persisted (`AppContext.tsx:371`),
  secret scan of the repo clean (only test-fixture passwords), setup guide with
  prerequisites and exact commands (`README.md:105-136`).

Gaps:
- **[High] Fresh clone from the public GitHub repo cannot build Android.** Per task
  context, 12 binary files (launcher icons, `gradle-wrapper.jar`, `debug.keystore`)
  were excluded from the connector push, while they exist locally
  (`android/gradle/wrapper/gradle-wrapper.jar`, `android/app/debug.keystore`).
  `README.md:122-136` tells a cloner to `npm install` then `npm run android` /
  `gradlew.bat assembleDebug` with no step to restore the wrapper jar/keystore, so the
  documented path fails on a fresh clone — exactly the failure this skill's
  fresh-clone test exists to catch. Fix: push the binaries via normal git from the
  Windows machine (or document wrapper regeneration: `gradle wrapper` + keytool debug
  keystore), then re-test from a clean clone following only the README.
- **[Medium] No integrity enforcement in the store.** Persistence is one whole-state
  JSON blob in AsyncStorage (`AppContext.tsx:372-374`, 250 ms debounce, errors
  swallowed). No schema validation on hydrate beyond `Array.isArray(parsed.donors)`
  (`AppContext.tsx:346`) — a shape-corrupt but JSON-valid blob (e.g. `requests`
  missing) reaches the reducer (`AppContext.tsx:112-120`) and can crash hydration
  instead of falling back. No foreign-key/unique checks: seed donations reference
  `donorId: 'demo-user'` (`seed.ts:420,428`) who is not in the donors table;
  duplicate responses are only prevented in `ADD_RESPONSES`, not on create.
  Fix: validate the full shape (arrays + required fields + version) before HYDRATE,
  fall back to seed on any mismatch; add a reducer-level uniqueness guard on
  (requestId, donorId).
- **[Medium] No migration path.** Key is versioned (`-v1`) but there is no
  upgrade/migration code or idempotent upgrade script; any future shape change
  silently strands or crashes existing installs. Fix: store `{version, state}` and
  write one tested migration, or explicitly document wipe-on-version-bump for the MVP.
- **[Low] No ERD/data-model doc reconciled to code.** Proposal §11 lists entities
  that diverge from implementation (Match `scoreBreakdown`/`notifiedAt` not stored —
  `types.ts:77-83`; Notification `userId` absent — `types.ts:95-102`; `roles[]` vs
  single `role` — `types.ts:34`; separate DonorProfile absent). Fix: one-page
  data-model note generated from `types.ts`, listing deliberate divergences.
- Demo data is the normal path, not a labelled fallback — acceptable here because it
  is labelled as demo on essentially every screen and is the proposal's MVP scope;
  not counted as a defect, but it means this skill's "demo only as fallback" rule is
  consciously inverted for a semester build and should stay that way only while no
  real backend exists.

### 4. decision_grade_research — PARTIAL
Applicable to proposal claims sourcing. This proposal is unusually honest for its class,
which is why it is PARTIAL and not FAIL:
- Explicitly refuses invented evidence: "This proposal does not invent statistics or
  citations about them" (proposal p.4, §4); no market size, traction, or user counts
  claimed anywhere; limitations stated openly (p.15, §18; `README.md:189-195`);
  medical disclaimer and no-supply-guarantee repeated in proposal, README and app.
- Canonical-version discipline: README/ARCHITECTURE use the PDF's weights 35/30/15/12/8
  and B+ demo (`README.md:26-33`, `docs/ARCHITECTURE.md:5-6`), not the divergent
  pasted-text version; instructor name flagged "subject to confirmation" in both
  proposal (p.1, p.16) and README (`README.md:5-6`) instead of asserted.

Gaps:
- **[Medium] Sourcing is thin and undated.** References = 3 lines (proposal p.16):
  WHO FAQ PDF URL, Punjab Blood Transfusion Authority URL, and an uncited
  "standard compatibility chart" line. No publication/access dates, no reliability
  tags, no evidence log — the skill's minimum record. The one load-bearing medical
  claim (WHO ~12 weeks men / ~16 weeks women, p.8) rests on that single WHO source,
  not independently verified in this audit. Fix: add access dates + one-line
  reliability note per reference; cite a named source for the compatibility chart;
  keep an evidence log beside the proposal.
- **[Medium] Existing-systems comparison is unsourced generalisation** (p.4 table:
  social posts, static donor apps, hospital registers, NGO networks). Plausible, but
  no named system was examined; the "gap" conclusion therefore rests on assertion.
  Fix: name 2–3 real comparable apps/lists actually looked at, with date, or label
  the table as illustrative.
- **[Medium] Success criteria unmeasured.** Proposal §18 promises request creation
  "under one minute", §15 plans usability timing + physical-device testing; neither
  result exists in repo or README (emulator Home confirmation still pending per task
  context; `README.md:170-171` still says emulator run is unproven — stale against
  the reported successful Windows build). Fix: run the timed task once on the
  emulator, record the number and date in README; update the stale verification
  section with the actual build evidence.
- **[Low] Weights are design judgement, not evidence** — presented with rationale
  (O- preservation) but never labelled as chosen constants. One sentence saying so
  would close the viva question before it is asked.

### 5. documents_originality_checks — PARTIAL
Local inspection only; nothing was uploaded to any detector, per instructions.
- Good posture: no plagiarism-free / AI-free / detector-score guarantee is claimed
  anywhere in README, ARCHITECTURE, or proposal; fictional data and demo boundaries
  are labelled throughout; sources that are used are listed (proposal p.16).
- **[Medium] No originality check has actually been performed or recorded.** There is
  no detector report, no combined-text scan file, no sources/working-notes record in
  the repo — so if the university asks, there is nothing to show, and per this skill
  a score could only ever be reported as one tool's estimate on a date, never proof
  of authorship. Fix: with Zain's explicit permission naming tool + file, run one
  combined scan (proposal text + README) and file the dated report; keep sources
  beside the editable proposal source. Do not upload without that permission.
- **[Low] Template/boilerplate attribution absent.** `android/` and `ios/` are React
  Native CLI template projects (`docs/ARCHITECTURE.md:14`) with no LICENSE or
  attribution note in the repo root, so a reader cannot tell template code from
  authored code. Fix: add LICENSE + one README line marking template-derived folders.
- **[Low] Instructor identity still unresolved** ("subject to confirmation",
  proposal p.1/p.16; `README.md:5-6`) — a submission-blocking placeholder, not an
  originality defect, but it must be confirmed before submission.
- Proposal PDF metadata shows HeadlessChrome production (pdfinfo Creator); that is
  provenance of rendering, not evidence about authorship, and no claim is made from it.

### 6. governed_remote_operations — NOT APPLICABLE
Skill scope: least-privilege SSH onboarding, write-before-run records, read-only ops
console, proven live delivery. No remote machine is operated for this app; delivery is
a public GitHub repo plus local Windows run instructions and a log watcher script.
Nothing to govern, no console, no queued-message delivery.

### 7. graduate_admissions_planning — NOT APPLICABLE
Skill scope: master's programme verification, eligibility/timing gates, portfolio
tracks, consultant-claim audit. BloodBridge is a 7th-semester undergraduate course
project; no admissions, scholarship, or portal work is part of it.

### 8. live_app_hardcore_audit — PARTIAL
Boundary honoured: audit only, no code changed, no test data created (so no cleanup
owed), no live device run by this auditor — findings are from code/test/doc inspection
plus the auditor's own test/typecheck/lint runs. Owner-side verification still owed:
emulator Home-screen confirmation and the 2-minute viva walkthrough on device.

What passed, precisely:
- Matching core: all 64 compatibility combinations, hard filters with reasons,
  cooldown boundaries, O- preservation, proposal worked example 98/75/72, score cap,
  deterministic tie-breaking — 101/101 Jest tests pass (auditor-run). Headline count
  is honest but inflated in composition: 64 of 101 are the compatibility matrix;
  lifecycle has 9 tests; there are zero reducer/screen/navigation/persistence tests.
- Privacy gate in the domain layer: `canRevealContact` (`src/domain/lifecycle.ts:10-20`)
  is the single predicate used by Donor Details (`DonorScreens.tsx:173,238`) and
  Request Details (`RequestScreens.tsx:218,245`); phone absent from search/list/cards.
- Copy vs state: demo/simulated/fictional labelling is consistent on every screen
  inspected; no "live/real/automatic" claim contradicts the seeded reality. This is
  the trust defect this skill ranks high, and it is absent.
- Validation exists at form boundaries (`lifecycle.ts:79-151`) with inline errors;
  empty states exist for no matches / no requests / not-found after reset.

Findings (probe = code path; expected vs actual):
- **[High] State machine is enforced by buttons, not by the store.** Reducer actions
  `RESPOND` (`AppContext.tsx:169-204`), `MARK_ARRIVED` (205-220), `MARK_DONATED`
  (221-271), `CANCEL_REQUEST` (272-285) apply unconditionally: no check that the
  response is `pending`/`accepted`/`arrived`, that the request is open, or that the
  actor owns it. Consequences reachable by double-tap races or any future caller:
  donated → declined flip resurrects a fulfilled request to searching
  (`deriveRequestStatus`, `lifecycle.ts:42-58`); double `MARK_DONATED` double-counts
  totalDonations, response stats and donation records; a fulfilled or another
  person's request can be cancelled (UI gates at `RequestScreens.tsx:251,276,284,307`
  are the only guard). Fix: guard every transition in the reducer (allowed-from
  status + request open + ownership), return state unchanged on illegal transitions,
  add reducer tests for each illegal probe.
- **[High] Cancelled/expired/fulfilled requests stay actionable in donor mode.**
  `IncomingRequestsScreen` lists every `pending` response with no request-status
  filter (`RequestScreens.tsx:342`), and cancel does not close pending responses
  (`AppContext.tsx:272-285`), so donors can accept a cancelled request — violating
  proposal FR-12 ("donors are informed of closure") — and `canRevealContact` ignores
  request status, so an accepted donor's phone stays revealed forever after cancel/
  fulfil/expiry. Fix: filter incoming to open requests; on cancel/expire, move
  pending responses to a closed state; decide and document post-closure reveal policy.
- **[High] The signed-in user is not a donor in the system.** `isCurrentUser`
  (`types.ts:57`) is never set; sign-up blood group/role/availability
  (`AppContext.tsx:418-422`) never enter the donors pool; availability toggle
  (`HomeScreen.tsx:115-123`) changes nothing matching can see; `ownLastDonationDate`
  is a fixed seed value (`AppContext.tsx:52`) with no settings field, so proposal
  FR-02 (donor sets last donation date) and the eligibility-reminder feature are
  unimplemented, and History eligibility can never change. Role (donor/requester/
  both) is likewise cosmetic — every role can create requests and answer as donor.
  Fix: upsert the user as a donor record on sign-up/settings save (or explicitly
  descope FR-02 in README/proposal), wire availability + last-donation date into it,
  gate donor/requester surfaces by role or drop the role claim.
- **[Medium] Cross-request double-commitment.** Committed/declined filters are
  per-request only (`AppContext.tsx:460-500`, `RequestFlowScreens.tsx:195-202`); a
  donor who accepted one emergency is still ranked, notified and able to accept
  another simultaneously. Fix: exclude donors with accepted/arrived responses on any
  other open request from ranking/notification.
- **[Medium] Expiry is load-time only.** `isExpired` is applied in HYDRATE
  (`AppContext.tsx:112-120`) and nowhere else; a request whose needed-by passes
  while the app is open stays acceptable/donatable indefinitely. Fix: sweep on
  foreground/render of request lists and re-check in `respond`.
- **[Medium] Identity collision + data bleed on sign-out.** Every sign-in/sign-up
  gets id `demo-user` (`AppContext.tsx:381,402,420`); sign-out only nulls the user
  (`AppContext.tsx:524`), so the next person on the device inherits the previous
  person's requests, notifications and history as "mine". Demo-labelled, but it
  teaches the wrong model and breaks the two-role viva story. Fix: derive id from
  email for demo accounts; offer clear-data on sign-out.
- **[Medium] Distance ignores the request.** `distanceKm` is a static seed value
  "from central Lahore hospitals" (`types.ts:47-48`) used for scoring/radius
  (`matching.ts:257`) regardless of the request's city/hospital/area — a request
  created for Karachi still ranks Lahore donors as "2 km away"
  (`matching.ts:183`). Fix: at minimum filter/penalise by city mismatch and label
  the figure "seeded distance from central Lahore" in the explanation.
- **[Medium] Over-accept and duplicate-submit races.** The units cap in `respond`
  (`AppContext.tsx:502-517`) reads a stale closure snapshot, so two rapid accepts
  can both pass; Create Request has no submit lock/idempotency, so a double-tap
  creates duplicate requests + duplicate notifications. Fix: enforce the cap inside
  the reducer against current state; disable the button after first submit.
- **[Medium] `notifyMoreDonors` is unbounded and status-blind** (`AppContext.tsx:460-500`):
  widening notifies *all* fresh matches (initial notify is capped 5/10), including
  for cancelled/fulfilled requests, and there is no per-donor notify action in
  Smart Matches despite proposal "select and notify". Fix: cap widening batch,
  guard request open, or document auto-notify as the design.
- **[Low] Proposal divergences:** no arrived/remaining counter (FR-09;
  `RequestScreens.tsx:175-193` shows needed/accepted/donated only); requester phone
  never revealed to donor (FR-08 "each side"); planned urgency does not favour exact
  matches and critical does not widen radius beyond urgent (both 15 km,
  `AppContext.tsx:437-440`); response record counts donated only, not
  accepted-and-arrived (proposal §9); no automatic escalation timer or blood-bank
  prompt (§10); no pause/delete profile (§16 consent). Each is small; together they
  are viva exposure. Fix: implement the cheap ones (arrived count, escalation copy),
  descope the rest explicitly in README.
- **[Low] Settings allow cooldown of 1 day** (`ProfileScreens.tsx:213-216` accepts
  1–365), which can silently make ineligible donors "eligible" against the WHO
  guidance the proposal cites. Configurability is by design; a floor/warning below
  ~56 days would keep the demo honest. Also profile save does not validate phone
  format (`ProfileScreens.tsx:208-229`) unlike sign-up.
- **[Low] Persistence/privacy hygiene:** whole state incl. user phone/email, patient
  codes and notes sits in plaintext AsyncStorage, written on a 250 ms debounce with
  errors swallowed (`AppContext.tsx:368-375`) — kill the app inside the window and
  the last action is lost silently. Acceptable for fictional demo data; must be
  named before any real data touches it.

### 9. narrated_explainer_video — NOT APPLICABLE
Skill scope: scripted, segmented, verified narrated video of a document/Space.
No video was requested or produced for BloodBridge; the viva walkthrough is a text
script (`README.md:57-73`). If a demo video is later commissioned, this skill applies
then — including its rule not to upgrade uncertain claims in narration.

### 10. stepwise_quiz_preparation — NOT APPLICABLE
Skill scope: teach a tested chapter step-by-step with check questions. No quiz or
chapter is involved. Proposal Appendix B (likely viva questions) is a Q&A list, not
stepwise teaching; it could seed a future viva-prep session under this skill, but
nothing in the current deliverable is auditable against it.

### 11. vpn_tunnel_reliability — NOT APPLICABLE
Skill scope: diagnose blocked tunnels, layered fallback transports, leak tests.
BloodBridge has no networking at all in the MVP (local-first, simulated
notifications); no VPN, tunnel, or client config exists in app or delivery.

### 12. windows_service_executable_delivery — NOT APPLICABLE
Skill scope: Windows services/executables — identity/ACL model, signing, CI on a
Windows runner, installer trust. BloodBridge is an Android React Native app.
`scripts/watch-logs.ps1` (60 lines) is a developer log watcher and the README's
Windows section is dev-environment setup (`README.md:105-164`), not delivery of a
Windows executable or service; no signing/ACL/service surface exists to audit.



---

## Category: System skills (59)

## BloodBridge — System Skills Audit (/opt/muse/skills, all 59)

Target: `~/workspace/bloodbridge-app` (React Native 0.89.1 / TypeScript, Android-first semester MVP), proposal PDF `~/workspace/user/files/bloodbridge-complete-project-proposal.pdf` (16 pp, A4, tagged), `README.md` (199 lines), `docs/ARCHITECTURE.md` (91 lines), zip `~/workspace/your_files/bloodbridge-app.zip`, public repo github.com/zainmustafam977/bloodbridge (not live-fetched in this audit; repo-completeness evidence is from local artifacts + delivery record in context).
Audit only — no app code changed. Date: 2027-01-01.

Note on scope list: the task enumerated 58 names but said 59; the filesystem has 59, the extra being `transcribe-recordings`. All 59 on disk are screened below.

### Method / reading depth
- **Screened (frontmatter/opening + purpose) — all 59** SKILL.md files in `/opt/muse/skills/*/SKILL.md`.
- **Fully read + audited (10):** documents, form-design, file-hosting, scheduling, wide-research, goals, task-management, translation, health-review, messaging. The last six were boundary-checked in full and found NOT APPLICABLE for reasons given (not silently skipped).
- App evidence read: README, ARCHITECTURE, proposal PDF (extracted text, 744 lines), `AuthScreens.tsx`, `RequestFlowScreens.tsx` (Create Request), `ProfileScreens.tsx` (Settings), `components/ui.tsx` Field/ChipRow, `domain/lifecycle.ts` validators, tests grep, zip listing (105 entries).

### Counts
| Verdict | Count |
|---|---|
| PASS | 0 |
| PARTIAL | 4 (documents, form-design, file-hosting, scheduling) |
| FAIL | 0 |
| NOT APPLICABLE | 55 |
| **Total** | **59** |

No PASS is deliberate, not harshness: each genuinely applicable skill has at least one concrete, evidence-backed gap. No FAIL: nothing applicable is absent or broken end-to-end.

---

### Detailed findings — audited skills

#### 1. documents — PARTIAL
Skill bar: right format per reader; tie findings to source; verify consequential names/numbers; keep an editable source; check actual output/layout.
Strengths (evidence):
- Format choices are right: fixed-layout PDF proposal (16 pp A4, tagged, titled metadata), Markdown README/ARCHITECTURE for revision (`README.md:1-18`, `docs/ARCHITECTURE.md` layers/decisions/skill record).
- Numbers are internally consistent: weights 35/30/15/12/8 and B+ 98/75/72 demo agree across proposal (§7), `README.md:27-33,71-76`, and in-app banner `RequestFlowScreens.tsx:157-160`. Canonical-version choice (polished PDF over pasted draft) is stated (`ARCHITECTURE.md` Classification).
- Limitations/disclaimer are explicit, not buried (`README.md:15-18,186-193`; proposal §16/§18).
Gaps:
- **[medium] Consequential name unverified at submission point.** Instructor "M. Shahbaz Ali (subject to confirmation)" remains on proposal p.1 and `README.md:5-7`. The skill requires verifying consequential names against source; a title-page name still flagged unconfirmed is the single most visible document defect for grading. Fix: confirm instructor name and regenerate PDF + README line before submission; do not submit with the parenthetical.
- **[medium] No editable proposal source in the deliverable.** Zip contains no proposal at all (105 entries; no `.pdf`), and no proposal source (HTML/MD/DOCX) exists in the app tree — only the rendered PDF in `~/workspace/user/files/`. Any name/weight correction means rebuilding from outside the repo. Fix: commit proposal source + PDF under `docs/proposal/` so revisions start from source, per skill.
- **[low] README structure map is stale.** Project-structure block (`README.md:167-184`) omits `scripts/watch-logs.ps1` even though `README.md:134-135` instructs running it. Fix: add `scripts/` line.
- **[low] Thin referencing.** Proposal References = 3 items; WHO 12-week claim (§6, extracted ll.347-350) and PBTA interval are paraphrased without page/section pinpoint, and the compatibility chart is cited generically with no source. Adequate for a semester proposal, below the skill's tie-to-source bar. Fix: add pinpoint (document + section) for WHO/PBTA and a named source for the ABO/Rh chart.
- Not checked: rendered-page visual layout of every PDF page (text extraction + metadata only) — layout defects beyond text order cannot be ruled out.

#### 2. form-design — PARTIAL
Skill bar (adapted from survey forms to in-app forms): ask only what's needed, one thing per question, required only when essential, branching to skip inapplicable questions, sensitive items late/protected, test validation incl. incomplete responses, treat contact details as private.
Strengths:
- Single-choice chips for mutually exclusive answers with radio semantics (`ui.tsx:194-231`); labelled fields, correct keyboards/autocomplete on Sign In (`AuthScreens.tsx:98-116`), secure password entry, live-region errors (`ui.tsx:185-189`), domain-layer validators with unit tests (`lifecycle.ts:87-151`, `__tests__/lifecycle.test.ts:112-137`).
- Privacy promise at point of collection (`AuthScreens.tsx:240-243`); password never stored, stated in-form (`:94-97,174-177`); notes explicitly "(optional)" (`RequestFlowScreens.tsx:150`) with 300-char cap (`lifecycle.ts:121-123`).
Gaps:
- **[high] Donor phone is effectively optional, defeating the core flow.** `validateAuthInput` only checks phone format if non-empty (`lifecycle.ts:143-149`), and Settings save does no phone validation at all (`ProfileScreens.tsx:208-228`). A donor can register/save with no number, yet the product promise is contact-after-accept (`AuthScreens.tsx:242`). UI also doesn't mark it optional, so requiredness is ambiguous. Fix: require a valid mobile for donor/both roles (branch by role), label required/optional consistently, reuse the same validator in Settings.
- **[medium] No branching by role; missing eligibility inputs.** Blood group is asked of requester-only users (`AuthScreens.tsx:221-226`), while proposal FR-02 (donor sets availability + last donation date) has no form fields — signup hard-codes availability `'now'` and no last-donation date (`AppContext.tsx:389,412,420`). New donors therefore appear eligible/available by default. Fix: branch — donor/both get blood group + availability + last-donation date (or "never donated"); requester-only skips them.
- **[medium] Leading defaults on safety-critical fields.** SignUp pre-selects role "both", blood group "B+", city "Lahore" (`AuthScreens.tsx:138-140`); Create Request pre-fills B+, 2 units, critical, "Patient A", "Demo Medical Complex" (`RequestFlowScreens.tsx:40-50`). The demo subtitle discloses this (`:87`), which mitigates for the viva, but a defaulted blood group is exactly the field that must be an active choice. Fix: keep demo pre-fill behind the demo entry point; in the real form require explicit blood-group selection (no default) and confirm group+units on submit.
- **[low] Validation UX polish.** Errors don't clear as the user types, no focus/summary moves to first error, notes has no counter/`maxLength` (error only after submit), SignUp email/phone/password lack `autoComplete` (present on SignIn), and `requiredBy` error (`lifecycle.ts:119`) has no field to attach to (unreachable via chips, but would be invisible if ever triggered). Fix: clear-on-edit, `maxLength=300` + counter, autocomplete parity, surface form-level errors.
- **[low] Patient identifier wording invites over-collection.** "Patient name or code" (`RequestFlowScreens.tsx:120`) plus free-text notes shown on request detail (`RequestScreens.tsx:196-197`) can collect identifying/medical detail the matching doesn't need (proposal §16 promises data minimisation). Fix: label "Patient code (not full name)", hint "don't include phone numbers or medical history" under Notes.

#### 3. file-hosting — PARTIAL
Skill bar: match access/audience/expiry to need, established hosts only, verify remote name/size/permissions as recipient, state who can open it and when it expires, keep original.
Strengths: delivery used a public GitHub repo chosen by the owner plus a local zip; no anonymous/risky host; zip excludes `node_modules` and includes native projects, `gradle-wrapper.jar`, `debug.keystore`, README, docs (105 entries).
Gaps:
- **[high] Public repo clone is not build-complete.** Per delivery record, 12 binary files (launcher icons, `gradle-wrapper.jar`, `debug.keystore`) were excluded from the connector push, so a fresh clone cannot build Android without sourcing them elsewhere — while the zip does contain them. The two channels disagree about completeness, and README gives no warning. Fix: push binaries via git from the student's machine (or attach the zip as a GitHub Release asset) and state in README which artifact is canonical.
- **[medium] Zip is stale relative to the app/README.** Zip README is 173 lines vs current 199, and the zip has no `scripts/` — so a zip recipient following current instructions (`README.md:134`) hits a missing `watch-logs.ps1`, and vice versa. No version/date/checksum on the zip to detect this. Fix: regenerate zip from current tree, name it with date/version, publish SHA-256 alongside.
- **[low] No access/expiry statement travels with artifacts.** Nothing in README says the repo is public (anyone can read student name/ID `README.md:5`) — that exposure was owner-chosen, but the skill bar is to state who can open it. Fix: one line in README/delivery note: public repo, fictional data only, no expiry.

#### 4. scheduling — PARTIAL
Skill bar (adapted): unambiguous date/time + timezone, real deadlines vs planned times, read-back/confirmation, no silent conversion.
Strengths: relative "Needed within 2/6/24/72 hours" chips (`RequestFlowScreens.tsx:31-36,113-118`) avoid timezone entry errors for an emergency flow; `requiredBy` must be future (`lifecycle.ts:114-120`); expiry lifecycle exists.
Gaps:
- **[medium] No exact needed-by time and no timezone display.** Planned requests (e.g. surgery tomorrow 09:00 PKT) cannot be expressed — only four relative buckets; stored ISO instant is never shown back with timezone for confirmation. Fix: add date/time picker for "Planned" urgency, display "Needed by <date, time PKT>" on review/detail.
- **[low] Urgency and deadline can contradict** (critical + 72 h, planned + 2 h) with no warning; notify count keys off urgency alone (`AppContext.tsx:443`). Fix: soft warning or derive suggested urgency from window.

#### 5–10. Fully read, boundary-checked → NOT APPLICABLE
- **wide-research — N/A.** Skill is a fan-out coordination workflow for many independent inputs with a normalized schema; BloodBridge proposal research was single-topic synthesis. Proposal evidence quality is audited under documents (thin referencing, above) — no wide-research workflow was required or claimed.
- **goals — N/A.** Skill governs Muse user-goal records/support; the app has no goal feature and no goal record is part of the deliverable. (Semester delivery itself was tracked outside the repo.)
- **task-management — N/A.** Skill governs the user's task app/commitments; app contains no task list. Proposal §14 gives a 10-week phase plan, but no task system is in scope for the MVP.
- **translation — N/A (deferred, correctly).** Urdu/English interface is explicit future scope (`README.md:199`); MVP is English-only. Caveat for later: all UI strings are hard-coded in screens (no i18n layer), and medical terms (compatibility, cooldown, cross-matching) will need a glossary + RTL layout pass — budget for extraction, not just translation.
- **health-review — N/A.** Skill is for a user's clinical records/clinician-visit prep; BloodBridge holds no clinical records. Adjacent duty — not overstating medical authority — is met via disclaimer (`README.md:15-18`, `ProfileScreens.tsx:458`) and configurable (not hard-coded) cooldown (`ProfileScreens.tsx:289-292`).
- **messaging — N/A.** Skill is sending messages as the user via connected accounts; the app sends nothing externally — notifications are simulated in-app and contact is a `tel:` link shown only post-acceptance (`RequestScreens.tsx:324-338`). No messaging account, template, or consent flow is in MVP scope; SMS/push is future scope (`README.md:198`).

---

### Full matrix — all 59 system skills
| # | Skill | Verdict | One-line evidence / reason |
|---|---|---|---|
| 1 | advertising-campaigns | NOT APPLICABLE | No ads/business promotion; semester MVP with fictional donors. |
| 2 | business-brief | NOT APPLICABLE | No business entity to brief; not a commercial product. |
| 3 | business-finance | NOT APPLICABLE | No bookkeeping/invoicing; voluntary donation, no payments (proposal §16). |
| 4 | custom-connector-setup | NOT APPLICABLE | No external API/MCP connector needed; local-first, no backend. |
| 5 | customer-outreach | NOT APPLICABLE | No customer list/campaign; donors are seeded fictional. |
| 6 | device-data | NOT APPLICABLE | App does not read cached contacts/calendar from Muse storage. |
| 7 | documents | **PARTIAL** | Strong README/proposal consistency, but instructor name unconfirmed, no editable proposal source in deliverable (see §1). |
| 8 | email-management | NOT APPLICABLE | No email feature; auth is demo-only, no mail sent. |
| 9 | event-tickets | NOT APPLICABLE | No events/ticketing. |
| 10 | experience-booking | NOT APPLICABLE | No tours/activities booking. |
| 11 | file-hosting | **PARTIAL** | Public repo clone missing 12 binaries; zip stale (173- vs 199-line README, no scripts/) (see §3). |
| 12 | financial-planning | NOT APPLICABLE | No personal finance decision in scope. |
| 13 | fitness-tracking | NOT APPLICABLE | No activity/sleep/recovery tracking; eligibility ≠ fitness data. |
| 14 | flight-booking | NOT APPLICABLE | No travel. |
| 15 | flight-tracking | NOT APPLICABLE | No flights. |
| 16 | food-ordering | NOT APPLICABLE | No food ordering. |
| 17 | forget | NOT APPLICABLE | No request to forget personal information; demo data reset is in-app (`ProfileScreens.tsx:298-328`). |
| 18 | form-design | **PARTIAL** | Good chips/validation, but donor phone optional, no role branching/eligibility fields, defaulted blood group (see §2). |
| 19 | generate_podcast | NOT APPLICABLE | No podcast deliverable. |
| 20 | goals | NOT APPLICABLE | Fully read; Muse goal-record guidance, no goal feature/record in deliverable (see §5–10). |
| 21 | groceries | NOT APPLICABLE | No grocery shopping. |
| 22 | health-review | NOT APPLICABLE | Fully read; no clinical records/visit prep — disclaimer duty met (see §5–10). |
| 23 | home-control | NOT APPLICABLE | No home devices. |
| 24 | home-search | NOT APPLICABLE | No property search. |
| 25 | hotel-booking | NOT APPLICABLE | No lodging. |
| 26 | image-search | NOT APPLICABLE | No web image sourcing; inline SVG icons only. |
| 27 | knowledge-organization | NOT APPLICABLE | Docs live in repo Markdown; no notes-app organization task. |
| 28 | live-page-checks | NOT APPLICABLE | No product price/stock checks. |
| 29 | marketplaces | NOT APPLICABLE | No buying/selling; blood must never be a marketplace (proposal §16). |
| 30 | media-library | NOT APPLICABLE | No user photo library use. |
| 31 | meeting-follow-up | NOT APPLICABLE | No meeting notes/follow-ups in deliverable. |
| 32 | messaging | NOT APPLICABLE | Fully read; no external messaging — simulated notifications + post-accept `tel:` only (see §5–10). |
| 33 | mortgage-comparison | NOT APPLICABLE | No loans/mortgages. |
| 34 | muse-early-access | NOT APPLICABLE | No early-access join request. |
| 35 | muse-feedback | NOT APPLICABLE | No feedback filing requested. |
| 36 | muse_db | NOT APPLICABLE | No Muse database inspection needed; app state is AsyncStorage. |
| 37 | music-discovery | NOT APPLICABLE | No music. |
| 38 | place-discovery | NOT APPLICABLE | Hospitals/areas are seeded text, not place search; live location is future scope (`README.md:198`). |
| 39 | proactive-work | NOT APPLICABLE | This audit is commissioned work, not unasked proactive scaffolding. |
| 40 | remember-products | NOT APPLICABLE | No shopping products to remember. |
| 41 | restaurant-reservations | NOT APPLICABLE | No dining reservations. |
| 42 | scheduling | **PARTIAL** | Relative needed-by chips work, but no exact time/timezone confirmation for planned requests (see §4). |
| 43 | self-awareness | NOT APPLICABLE | No self-referential identity question in scope. |
| 44 | share-ideas | NOT APPLICABLE | No Muse Idea publication requested; GitHub repo is the sharing route. |
| 45 | shopping | NOT APPLICABLE | No product shopping. |
| 46 | smb-product-shots | NOT APPLICABLE | No product photos for sale. |
| 47 | social-content-performance | NOT APPLICABLE | No social content/analytics. |
| 48 | social-publishing | NOT APPLICABLE | No social posting; public repo ≠ social publishing. |
| 49 | spoken-audio | NOT APPLICABLE | No voice note/narration deliverable. |
| 50 | store-operations | NOT APPLICABLE | No store/inventory/orders. |
| 51 | subscription-status | NOT APPLICABLE | No Muse subscription question. |
| 52 | task-management | NOT APPLICABLE | Fully read; no task app/feature — proposal §14 timeline only (see §5–10). |
| 53 | transcribe-recordings | NOT APPLICABLE | No audio/video transcription. (On disk; omitted from task's enumerated list.) |
| 54 | translation | NOT APPLICABLE | Fully read; Urdu/English explicitly future scope (`README.md:199`), strings hard-coded (see §5–10). |
| 55 | trip-planning | NOT APPLICABLE | No trip itinerary. |
| 56 | trip-transport | NOT APPLICABLE | Donor distance is seeded km, not transport booking. |
| 57 | wearables-comms | NOT APPLICABLE | No glasses calls/texts. |
| 58 | wide-research | NOT APPLICABLE | Fully read; fan-out workflow not required for single-topic proposal (see §5–10). |
| 59 | workout-planning | NOT APPLICABLE | No exercise programming. |

### Top findings (ranked)
1. **[high, form-design]** Donor phone optional/unvalidated in Settings — breaks contact-after-accept promise.
2. **[high, file-hosting]** Public GitHub clone not build-complete (12 binaries missing); zip complete but stale — channels disagree, README silent.
3. **[medium, documents]** Instructor name still "subject to confirmation" on proposal title page + README — confirm before submission; commit editable proposal source.
4. **[medium, form-design]** No role branching; FR-02 availability/last-donation not collected — new donors default available/eligible; blood group pre-defaulted B+.
5. **[medium, scheduling]** No exact needed-by datetime/timezone for planned requests.



---

## Utilization record

- **Custom skills read in full (63/63):** architecture 15 (14 `architecture_*` + `enterprise_engineering_orchestration`), superpowers 11, security 6 (incl. `security_insecure_defaults` reference categories via manual sweep and the cloudflare desktop/mobile companion), frontend/quality 9, devops/database 10, misc pre-existing 12. Note: `web_design_guidelines` requires a bundled `references/command.md` that is missing from its install — audited on transferable principles, flagged in its section.
- **System skills (59/59 screened):** frontmatter/opening of every SKILL.md read; 10 read in full (documents, form-design, file-hosting, scheduling, wide-research, goals, task-management, translation, health-review, messaging); 4 audited PARTIAL, 55 NOT APPLICABLE with one-line reasons. The 59th skill on disk is `transcribe-recordings`.
- **Verification rerun in `~/workspace/bloodbridge-app`:** `npm test` — **101 passed / 101 total, 2 suites, exit 0** (72 of 101 are generated compatibility cases); `npm run typecheck` — **clean, exit 0**; `npm run lint` — **0 errors, 32 warnings** (31 inline-styles + 1 `react/no-unstable-nested-components` at `App.tsx:67`), exit 0. Independently reproduced by two auditors.
- **Inspected:** all `src/` domain/state/screen/component source, both test files, README, `docs/ARCHITECTURE.md`, `package.json`/lockfile, `.gitignore`, AndroidManifest/build.gradle, proposal PDF (text-extracted, 16 pp A4), zip contents vs working tree, repo structure (`.github/` absent).
- **Not verified:** live device/emulator rendering (Home-screen confirmation still owner-side), TalkBack/visual inspection (source-level a11y only), GitHub repo contents live-fetched (completeness judged from local artifacts + delivery record), `npm audit` advisory status (registry returned 403), merged-manifest cleartext value.
- **No app code was changed by this audit.** This report is the only file written.
