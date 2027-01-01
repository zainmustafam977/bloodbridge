# BloodBridge — Plan and Execution Ledger

Recorded 2027-01-01 (BB-026). This is a **retrospective** record: it
does not claim a written plan, brainstorming design doc or approval
gate existed before the build where none is evidenced. The audit
(`docs/AUDIT-ALL-SKILLS-2027-01-01.md`) found those process artifacts
absent; this ledger records what actually happened, in order, and
points to the live execution ledger for fixes.

## What actually happened (evidenced sequence)
1. Proposal first: complete Mobile Application Development proposal
   received 2027-01-01 for Muhammad Zain (F2023266257), UMT.
2. Conflict surfaced: polished PDF vs pasted-text version differed in
   weights/demo. Decision: polished PDF canonical — now ADR-0000.
3. Human decision: start the React Native build (2027-01-01).
4. Build: React Native 0.89.1/TypeScript MVP, 19 seeded fictional
   donors, all MVP screens, matching/lifecycle/privacy logic;
   domain tests written first (TDD recorded in ARCHITECTURE
   skill-utilization record). Verified at build: 101 Jest tests,
   typecheck clean, lint 0 errors, Metro Android bundle built.
5. Windows acceptance attempt: Gradle BUILD SUCCESSFUL twice, APK
   installed/launched on Medium_Phone_API_37 emulator; Metro
   port confusion resolved to Dev server ready on 8081; Home-screen
   confirmation still pending (now RC-033).
6. Human decision: public GitHub repo. Repo created and 59 text
   files pushed to main; 12 binary files excluded by that route —
   fresh clone cannot build (BB-011). Log watcher + README debugging
   section pushed afterwards. (No further push without explicit
   user approval.)
7. Independent audit 2027-01-01: 122 skills, PASS 1 / PARTIAL 38 /
   FAIL 8 / NOT APPLICABLE 75, overall 58/100.
8. Fix execution in packets, severity/dependency order, tracking
   updated after every item: packet 1 BB-001..006, packet 2
   BB-007..010, packet 3 BB-011..019 (except BB-013), packet 4
   BB-020..031 + BB-040 (documentation/process). Remaining items
   stay TODO/BLOCKED in the tracking doc until done — this ledger
   does not pre-claim them.

## Live execution ledger
Round 1: `docs/FIX-TRACKING-2027-01-01.md` (BB-001..BB-042);
round 2: `docs/FIX-TRACKING-2-2027-01-01.md` (RB-001..RB-034);
round 3 (current): `docs/FIX-TRACKING-3-2027-01-01.md`
(RC-001..RC-034) — one row per finding with status and verification
evidence, summary counts, and a per-packet verification log. If this
file and the current tracking doc disagree, the tracking doc wins.

## Process gaps acknowledged (not backfilled)
- No pre-build brainstorming design doc / approaches approval gate
  artifact exists; scope and canonical-source decisions were human
  decisions recorded after the fact (ADR-0000, ARCHITECTURE).
- No pre-merge code review occurred; the MVP was pushed directly to
  main. First fresh-context review is the 2027-01-01 audit; see
  `docs/CODE-REVIEW-2027-01-01.md` and the future PR rule in README.
- Superpowers skills were installed the same day as the build; only
  TDD is recorded as invoked during the build. Later fix packets use
  TDD red→green per item as recorded in the tracking doc.

## Forward plan (round 1, superseded)
The round-1 forward plan recorded here originally (zip rebuild,
instructor-name decision, code/UX fixes, emulator acceptance, final
verification) was executed across rounds 1–3 except the three items
still BLOCKED in the round-3 tracking doc: push approval (RC-031),
instructor name (RC-032) and owner emulator acceptance (RC-033).
Order and status live in the tracking doc, not duplicated here.

## Round 2 (re-audit fix programme, 2027-01-01)

9. Fresh re-audit against every installed skill
   (`docs/REAUDIT-ALL-SKILLS-2027-01-01.md`): 78/100, PASS 7 /
   PARTIAL 40 / FAIL 1 / N-A 74. Every round-1 DONE was treated as a
   claim to verify; two new medium holes were proven (DEMO_MODE
   hydrated-session bypass, semantically corrupt hydration).
10. Round-2 fix programme: 34 items RB-001..RB-034 in
    `docs/FIX-TRACKING-2-2027-01-01.md` (the live ledger for this
    round; if this file and that doc disagree, that doc wins),
    executed packet by packet with tracking updated after every item.
    Packet 3 (DevOps/backup/documentation) record: see RB-024 entry
    in `docs/UTILIZATION-RECORD-2027-01-01.md`.
11. Honest sequencing note (round-2 packet 3, retrospective —
    historical counts in this item are as-of that packet, not
    current): packet 3 was
    briefed as starting after packets 1–2 (16/34 DONE, 292 tests),
    but in the workspace it actually started from the pre-round-2
    baseline (207/207, tracking 0 DONE) while other packets landed
    in parallel. Packet 3 therefore verified its own baseline,
    implemented the shared semantic validator inside RB-022 rather
    than assuming RB-002, and timestamped doc numbers as-of-writing
    for coordinator recount at freeze. This paragraph is a
    retrospective record of that discrepancy, not a claim that the
    planned sequence occurred.

## Round 3 (re-audit-2 fix programme, 2027-01-01) — RC-026 process record

Recorded 2027-01-01 during packet 4, from evidenced records only
(`docs/REAUDIT-2-ALL-SKILLS-2027-01-01.md`,
`docs/FIX-TRACKING-3-2027-01-01.md` and its packet verification log).
Where a record does not exist, that is stated; nothing is backfilled.

### What actually happened (evidenced sequence)
12. Second fresh re-audit against every installed skill
    (`docs/REAUDIT-2-ALL-SKILLS-2027-01-01.md`): 82/100, PASS 6 /
    PARTIAL 45 / FAIL 0 / N-A 71. Read-only; no code changed by the
    audit. Its finding 6 was a process finding: round-2 packets ran
    in parallel over shared files/state (wrong baselines, cross-packet
    reds, a DONE claimed on a non-green suite), violating both
    execution skills.
13. Human decision: fix the remaining findings first, push later.
    No push/publish/spend/account access in this round; the three
    carried BLOCKED items (push approval, instructor name, owner
    emulator acceptance) stayed blocked, not worked around.
14. Round-3 fix programme: 34 items RC-001..RC-034 in
    `docs/FIX-TRACKING-3-2027-01-01.md`, which is the live ledger for
    this round (if this file and that doc disagree, that doc wins).
    Items were grouped into sequential packets by dependency/theme:
    packet 1 security/API/data (RC-001/002/004/005/006), packet 2
    code quality/frontend (RC-003/007/008/009/010/011/034), packet 3
    DevOps/dependencies/references/database
    (RC-012/013/014/015/016/030), packet 4 architecture/process/
    observability/performance documentation + Diagnostics metrics
    (RC-018..RC-029). RC-017 (doc-number freeze) is sequenced as the
    final packet, after counts settle, so docs cannot drift again —
    the direct correction of re-audit-2 finding 1's root cause.

### Subagent-choice record (including the sequential execution model)
- Choice made: packets executed by subagents with **exclusive tree
  access, strictly sequentially** — one packet at a time, each
  verifying its baseline against the previous packet's recorded
  completion counts before changing anything, updating the tracking
  file item-by-item, and recording baseline + final
  test/typecheck/lint in the packet verification log.
- Why: re-audit-2 finding 6 proved parallel packets over this shared
  tree produce wrong baselines and cross-packet reds. The
  dispatching-parallel-agents rule (parallel only for genuinely
  independent tasks) therefore forbids parallel packets here: they
  share files, state and the tracking ledger, so they are dependent
  by construction.
- Alternatives considered and rejected: (a) parallel packets with a
  coordinator merge — the exact round-2 failure mode; (b) one
  monolithic agent run for all 34 items — loses per-packet
  verification boundaries and makes a mid-run failure unrecoverable
  to a known-green point; (c) no subagents, main agent only — viable
  but discards the packet isolation that makes each packet's
  baseline/final evidence attributable.
- Honest limits of this record: packet briefs and per-item tracking
  evidence exist; exact invocation timestamps, agent/session
  identifiers and per-skill read receipts for packets 1–3 were not
  recorded and are **not** reconstructed here. Skill use is evidenced
  by the tracking doc's source column + verification text per item,
  and summarised in `docs/UTILIZATION-RECORD-2027-01-01.md`.

### Plan form (honest)
No separate `superpowers_writing_plans` plan file was created for
round 3. The plan of record is the tracking doc itself: item list
with finding, source skills, evidence, planned fix, status and
verification, plus the packet grouping and sequencing rules in its
header. Packet briefs restated their item subset and constraints
(local fixes only; canonical weights 35/30/15/12/8, B+ demo
98/75/72 and honest demo labelling preserved; no zip rebuild until
the freeze packet). Recording this as-is rather than retro-fitting a
plan template after execution.

### Ledger and rulings (decisions taken during round 3)
- **Sequential over parallel** (above) — ruling from re-audit-2
  finding 6.
- **Doc freeze last** (RC-017): volatile numbers are linked to the
  tracking doc instead of copied into prose; docs touched by earlier
  packets must not quote stale counts.
- **Canonical preserved**: weights 35/30/15/12/8, B+ demo 98/75/72,
  phone-after-acceptance, honest demo labelling — no packet may trade
  these away.
- **Blocked means blocked**: push (RC-031), instructor name (RC-032)
  and owner emulator acceptance (RC-033) were not circumvented;
  `npm audit`'s registry-policy 403 (RC-015) was recorded with proof
  and not bypassed, and no clean-audit claim was made.
- **TDD where practical**: code items record red-first evidence in
  their tracking rows (e.g. RC-001/002/004/005/006/007/010/011/030);
  documentation items record source-verification instead, and say so.
- **No new overall score** will be claimed at round-3 completion;
  that requires another fresh re-audit (tracking doc delta note).

### Metro debugging record — phases as actually known
The Metro "Unable to load script" incident predates round 3 (owner
Windows run, 2027-01-01) and remains open only as owner acceptance
(RC-033). As evidenced in README's debugging record and RUNBOOK §1:
(1) symptom — Gradle BUILD SUCCESSFUL twice, APK installed/launched
on the Medium_Phone_API_37 emulator, red screen "Unable to load
script", app could not fetch the JS bundle; (2) root cause as
recorded — Metro not serving on the port the app expected, 8081 vs
8082 confusion between terminals/runs; (3) fix that worked — stop
Metro, restart with reset cache, "Dev server ready" on 8081, reload
the app; lesson: exactly one Metro terminal on 8081 before
`npm run android`, log watcher + Metro terminal together.
**Not evidenced and not claimed:** a formal systematic-debugging
phase record (hypothesis log, bisection, minimal reproduction) for
this incident, and on-device confirmation that the reload reached
the Home screen — that confirmation is still pending (RC-033), so
the fix is recorded as "Metro ready on 8081", not "app verified on
device". No phase record is backfilled here.

15. Round-3 completion (final packet, 2027-01-01): RC-017 doc-drift
    freeze executed last as sequenced — current-state docs swept
    against the tree, volatile numbers linked to the tracking doc,
    historical records labelled historical — followed by final
    test/typecheck/lint/bundle verification and a zip rebuild with
    recorded SHA-256. Round 3 closes at 31 DONE / 3 BLOCKED
    (RC-031 push approval, RC-032 instructor name, RC-033 owner
    acceptance); no new overall score is claimed without a fresh
    re-audit. Exact evidence: `docs/FIX-TRACKING-3-2027-01-01.md`.

## Round 4 (re-audit-3 fix programme, 2027-01-01) — RD-028 process record

Recorded 2027-01-01 during packet 4, from evidenced records only
(`docs/REAUDIT-3-ALL-SKILLS-2027-01-01.md`,
`docs/FIX-TRACKING-4-2027-01-01.md` item rows + packet verification
log, `docs/ROUND-4-PROCESS-RECORD-2027-01-01.md`). The tracking doc
is the live ledger for this round; if this file and that doc
disagree, that doc wins.

### What actually happened (evidenced sequence)
16. Third fresh re-audit against every installed skill
    (`docs/REAUDIT-3-ALL-SKILLS-2027-01-01.md`): 86/100, PASS 15 /
    PARTIAL 37 / FAIL 0 / N-A 70. Read-only; its ranked findings
    included a load-flaky suite, two LOW–MEDIUM/LOW security-data
    holes (undo snapshot, deep-nesting import), logger/reset
    residuals, supply-chain residuals and process-form gaps.
17. Human decision: fix the remaining findings first, push later.
    Local fixes only; no push/publish/spend/account access. The
    three carried BLOCKED items stayed blocked: RD-031 push
    approval, RD-032 instructor name/editable source, RD-033 owner
    device acceptance/drills.
18. Round-4 fix programme: 33 items RD-001..RD-033, sequential
    packets with exclusive tree access (round-3 model retained),
    tracking updated after each item, doc-number refresh sequenced
    last (RD-029), zip after freeze (RD-030). Canonical weights
    35/30/15/12/8, B+ demo 98/75/72, honest demo labelling and
    phone-after-acceptance preserved in every packet brief.

### Packet briefs, implementer outcomes, exact verification

Verification figures are transcribed exactly from the tracking
doc's packet verification log; the log remains the evidence.

| Packet | Brief (items + constraints) | Implementer outcome | Exact verification (from tracking log) |
|---|---|---|---|
| 1 | RD-001..RD-006: suite flake root-cause, undo-snapshot owner binding, deep-nesting refusal, error-boundary reset ordering, logger clear semantics, caps/export round-trip. RED-first per code item; no doc numbers, no zip, no score | RD-002..RD-006 DONE with RED evidence per row; RD-001 fix landed (testTimeout 15000 + maxWorkers 2, justified) but left IN PROGRESS — 5 consecutive final-tree runs incl. cold still owed in final verification | Cold-cache `npm test` 316/316, 31/31 suites (16.893 s) + warm 316/316, 31/31 (4.581 s), both exit 0; typecheck clean; lint clean `--max-warnings 0` |
| 2 | RD-007..RD-014: threat-model exact wording, App.tsx seam mapping, ADR follow-ups, persistence split + reducer export narrowing, ESLint `.ts` globs, a11y disabled/error association, dark theme + keyboard avoidance, request-form defaults. Device render proof not claimable (RD-033) | RD-007..RD-014 all DONE, none blocked/rejected; 32 new tests; dark-mode device proof explicitly not claimed | Full `npm test` 348/348, 34/34 suites (6.88 s), exit 0; typecheck clean; lint clean `--max-warnings 0` (RD-011 probes failed lint as designed, then removed) |
| 3 | RD-015..RD-019: CI audit gate + bundle budget, packageManager pin + install-script gate, gitignore secret patterns, release signing gate enforcement, runner pin. No fake clean-audit claim; source-verify Gradle (no SDK) | RD-015..RD-019 all DONE; local `npm audit` still 403 policy_denied (one attempt, CI gate is first real result after RD-031); fresh `npm ci` honestly not run locally | Full `npm test` 348/348, 34/34 suites (6.062 s), exit 0; typecheck clean; lint clean; local bundle 3,060,103 B within 3,355,443 B CI ceiling; workflow YAML parses |
| 4 | RD-020..RD-028 (this packet): audit-context dossier, backup policy, observability questions, drill checklists, proposal addendum, constraint map, process/delta records. Docs/process only, no behaviour change expected; owner drills/PDF/instructor remain blocked, not claimed | RD-020..RD-028 DONE (see tracking rows); no code behaviour changed | Full `npm test` 348/348, 34/34 suites (5.401 s), exit 0; typecheck clean; lint clean `--max-warnings 0` (tracking packet log) |
| 5 / final | RD-001 proof + RD-029 doc freeze + RD-030 zip: 5 consecutive full runs incl. cold-cache, current-state docs frozen to final counts, zip rebuilt + verified. No push/score | RD-001/RD-029/RD-030 DONE; round 4 closes 30 DONE / 3 BLOCKED (RD-031/032/033), 0 TODO/IN PROGRESS/REJECTED | 5 runs all 348/348, 34/34 suites, exit 0 (cold 18.567 s; warm 5.812/5.656/5.468/5.732 s); typecheck clean; lint clean `--max-warnings 0`; bundle 3,060,103 B; zip file count/size/SHA-256 in tracking zip-verification line (post-dates zip copy) |

### Sequential model and review gate (honest)
Packets ran strictly sequentially, one implementer with exclusive
tree access, each packet re-verifying its baseline against the
previous packet's recorded counts — dependent by construction
(shared files/state/ledger), so parallel dispatch would repeat the
round-2 failure mode. The review gate that actually exists is
coordinator review between packets (previous packet's rows + log
read before the next brief is issued). There is no per-task
implementer+reviewer pair, no BASE/HEAD review package and no PR
(push is RD-031 BLOCKED); claiming the fuller
requesting-code-review/SDD form would be an overclaim, so it is not
claimed. Invocation timestamps/session IDs/skill read receipts were
not recorded for packets 1–3 and are not reconstructed
(`docs/ROUND-4-PROCESS-RECORD-2027-01-01.md`, RD-026).

### Rulings carried through round 4
- **Blocked means blocked:** RD-031/032/033 not circumvented;
  `npm audit` 403 recorded, not bypassed; drills prepared (RD-023)
  but not claimed run; proposal addendum repo-side only (RD-024),
  PDF not claimed updated.
- **No fake security:** unencrypted export/storage stay honestly
  labelled; production encryption is a stated gate (RD-021), never
  simulated.
- **Delta wording:** addressed / narrowed / blocked distinguished
  (RD-026/RD-027); historical delta notes labelled, not rewritten.
- **No new overall score** without a fresh re-audit; doc numbers
  refresh only at RD-029 freeze so docs cannot drift mid-round.
