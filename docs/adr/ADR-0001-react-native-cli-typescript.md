# ADR-0001 — React Native CLI + TypeScript, Android-first

Status: Accepted · Recorded: 2027-01-01

## Context
Mobile Application Development semester project (UMT); proposal
specifies React Native CLI with TypeScript, Android-first. The student
develops/verifies on Windows 11 with an Android emulator.

## Decision
React Native CLI (0.89.1) + TypeScript; native `android/` project is
part of the deliverable. `ios/` is kept from the CLI template and is
not a deliverable (not built/verified).

## Alternatives considered
- Expo — rejected: proposal mandates CLI; native project needed for
  the course deliverable and Gradle build proof.
- Native Kotlin — rejected: contradicts the proposal platform.
- Flutter — rejected: same reason.

## Consequences
### Positive
- Native `android/` project satisfies the proposal deliverable and
  gives a real Gradle build proof on the student's machine.
### Negative / accepted costs
- Full native build chain (JDK 17, Android SDK, Gradle) is required on
  Windows; the build VM (no Java/Android SDK) can verify JS/TS/tests/
  bundle only, so emulator acceptance is owner-side (RD-033).
- `ios/` is template residue: unbuilt, unverified, not a deliverable.

## Decision drivers (RC-018, recorded 2027-01-01)
- Proposal mandates React Native CLI + TypeScript, Android-first.
- Native `android/` project is itself a course deliverable and the
  Gradle build is part of the proof.
- Student verification environment is Windows 11 + Android emulator;
  no iOS build/verification capacity exists in this programme.

## Open questions
- iOS: kept from template, never built/verified. Any iOS claim needs a
  Mac build + device proof first (new ADR if scope changes).
- React Native 0.89.1 pins compileSdk/targetSdk 37; whether the
  instructor's machine has SDK 37 installed is an owner-acceptance
  question, not settled here.

## Follow-up actions (RD-009, labelled 2027-01-01)

Added in round 4 as labels on the already-recorded open questions/
consequences above — no decision is changed or backdated.

- [Owner: Baba] Emulator/device acceptance on Windows (RD-033).
- [Trigger: iOS scope ever claimed] Mac build + device proof first,
  recorded in a new ADR.
