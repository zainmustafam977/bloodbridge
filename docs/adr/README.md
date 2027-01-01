# Architecture Decision Records

Date of record for all ADRs below: 2027-01-01 (retrospective record of
decisions made during the semester build; not backdated). Status is
**Accepted** unless stated. Superseding a decision requires a new ADR
that references the old one — do not edit an accepted ADR's decision.

| ADR | Decision |
|---|---|
| [ADR-0000](ADR-0000-canonical-proposal-source.md) | Polished proposal PDF is the canonical source |
| [ADR-0001](ADR-0001-react-native-cli-typescript.md) | React Native CLI + TypeScript, Android-first |
| [ADR-0002](ADR-0002-context-reducer-store.md) | Context + reducer store (no Redux/Zustand) |
| [ADR-0003](ADR-0003-local-first-asyncstorage.md) | Local-first AsyncStorage, no backend in MVP |
| [ADR-0004](ADR-0004-seeded-distance-simulated-responses.md) | Seeded distances + simulated donor responses |
| [ADR-0005](ADR-0005-contact-reveal-app-logic-gate.md) | Contact reveal gated in app logic (demo only) |
| [ADR-0006](ADR-0006-configurable-cooldown.md) | Configurable 90-day default donation cooldown |
| [ADR-0007](ADR-0007-demo-mode-fail-closed.md) | Explicit DEMO_MODE gate, fail-closed simulated auth |

Each ADR now also carries its own **Decision drivers** and **Open
questions** sections (RC-018, recorded 2027-01-01), split
**Positive / Negative** consequences, and labelled **Follow-up
actions** (RD-009, 2027-01-01 — labels on existing open items,
decisions unchanged and not backdated); ADR-0002 has a
dated refresh correcting its stale consequences (module extraction
RC-007, slice selectors RC-011) without changing its decision.

Cross-cutting open questions (undecided, production scope): backend choice
(Node.js + PostgreSQL vs Firebase, both named in README future scope),
GPS/location source, real auth mechanism (OTP vs OAuth), push/SMS
provider. None is decided by these ADRs.
