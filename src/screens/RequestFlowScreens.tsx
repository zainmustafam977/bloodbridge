import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { spacing, type, type Palette } from '../theme';
import { useThemedStyles } from '../useThemeColors';
import { useLayout } from '../components/layout';
import {
  ChipRow,
  EmptyState,
  Field,
  FormScroller,
  InfoBanner,
  PrimaryButton,
  SecondaryButton,
  SectionTitle,
} from '../components/ui';
import {
  DonorRow,
  PrivacyNote,
  formatNeededBy,
  ScoreBreakdown,
  ScreenHeader,
} from '../components/cards';
import {
  selectRankedMatches,
  useAppActions,
  useAppSelector,
} from '../state/AppContext';
import { validateRequestInput, type RequestInput } from '../domain/lifecycle';
import {
  BLOOD_GROUPS,
  nextRadiusLevel,
  RADIUS_LEVELS,
  type ScoredDonor,
} from '../domain/matching';
import type { BloodGroup, Urgency } from '../domain/types';

import type { RootScreenProps } from '../navigation/types';

const WHEN_OPTIONS = [
  { value: '2', label: 'Within 2 hours' },
  { value: '6', label: 'Within 6 hours' },
  { value: '24', label: 'Within 24 hours' },
  { value: '72', label: 'Within 3 days' },
];

/** Local date/time field helpers for the exact needed-by (BB-038). */
function toDateField(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function toTimeField(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function parseNeededBy(date: string, time: string): Date | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const tm = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!dm || !tm) {
    return null;
  }
  const parsed = new Date(
    Number(dm[1]),
    Number(dm[2]) - 1,
    Number(dm[3]),
    Number(tm[1]),
    Number(tm[2]),
  );
  // Reject overflow dates like 2027-02-31 rolling into March.
  if (
    parsed.getFullYear() !== Number(dm[1]) ||
    parsed.getMonth() !== Number(dm[2]) - 1 ||
    parsed.getDate() !== Number(dm[3]) ||
    Number(tm[1]) > 23 ||
    Number(tm[2]) > 59
  ) {
    return null;
  }
  return parsed;
}

export function CreateRequestScreen({
  navigation,
}: RootScreenProps<'CreateRequest'>) {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  // RC-011: narrow slice subscriptions (rerender only on slice change).
  const userSlice = useAppSelector(s => s.state.user);
  const state = { user: userSlice };
  const { createRequest } = useAppActions();
  // RD-014: no consequential pre-filled defaults. Blood group
  // (BB-039), urgency, units, patient, hospital and needed-by all
  // start empty/unchosen and must be entered explicitly — a
  // defaulted critical/2-units/patient/hospital is exactly what a
  // stressed requester would submit without noticing. Placeholders
  // show labelled examples only. The sole pre-fill is city/area/
  // contact from the signed-in user's own profile (their data, not
  // invented request facts), hinted as such below.
  const [patientCode, setPatientCode] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | null>(null);
  const [units, setUnits] = useState('');
  const [hospital, setHospital] = useState('');
  const [city, setCity] = useState(state.user?.city ?? '');
  const [area, setArea] = useState(state.user?.area ?? '');
  const [urgency, setUrgency] = useState<Urgency | null>(null);
  const [whenHours, setWhenHours] = useState<string | null>(null);
  const [neededDate, setNeededDate] = useState('');
  const [neededTime, setNeededTime] = useState('');
  const pickWhen = (hours: string) => {
    setWhenHours(hours);
    const target = new Date(Date.now() + Number(hours) * 3600000);
    setNeededDate(toDateField(target));
    setNeededTime(toTimeField(target));
  };
  const neededByDate = parseNeededBy(neededDate, neededTime);
  const [contactPerson, setContactPerson] = useState(state.user?.name ?? '');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const submit = () => {
    if (submitting) {
      return;
    }
    // Validate everything in one pass so the requester sees every
    // missing explicit choice at once, not one error per submit.
    const input: RequestInput = {
      patientCode,
      // Placeholder only for validation of the other fields; the
      // explicit-choice errors below block submission regardless.
      bloodGroup: bloodGroup ?? 'O-',
      unitsNeeded: Number.parseInt(units, 10),
      hospital,
      city,
      area,
      urgency: urgency ?? 'planned',
      requiredBy: neededByDate
        ? neededByDate.toISOString()
        : 'invalid-needed-by',
      contactPerson,
      notes,
    };
    const found = validateRequestInput(input, new Date()) as Record<
      string,
      string
    >;
    if (!bloodGroup) {
      found.bloodGroup = 'Choose the blood group needed explicitly.';
    }
    if (!urgency) {
      found.urgency = 'Choose the urgency explicitly.';
    }
    if (!neededByDate) {
      found.requiredBy =
        'Enter the exact needed-by date (YYYY-MM-DD) and time (HH:MM, 24-hour).';
    }
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }
    setSubmitting(true);
    const result = createRequest(input);
    if (!result.ok) {
      // Refused (RC-002): stay on the form and say why, honestly.
      setSubmitting(false);
      Alert.alert(
        'Request not created',
        result.reason === 'signed_out'
          ? 'Sign in before creating a request.'
          : 'Some details did not pass validation. Please check the form and try again.',
      );
      return;
    }
    navigation.replace('SmartMatches', { requestId: result.value });
  };

  return (
    <FormScroller
      style={layout.paper}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      <ScreenHeader
        eyebrow="Emergency request"
        title="I need blood"
        subtitle="Nothing consequential is pre-filled: blood group, urgency, units, patient, hospital and needed-by are yours to enter explicitly. City, area and contact come from your profile — change them if the hospital is elsewhere."
      />
      <ChipRow
        label="Blood group needed"
        value={bloodGroup}
        onChange={v => {
          setBloodGroup(v);
          setErrors(prev => {
            const next = { ...prev };
            delete next.bloodGroup;
            return next;
          });
        }}
        error={errors.bloodGroup}
        hint="Explicit choice — check it against the hospital request."
        options={BLOOD_GROUPS.map(g => ({ value: g, label: g }))}
      />
      <Field
        label="Units needed"
        value={units}
        maxLength={2}
        onChangeText={setUnits}
        error={errors.unitsNeeded}
        keyboardType="number-pad"
        placeholder="1–10"
      />
      <ChipRow
        label="Urgency"
        value={urgency}
        onChange={v => {
          setUrgency(v);
          setErrors(prev => {
            const next = { ...prev };
            delete next.urgency;
            return next;
          });
        }}
        error={errors.urgency}
        hint="Explicit choice — never defaulted to critical."
        options={[
          { value: 'critical', label: 'Critical' },
          { value: 'urgent', label: 'Urgent' },
          { value: 'planned', label: 'Planned' },
        ]}
      />
      <ChipRow
        label="Needed"
        value={whenHours}
        onChange={pickWhen}
        options={WHEN_OPTIONS}
      />
      <Field
        label="Needed by date (YYYY-MM-DD)"
        value={neededDate}
        maxLength={10}
        onChangeText={v => {
          setNeededDate(v);
          setWhenHours('custom');
        }}
        error={errors.requiredBy}
        placeholder="2027-01-02"
        keyboardType="numbers-and-punctuation"
      />
      <Field
        label="Needed by time (HH:MM, 24-hour, your timezone)"
        value={neededTime}
        maxLength={5}
        onChangeText={v => {
          setNeededTime(v);
          setWhenHours('custom');
        }}
        placeholder="14:30"
        keyboardType="numbers-and-punctuation"
      />
      {neededByDate ? (
        <Text accessibilityLiveRegion="polite" style={styles.confirmLine}>
          Confirm: {units || '?'} unit(s) of {bloodGroup ?? '(choose group)'}{' '}
          needed by {formatNeededBy(neededByDate.toISOString())} at{' '}
          {hospital || 'the hospital'}.
          {urgency === 'critical' &&
          neededByDate.getTime() - Date.now() > 24 * 3600000
            ? ' Note: critical urgency with a deadline over a day away — check both.'
            : urgency === 'planned' &&
              neededByDate.getTime() - Date.now() < 2 * 3600000
            ? ' Note: planned urgency with a deadline under 2 hours — check both.'
            : ''}
        </Text>
      ) : null}
      <Field
        label="Patient code (not full name)"
        value={patientCode}
        maxLength={80}
        onChangeText={setPatientCode}
        error={errors.patientCode}
        hint="A code is enough — matching does not need the patient's name."
        placeholder="e.g. Patient A"
      />
      <Field
        label="Hospital"
        value={hospital}
        maxLength={120}
        onChangeText={setHospital}
        error={errors.hospital}
        placeholder="Hospital name"
      />
      <Field
        label="City"
        value={city}
        maxLength={60}
        onChangeText={setCity}
        error={errors.city}
        hint="From your profile — change if the hospital is in another city."
      />
      <Field
        label="Area"
        value={area}
        maxLength={60}
        onChangeText={setArea}
        error={errors.area}
      />
      <Field
        label="Contact person"
        value={contactPerson}
        maxLength={80}
        onChangeText={setContactPerson}
        error={errors.contactPerson}
        hint="From your profile — the person donors coordinate with."
      />
      <Field
        label={`Notes (optional, ${notes.length}/300)`}
        value={notes}
        maxLength={300}
        onChangeText={setNotes}
        error={errors.notes}
        hint="Do not include phone numbers or medical history."
        multiline
        placeholder="Anything donors should know before accepting"
      />
      <InfoBanner
        title="How matching works"
        body="Incompatible, unavailable and in-cooldown donors are filtered out first. The rest are ranked out of 100: compatibility 35, distance 30, availability 15, response record 12, eligibility margin 8."
      />
      <PrimaryButton
        label="Find smart matches"
        onPress={submit}
        disabled={submitting}
        loading={submitting}
      />
    </FormScroller>
  );
}

/**
 * One smart-match row (BB-035): memoised, footer built inside the row so
 * a parent re-render does not recreate footer JSX for every donor.
 */
function MatchRowBase({
  scored,
  responseStatus,
  isTop,
  open,
  anyProcessing,
  isProcessingThis,
  cooldownDays,
  onOpenDonor,
  onSimulate,
}: {
  scored: ScoredDonor;
  responseStatus: string | null;
  isTop: boolean;
  open: boolean;
  anyProcessing: boolean;
  isProcessingThis: boolean;
  cooldownDays: number;
  onOpenDonor: (donorId: string) => void;
  onSimulate: (donorId: string, donorName: string, accept: boolean) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  return (
    <DonorRow
      donor={scored.donor}
      scored={scored}
      cooldownDays={cooldownDays}
      onPressDonor={onOpenDonor}
      footer={
        <View style={layout.marginTopMd}>
          {isTop ? <ScoreBreakdown scored={scored} /> : null}
          <Text style={styles.responseState}>
            {responseStatus
              ? responseStatus === 'pending'
                ? 'Notified (simulated) · waiting for response'
                : `Status: ${responseStatus}`
              : 'Not notified yet — widen the search or open donor details'}
          </Text>
          {open && responseStatus === 'pending' ? (
            <View style={styles.simulateRow}>
              <View style={layout.flex1}>
                <PrimaryButton
                  label="Simulate accept"
                  tone="success"
                  disabled={anyProcessing}
                  loading={isProcessingThis}
                  onPress={() =>
                    onSimulate(scored.donor.id, scored.donor.name, true)
                  }
                />
              </View>
              <View style={layout.flex1}>
                <SecondaryButton
                  label="Simulate decline"
                  danger
                  disabled={anyProcessing}
                  onPress={() =>
                    onSimulate(scored.donor.id, scored.donor.name, false)
                  }
                />
              </View>
            </View>
          ) : null}
        </View>
      }
    />
  );
}

const MatchRow = React.memo(MatchRowBase);

export function SmartMatchesScreen({
  navigation,
  route,
}: RootScreenProps<'SmartMatches'>) {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  // RC-011: narrow slice subscriptions (rerender only on slice change).
  const userSlice = useAppSelector(s => s.state.user);
  const donorsSlice = useAppSelector(s => s.state.donors);
  const requestsSlice = useAppSelector(s => s.state.requests);
  const responsesSlice = useAppSelector(s => s.state.responses);
  const settingsSlice = useAppSelector(s => s.state.settings);
  const state = useMemo(
    () => ({
      user: userSlice,
      donors: donorsSlice,
      requests: requestsSlice,
      responses: responsesSlice,
      settings: settingsSlice,
    }),
    [userSlice, donorsSlice, requestsSlice, responsesSlice, settingsSlice],
  );
  const { notifyMoreDonors, respond } = useAppActions();
  const { requestId } = route.params;
  const request = state.requests.find(r => r.id === requestId);
  const [radiusIndex, setRadiusIndex] = useState(
    request?.urgency === 'planned' ? 0 : 1,
  );
  const [processing, setProcessing] = useState<string | null>(null);

  const responses = useMemo(
    () => state.responses.filter(r => r.requestId === requestId),
    [state.responses, requestId],
  );
  const responseByDonor = useMemo(
    () => new Map(responses.map(r => [r.donorId, r])),
    [responses],
  );

  // Ranking via the state selector (RB-015): cooldown/committed/
  // declined rules live there, not in this screen.
  const { matches, excluded } = useMemo(
    () =>
      selectRankedMatches(
        state,
        requestId,
        RADIUS_LEVELS[radiusIndex].radiusKm,
      ),
    [state, requestId, radiusIndex],
  );

  const excludedCounts = excluded.reduce<Record<string, number>>((acc, e) => {
    acc[e.reason] = (acc[e.reason] ?? 0) + 1;
    return acc;
  }, {});
  const nextLevel = nextRadiusLevel(radiusIndex);

  const open =
    request?.status === 'searching' || request?.status === 'accepted';
  const widen = () => {
    if (!nextLevel || !open || processing) {
      return;
    }
    setProcessing('widen');
    const result = notifyMoreDonors(requestId, nextLevel.radiusKm);
    setProcessing(null);
    if (!result.ok) {
      // RC-002: a refusal is not "no additional donors" — the radius
      // does not advance and the copy says the search was not widened.
      Alert.alert(
        'Search not widened',
        result.reason === 'signed_out'
          ? 'Sign in before widening the search. No donors were notified.'
          : 'This request is no longer open, so no donors were notified.',
      );
      return;
    }
    setRadiusIndex(radiusIndex + 1);
    Alert.alert(
      'Search widened',
      result.value > 0
        ? `${
            result.value
          } more donor(s) notified at ${nextLevel.label.toLowerCase()} level (simulated).`
        : 'No additional donors at this level, but the wider radius is now shown.',
    );
  };

  const simulate = useCallback(
    (donorId: string, donorName: string, accept: boolean) => {
      if (!open || processing) {
        return;
      }
      setProcessing(donorId);
      const result = respond(requestId, donorId, accept);
      setProcessing(null);
      if (!result.ok) {
        Alert.alert(
          'Donor cannot accept',
          result.reason === 'units_fulfilled'
            ? 'Enough donors have already accepted for the units needed.'
            : result.reason === 'already_committed'
            ? 'This donor is already committed to another open request.'
            : 'This response can no longer be changed.',
        );
        return;
      }
      Alert.alert(
        accept ? 'Donor accepted (simulated)' : 'Donor declined (simulated)',
        accept
          ? `${donorName}'s phone number is now revealed on the request details.`
          : `${donorName} declined and was removed from this request's matches.`,
      );
    },
    [open, processing, respond, requestId],
  );

  const openDonor = useCallback(
    (donorId: string) =>
      navigation.navigate('DonorDetails', { donorId, requestId }),
    [navigation, requestId],
  );
  const cooldownDays = state.settings.cooldownDays;
  const renderMatch = useCallback(
    ({ item, index }: { item: ScoredDonor; index: number }) => (
      <MatchRow
        scored={item}
        responseStatus={responseByDonor.get(item.donor.id)?.status ?? null}
        isTop={index === 0}
        open={open}
        anyProcessing={processing !== null}
        isProcessingThis={processing === item.donor.id}
        cooldownDays={cooldownDays}
        onOpenDonor={openDonor}
        onSimulate={simulate}
      />
    ),
    [responseByDonor, open, processing, cooldownDays, openDonor, simulate],
  );

  if (!request) {
    return (
      <View style={styles.page}>
        <EmptyState
          title="Request not found"
          body="This request may have been reset with the demo data."
        />
      </View>
    );
  }

  return (
    <FlatList
      style={layout.paper}
      contentContainerStyle={styles.page}
      data={matches}
      keyExtractor={scored => scored.donor.id}
      renderItem={renderMatch}
      ListHeaderComponent={
        <>
          <ScreenHeader
            eyebrow="Smart matches"
            title={`${request.unitsNeeded} unit${
              request.unitsNeeded > 1 ? 's' : ''
            } of ${request.bloodGroup}`}
            subtitle={`${request.hospital} · ${request.area}, ${
              request.city
            } · searching ${RADIUS_LEVELS[
              radiusIndex
            ].label.toLowerCase()} (up to ${
              RADIUS_LEVELS[radiusIndex].radiusKm
            } km)`}
          />
          <PrivacyNote />
        </>
      }
      ListEmptyComponent={
        <EmptyState
          title="No eligible donor in this radius"
          body="Compatible donors may be unavailable, in cooldown, or further away. Widen the search to the next level."
          actionLabel={
            open && nextLevel ? `Widen search: ${nextLevel.label}` : undefined
          }
          onAction={open && nextLevel ? widen : undefined}
          actionDisabled={processing !== null}
        />
      }
      ListFooterComponent={
        <>
          <SectionTitle>Why other donors are hidden</SectionTitle>
          <Text style={styles.excludedText}>
            {excluded.length === 0
              ? 'No seeded donor was filtered out.'
              : [
                  excludedCounts.incompatible
                    ? `${excludedCounts.incompatible} incompatible blood group`
                    : null,
                  excludedCounts.cooldown
                    ? `${excludedCounts.cooldown} in donation cooldown`
                    : null,
                  excludedCounts.unavailable
                    ? `${excludedCounts.unavailable} unavailable`
                    : null,
                  excludedCounts.declined
                    ? `${excludedCounts.declined} declined`
                    : null,
                  excludedCounts.committed
                    ? `${excludedCounts.committed} already committed`
                    : null,
                  excludedCounts['outside-radius']
                    ? `${excludedCounts['outside-radius']} outside current radius`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
          </Text>

          <View style={layout.actionStack}>
            {open && nextLevel ? (
              <SecondaryButton
                label={`Widen search: ${nextLevel.label}`}
                disabled={processing !== null}
                onPress={widen}
              />
            ) : null}
            <PrimaryButton
              label="View request tracking"
              onPress={() =>
                navigation.navigate('RequestDetails', { requestId })
              }
            />
          </View>
          <Text style={styles.footnote}>
            Demo simulation: in production, donors respond on their own phones
            via push notifications. Here you simulate their answer for the viva.
          </Text>
        </>
      }
    />
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
  page: { padding: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  confirmLine: {
    ...type.body,
    color: colors.ink,
    fontWeight: '700',
    marginBottom: spacing.md,
  },
  responseState: {
    ...type.small,
    color: colors.muted,
    fontWeight: '700',
    marginTop: spacing.xs,
  },
  simulateRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  excludedText: { ...type.body, color: colors.muted },
  footnote: {
    ...type.small,
    color: colors.muted,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  });
}
