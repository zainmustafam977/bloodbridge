import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, type } from '../theme';
import {
  ChipRow,
  EmptyState,
  Field,
  InfoBanner,
  PrimaryButton,
  SecondaryButton,
  SectionTitle,
} from '../components/ui';
import {
  DonorRow,
  PrivacyNote,
  ScoreBreakdown,
  ScreenHeader,
} from '../components/cards';
import { useApp } from '../state/AppContext';
import { validateRequestInput, type RequestInput } from '../domain/lifecycle';
import {
  BLOOD_GROUPS,
  nextRadiusLevel,
  RADIUS_LEVELS,
  rankDonors,
} from '../domain/matching';
import type { BloodGroup, Urgency } from '../domain/types';

type Props = { navigation: any; route: any };

const WHEN_OPTIONS = [
  { value: '2', label: 'Within 2 hours' },
  { value: '6', label: 'Within 6 hours' },
  { value: '24', label: 'Within 24 hours' },
  { value: '72', label: 'Within 3 days' },
];

export function CreateRequestScreen({ navigation }: Props) {
  const { state, createRequest } = useApp();
  const [patientCode, setPatientCode] = useState('Patient A');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('B+');
  const [units, setUnits] = useState('2');
  const [hospital, setHospital] = useState('Demo Medical Complex');
  const [city, setCity] = useState(state.user?.city ?? 'Lahore');
  const [area, setArea] = useState(state.user?.area ?? 'Johar Town');
  const [urgency, setUrgency] = useState<Urgency>('critical');
  const [whenHours, setWhenHours] = useState('6');
  const [contactPerson, setContactPerson] = useState(
    state.user?.name ?? 'Family attendant',
  );
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = () => {
    const input: RequestInput = {
      patientCode,
      bloodGroup,
      unitsNeeded: Number.parseInt(units, 10),
      hospital,
      city,
      area,
      urgency,
      requiredBy: new Date(
        Date.now() + Number(whenHours) * 3600000,
      ).toISOString(),
      contactPerson,
      notes,
    };
    const found = validateRequestInput(input, new Date());
    setErrors(found as Record<string, string>);
    if (Object.keys(found).length > 0) {
      return;
    }
    const requestId = createRequest(input);
    navigation.replace('SmartMatches', { requestId });
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      <ScreenHeader
        eyebrow="Emergency request"
        title="I need blood"
        subtitle="Pre-filled with the proposal demo: 2 units of B+, critical. Change anything you need."
      />
      <ChipRow
        label="Blood group needed"
        value={bloodGroup}
        onChange={setBloodGroup}
        options={BLOOD_GROUPS.map(g => ({ value: g, label: g }))}
      />
      <Field
        label="Units needed"
        value={units}
        onChangeText={setUnits}
        error={errors.unitsNeeded}
        keyboardType="number-pad"
        placeholder="1–10"
      />
      <ChipRow
        label="Urgency"
        value={urgency}
        onChange={setUrgency}
        options={[
          { value: 'critical', label: 'Critical' },
          { value: 'urgent', label: 'Urgent' },
          { value: 'planned', label: 'Planned' },
        ]}
      />
      <ChipRow
        label="Needed"
        value={whenHours}
        onChange={setWhenHours}
        options={WHEN_OPTIONS}
      />
      <Field
        label="Patient name or code"
        value={patientCode}
        onChangeText={setPatientCode}
        error={errors.patientCode}
      />
      <Field
        label="Hospital"
        value={hospital}
        onChangeText={setHospital}
        error={errors.hospital}
      />
      <Field
        label="City"
        value={city}
        onChangeText={setCity}
        error={errors.city}
      />
      <Field
        label="Area"
        value={area}
        onChangeText={setArea}
        error={errors.area}
      />
      <Field
        label="Contact person"
        value={contactPerson}
        onChangeText={setContactPerson}
        error={errors.contactPerson}
      />
      <Field
        label="Notes (optional)"
        value={notes}
        onChangeText={setNotes}
        error={errors.notes}
        multiline
        placeholder="Anything donors should know before accepting"
      />
      <InfoBanner
        title="How matching works"
        body="Incompatible, unavailable and in-cooldown donors are filtered out first. The rest are ranked out of 100: compatibility 35, distance 30, availability 15, response record 12, eligibility margin 8."
      />
      <PrimaryButton label="Find smart matches" onPress={submit} />
    </ScrollView>
  );
}

export function SmartMatchesScreen({ navigation, route }: Props) {
  const { state, notifyMoreDonors, respond } = useApp();
  const requestId: string = route.params.requestId;
  const request = state.requests.find(r => r.id === requestId);
  const [radiusIndex, setRadiusIndex] = useState(
    request?.urgency === 'planned' ? 0 : 1,
  );

  const responses = state.responses.filter(r => r.requestId === requestId);
  const responseByDonor = useMemo(
    () => new Map(responses.map(r => [r.donorId, r])),
    [responses],
  );

  const { matches, excluded } = useMemo(() => {
    if (!request) {
      return { matches: [], excluded: [] };
    }
    return rankDonors(state.donors, request.bloodGroup, {
      now: new Date(),
      cooldownDays: state.settings.cooldownDays,
      radiusKm: RADIUS_LEVELS[radiusIndex].radiusKm,
      declinedDonorIds: responses
        .filter(r => r.status === 'declined')
        .map(r => r.donorId),
      committedDonorIds: responses
        .filter(r => r.status !== 'pending' && r.status !== 'declined')
        .map(r => r.donorId),
    });
    // responses identity changes each render; donor/request/settings drive ranking
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    state.donors,
    state.settings.cooldownDays,
    request?.bloodGroup,
    radiusIndex,
    state.responses,
  ]);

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

  const excludedCounts = excluded.reduce<Record<string, number>>((acc, e) => {
    acc[e.reason] = (acc[e.reason] ?? 0) + 1;
    return acc;
  }, {});
  const nextLevel = nextRadiusLevel(radiusIndex);

  const widen = () => {
    if (!nextLevel) {
      return;
    }
    const added = notifyMoreDonors(requestId, nextLevel.radiusKm);
    setRadiusIndex(radiusIndex + 1);
    Alert.alert(
      'Search widened',
      added > 0
        ? `${added} more donor(s) notified at ${nextLevel.label.toLowerCase()} level (simulated).`
        : 'No additional donors at this level, but the wider radius is now shown.',
    );
  };

  const simulate = (donorId: string, donorName: string, accept: boolean) => {
    const ok = respond(requestId, donorId, accept);
    if (!ok) {
      Alert.alert(
        'Units already covered',
        'Enough donors have accepted for the units needed.',
      );
      return;
    }
    Alert.alert(
      accept ? 'Donor accepted (simulated)' : 'Donor declined (simulated)',
      accept
        ? `${donorName}'s phone number is now revealed on the request details.`
        : `${donorName} declined and was removed from this request's matches.`,
    );
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={styles.page}
    >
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
      {matches.length === 0 ? (
        <EmptyState
          title="No eligible donor in this radius"
          body="Compatible donors may be unavailable, in cooldown, or further away. Widen the search to the next level."
          actionLabel={
            nextLevel ? `Widen search: ${nextLevel.label}` : undefined
          }
          onAction={nextLevel ? widen : undefined}
        />
      ) : (
        matches.map((scored, index) => {
          const response = responseByDonor.get(scored.donor.id);
          return (
            <DonorRow
              key={scored.donor.id}
              donor={scored.donor}
              scored={scored}
              cooldownDays={state.settings.cooldownDays}
              onPress={() =>
                navigation.navigate('DonorDetails', {
                  donorId: scored.donor.id,
                  requestId,
                })
              }
              footer={
                <View style={{ marginTop: spacing.md }}>
                  {index === 0 ? <ScoreBreakdown scored={scored} /> : null}
                  <Text style={styles.responseState}>
                    {response
                      ? response.status === 'pending'
                        ? 'Notified (simulated) · waiting for response'
                        : `Status: ${response.status}`
                      : 'Not notified yet — widen the search or open donor details'}
                  </Text>
                  {response?.status === 'pending' ? (
                    <View style={styles.simulateRow}>
                      <View style={{ flex: 1 }}>
                        <PrimaryButton
                          label="Simulate accept"
                          tone="success"
                          onPress={() =>
                            simulate(scored.donor.id, scored.donor.name, true)
                          }
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <SecondaryButton
                          label="Simulate decline"
                          danger
                          onPress={() =>
                            simulate(scored.donor.id, scored.donor.name, false)
                          }
                        />
                      </View>
                    </View>
                  ) : null}
                </View>
              }
            />
          );
        })
      )}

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

      <View style={{ gap: 12, marginTop: spacing.lg }}>
        {nextLevel ? (
          <SecondaryButton
            label={`Widen search: ${nextLevel.label}`}
            onPress={widen}
          />
        ) : null}
        <PrimaryButton
          label="View request tracking"
          onPress={() => navigation.navigate('RequestDetails', { requestId })}
        />
      </View>
      <Text style={styles.footnote}>
        Demo simulation: in production, donors respond on their own phones via
        push notifications. Here you simulate their answer for the viva.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: spacing.lg, paddingBottom: 44, flexGrow: 1 },
  responseState: {
    ...type.small,
    color: colors.muted,
    fontWeight: '700',
    marginTop: 8,
  },
  simulateRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  excludedText: { ...type.body, color: colors.muted },
  footnote: {
    ...type.small,
    color: colors.muted,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
});
