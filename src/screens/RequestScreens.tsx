import React, { useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radius, spacing, type } from '../theme';
import {
  ChipRow,
  EmptyState,
  Icon,
  PrimaryButton,
  SecondaryButton,
  SectionTitle,
  StatusBadge,
  UrgencyBadge,
} from '../components/ui';
import {
  DonorRow,
  PrivacyNote,
  RequestCard,
  ScreenHeader,
  formatDateTime,
} from '../components/cards';
import { useApp } from '../state/AppContext';
import { canRevealContact, countUnits } from '../domain/lifecycle';
import type { RequestStatus } from '../domain/types';

type Props = { navigation: any; route: any };

type Filter = 'all' | 'active' | 'fulfilled' | 'closed';

export function RequestsScreen({ navigation }: Props) {
  const { state } = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const parent = navigation.getParent();

  const mine = state.requests.filter(r => r.requesterId === state.user?.id);
  const others = state.requests.filter(r => r.requesterId !== state.user?.id);
  const apply = (list: typeof mine) =>
    list.filter(r => {
      if (filter === 'all') return true;
      if (filter === 'active')
        return r.status === 'searching' || r.status === 'accepted';
      if (filter === 'fulfilled') return r.status === 'fulfilled';
      return r.status === 'cancelled' || r.status === 'expired';
    });

  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={styles.page}
    >
      <ScreenHeader
        eyebrow="Request tracking"
        title="Requests"
        subtitle="Units needed, accepted and donated — tracked until the request is fulfilled or closed."
      />
      <ChipRow
        label="Show"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'All' },
          { value: 'active', label: 'Active' },
          { value: 'fulfilled', label: 'Fulfilled' },
          { value: 'closed', label: 'Cancelled / expired' },
        ]}
      />
      <PrimaryButton
        label="Create emergency request"
        onPress={() => parent?.navigate('CreateRequest')}
      />
      <SectionTitle>My requests</SectionTitle>
      {apply(mine).length === 0 ? (
        <EmptyState
          title="No requests here yet"
          body="Create an emergency request and BloodBridge will rank the best donors first."
          actionLabel="Create request"
          onAction={() => parent?.navigate('CreateRequest')}
        />
      ) : (
        apply(mine).map(req => (
          <RequestCard
            key={req.id}
            request={req}
            responses={state.responses.filter(r => r.requestId === req.id)}
            onPress={() =>
              parent?.navigate('RequestDetails', { requestId: req.id })
            }
          />
        ))
      )}
      <SectionTitle>Nearby needs from others (demo)</SectionTitle>
      {apply(others).length === 0 ? (
        <Text style={styles.muted}>Nothing in this filter right now.</Text>
      ) : (
        apply(others).map(req => (
          <RequestCard
            key={req.id}
            request={req}
            responses={state.responses.filter(r => r.requestId === req.id)}
            onPress={() =>
              parent?.navigate('RequestDetails', { requestId: req.id })
            }
          />
        ))
      )}
    </ScrollView>
  );
}

export function RequestDetailsScreen({ navigation, route }: Props) {
  const { state, respond, markArrived, markDonated, cancelRequest } = useApp();
  const requestId: string = route.params.requestId;
  const request = state.requests.find(r => r.id === requestId);
  const responses = state.responses.filter(r => r.requestId === requestId);

  const donorById = useMemo(
    () => new Map(state.donors.map(d => [d.id, d])),
    [state.donors],
  );

  if (!request) {
    return (
      <View style={styles.page}>
        <EmptyState
          title="Request not found"
          body="It may have been cleared by a demo reset."
        />
      </View>
    );
  }

  const units = countUnits(responses);
  const isMine = request.requesterId === state.user?.id;
  const open = request.status === 'searching' || request.status === 'accepted';

  const confirmCancel = () =>
    Alert.alert(
      'Cancel this request?',
      'Donors will no longer be matched to it.',
      [
        { text: 'Keep request', style: 'cancel' },
        {
          text: 'Cancel request',
          style: 'destructive',
          onPress: () => cancelRequest(requestId),
        },
      ],
    );

  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={styles.page}
    >
      <ScreenHeader
        eyebrow={`${request.urgency} · ${request.patientCode}`}
        title={`${request.unitsNeeded} unit${
          request.unitsNeeded > 1 ? 's' : ''
        } of ${request.bloodGroup}`}
        subtitle={`${request.hospital} · ${request.area}, ${request.city}`}
      />
      <View style={styles.badgeRow}>
        <UrgencyBadge urgency={request.urgency} />
        <StatusBadge status={request.status} />
      </View>

      <View style={styles.unitPanel}>
        <View style={styles.unitStat}>
          <Text style={styles.unitValue}>{request.unitsNeeded}</Text>
          <Text style={styles.unitLabel}>Needed</Text>
        </View>
        <View style={styles.unitStat}>
          <Text style={styles.unitValue}>{units.accepted}</Text>
          <Text style={styles.unitLabel}>Accepted</Text>
        </View>
        <View style={styles.unitStat}>
          <Text style={[styles.unitValue, { color: colors.success }]}>
            {units.fulfilled}
          </Text>
          <Text style={styles.unitLabel}>Donated</Text>
        </View>
      </View>

      <Text style={styles.detailLine}>
        Needed by {formatDateTime(request.requiredBy)}
      </Text>
      <Text style={styles.detailLine}>
        Contact person: {request.contactPerson}
      </Text>
      {request.notes ? (
        <Text style={styles.detailLine}>Notes: {request.notes}</Text>
      ) : null}
      <PrivacyNote />

      <SectionTitle>Donor responses</SectionTitle>
      {responses.length === 0 ? (
        <EmptyState
          title="No donors notified yet"
          body="Open smart matches to see ranked donors for this request."
          actionLabel="View smart matches"
          onAction={() => navigation.navigate('SmartMatches', { requestId })}
        />
      ) : (
        responses
          .slice()
          .sort((a, b) => b.matchScore - a.matchScore)
          .map(response => {
            const donor = donorById.get(response.donorId);
            if (!donor) {
              return null;
            }
            const revealed = canRevealContact(response);
            return (
              <DonorRow
                key={response.id}
                donor={donor}
                cooldownDays={state.settings.cooldownDays}
                onPress={() =>
                  navigation.navigate('DonorDetails', {
                    donorId: donor.id,
                    requestId,
                  })
                }
                footer={
                  <View style={{ marginTop: spacing.sm }}>
                    <Text style={styles.responseStatus}>
                      Match {response.matchScore} ·{' '}
                      {response.status === 'pending'
                        ? 'Waiting for response'
                        : response.status === 'accepted'
                        ? 'Accepted'
                        : response.status === 'arrived'
                        ? 'Arrived at hospital'
                        : response.status === 'donated'
                        ? 'Donated'
                        : 'Declined'}
                    </Text>
                    {revealed ? (
                      <PressablePhone phone={donor.phone} name={donor.name} />
                    ) : (
                      <Text style={styles.hiddenPhone}>
                        Phone hidden until this donor accepts
                      </Text>
                    )}
                    {open && response.status === 'pending' ? (
                      <View style={styles.actionRow}>
                        <View style={{ flex: 1 }}>
                          <PrimaryButton
                            label="Simulate accept"
                            tone="success"
                            onPress={() => {
                              if (!respond(requestId, donor.id, true)) {
                                Alert.alert(
                                  'Units already covered',
                                  'Enough donors have accepted.',
                                );
                              }
                            }}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <SecondaryButton
                            label="Simulate decline"
                            danger
                            onPress={() => respond(requestId, donor.id, false)}
                          />
                        </View>
                      </View>
                    ) : null}
                    {open && response.status === 'accepted' ? (
                      <View style={{ marginTop: 10 }}>
                        <PrimaryButton
                          label="Mark donor arrived"
                          onPress={() => markArrived(requestId, donor.id)}
                        />
                      </View>
                    ) : null}
                    {open && response.status === 'arrived' ? (
                      <View style={{ marginTop: 10 }}>
                        <PrimaryButton
                          label="Mark donated"
                          tone="success"
                          onPress={() => markDonated(requestId, donor.id)}
                        />
                      </View>
                    ) : null}
                  </View>
                }
              />
            );
          })
      )}

      <View style={{ gap: 12, marginTop: spacing.lg }}>
        {open ? (
          <PrimaryButton
            label="View smart matches"
            onPress={() => navigation.navigate('SmartMatches', { requestId })}
          />
        ) : null}
        {isMine && open ? (
          <SecondaryButton
            label="Cancel request"
            danger
            onPress={confirmCancel}
          />
        ) : null}
      </View>
      {request.status === 'fulfilled' ? (
        <Text style={styles.fulfilledNote}>
          Fulfilled. Donor histories and next-eligible dates have been updated.
        </Text>
      ) : null}
    </ScrollView>
  );
}

function PressablePhone({ phone, name }: { phone: string; name: string }) {
  return (
    <Text
      accessibilityRole="button"
      accessibilityLabel={`Call ${name} on ${phone}`}
      onPress={() =>
        Linking.openURL(`tel:${phone.replace(/-/g, '')}`).catch(() => {})
      }
      style={styles.phone}
    >
      <Icon name="phone" size={16} color={colors.success} /> {phone} (demo
      number)
    </Text>
  );
}

export function IncomingRequestsScreen({ navigation }: Props) {
  const { state, respond } = useApp();
  const pending = state.responses.filter(r => r.status === 'pending');
  const requestById = new Map(state.requests.map(r => [r.id, r]));
  const donorById = new Map(state.donors.map(d => [d.id, d]));

  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={styles.page}
    >
      <ScreenHeader
        eyebrow="Donor mode (simulation)"
        title="Incoming requests"
        subtitle="For the viva: switch roles here and answer as the notified donor. In production each donor answers on their own phone."
      />
      {pending.length === 0 ? (
        <EmptyState
          title="No pending donor responses"
          body="Create a request first — the top-ranked donors will appear here as notified."
          actionLabel="Create emergency request"
          onAction={() => navigation.navigate('CreateRequest')}
        />
      ) : (
        pending.map(response => {
          const request = requestById.get(response.requestId);
          const donor = donorById.get(response.donorId);
          if (!request || !donor) {
            return null;
          }
          return (
            <View key={response.id} style={styles.incomingCard}>
              <Text style={styles.incomingTitle}>
                {donor.name} ({donor.bloodGroup}) was notified
              </Text>
              <Text style={styles.muted}>
                {request.unitsNeeded} unit(s) of {request.bloodGroup} ·{' '}
                {request.hospital}, {request.area} · needed by{' '}
                {formatDateTime(request.requiredBy)} · match{' '}
                {response.matchScore}
              </Text>
              <View style={styles.actionRow}>
                <View style={{ flex: 1 }}>
                  <PrimaryButton
                    label="Accept as donor"
                    tone="success"
                    onPress={() => {
                      if (!respond(request.id, donor.id, true)) {
                        Alert.alert(
                          'Units already covered',
                          'Enough donors have accepted.',
                        );
                      } else {
                        Alert.alert(
                          'Accepted',
                          'Your phone number is now visible to the requester on the request details.',
                        );
                      }
                    }}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <SecondaryButton
                    label="Decline"
                    danger
                    onPress={() => respond(request.id, donor.id, false)}
                  />
                </View>
              </View>
              <View style={{ marginTop: 10 }}>
                <SecondaryButton
                  label="Open request"
                  onPress={() =>
                    navigation.navigate('RequestDetails', {
                      requestId: request.id,
                    })
                  }
                />
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

export const STATUS_FILTERS: { value: RequestStatus | 'all'; label: string }[] =
  [{ value: 'all', label: 'All' }];

const styles = StyleSheet.create({
  page: { padding: spacing.lg, paddingBottom: 44, flexGrow: 1 },
  muted: { ...type.body, color: colors.muted },
  badgeRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.md },
  unitPanel: {
    flexDirection: 'row',
    backgroundColor: colors.primaryDark,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
  },
  unitStat: { flex: 1, alignItems: 'center' },
  unitValue: { fontSize: 30, fontWeight: '800', color: colors.white },
  unitLabel: {
    ...type.caption,
    color: '#F3C6CC',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  detailLine: { ...type.body, color: colors.ink, marginTop: 4 },
  responseStatus: { ...type.small, fontWeight: '800', color: colors.ink },
  hiddenPhone: {
    ...type.small,
    color: colors.muted,
    marginTop: 4,
    fontStyle: 'italic',
  },
  phone: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.success,
    marginTop: 6,
    minHeight: 32,
  },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  fulfilledNote: {
    ...type.body,
    color: colors.success,
    fontWeight: '700',
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  incomingCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  incomingTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: colors.ink,
    marginBottom: 4,
  },
});
