# BloodBridge — Code Review Record, 2027-01-01

Recorded under BB-027. Honest framing: **no pre-merge code review
occurred during the build** — the MVP was pushed directly to `main`.
The first fresh-context review is the independent all-skills audit
(`docs/AUDIT-ALL-SKILLS-2027-01-01.md`, 122 skills, 58/100), done
after merge. This file records that review's findings and their
disposition; it does not retroactively claim a pre-merge review.

## Review scope and method
Audit inspected App.tsx, `src/` (domain/state/screens/components/
navigation/theme), `__tests__/`, docs, package.json, Android Gradle/
manifest config, and the proposal PDF; verification commands were
rerun fresh. Findings were converted 1:1 into tracked items
BB-001..BB-042 in `docs/FIX-TRACKING-2027-01-01.md` — that doc is
the disposition ledger (status + verification per finding).

## Disposition summary (as of this record)
- Fixed with TDD red→green evidence: unguarded reducer transitions
  (BB-001), double-submit buttons (BB-002), closed requests actionable
  (BB-003), phone visible after closure (BB-004), signed-in user not
  in donor pool (BB-005), donor phone validation (BB-006), silent
  persistence failure (BB-007), weak hydration (BB-008), no error
  boundary (BB-009), zero logging (BB-010).
- Fixed/documented: CI workflow added locally (BB-012), privacy
  wording corrected (BB-014), sign-out isolation/delete-my-data
  (BB-015), ProGuard + release gate (BB-016), DEMO_MODE fail-closed
  (BB-017), INTERNET permission + input caps (BB-018), `.gitignore`
  keystore scoping (BB-019), documentation/process packet
  (BB-020..BB-026, BB-028, BB-029, BB-031, BB-040).
- Blocked with exact unblock: fresh-clone binaries need push
  approval (BB-011); instructor name needs user confirmation
  (BB-030).
- Still open at this record: BB-013, BB-032..BB-039, BB-041, BB-042
  (see tracking doc for current counts — they change per item).

## Review judgement retained
Strengths credited by the audit and kept: pure domain layer with
centralised scoring/privacy predicate, honest limitations/disclaimer,
right-sized local-first shape. Weaknesses not waived by MVP scope:
state-boundary guards, silent failures, missing process artifacts —
addressed above or tracked open (historical wording, preserved;
RD-027 label: "addressed" here includes record-honesty fixes — see
the delta-wording rule in
`docs/ROUND-4-PROCESS-RECORD-2027-01-01.md`). No finding was
rejected as invalid
in this disposition; REJECTED count in tracking remains 0.

## Future review rule
See "Contribution and review rule" in README: branch + PR + review
checklist before merge to main; direct-to-main pushes are no longer
the process. Any GitHub push still needs the user's explicit
approval (standing rule) — the PR rule does not override that.

## Round-2 review adjudication (RB-024, 2027-01-01)

The re-audit (`docs/REAUDIT-ALL-SKILLS-2027-01-01.md`, 78/100) is the
second fresh-context review. Adjudication of its findings, recorded
honestly: **no finding was rejected as invalid** — all 30 actionable
findings became RB-001..RB-030, and the 4 non-actionable ones are
BLOCKED with exact unblocks (RB-031 push approval, RB-032 instructor
name, RB-033 owner device acceptance, RB-034 broken
`web_design_guidelines` skill install, out of app scope). Where the
re-audit downgraded a skill for documentation drift rather than code
(layered architecture PASS→PARTIAL), that judgement was accepted as
correct: the layer map, not the layering, was wrong. Overstated
wording findings ("fail-closed", "FK enforcement", "PII-safe") were
accepted and corrected to exact guarantees (RB-012) rather than
defended. Packet-3 items are dispositioned in
`docs/FIX-TRACKING-2-2027-01-01.md` with per-item evidence; this
section is the adjudication record, the tracking doc is the ledger.
