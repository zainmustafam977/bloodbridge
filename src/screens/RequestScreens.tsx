import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { fontSize, radius, spacing, type, type Palette } from '../theme';
import { useThemeColors, useThemedStyles } from '../useThemeColors';
import { useLayout } from '../components/layout';
import {
  ChipRow,
  EmptyState,
  PrimaryButton,
  SecondaryButton,
  SectionTitle,
  StatusBadge,
  UrgencyBadge,
} from '../components/ui';
import {
  DonorRow,
  PressablePhone,
  PrivacyNote,
  RequestCard,
  ScreenHeader,
  formatNeededBy,
} from '../components/cards';
import { useAppActions, useAppSelector } from '../state/AppContext';
import {
  actionablePendingResponses,
  canRevealContact,
  countUnits,
} from '../domain/lifecycle';
import type {
  BloodRequest,
  Donor,
  RequestResponse,
  RequestStatus,
} from '../domain/types';

import type { RootScreenProps, TabScreenProps } from '../navigation/types';

type Filter = 'all' | 'active' | 'fulfilled' | 'closed';

export function RequestsScreen({ navigation }: TabScreenProps<'Requests'>) {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  // RC-011: narrow slice subscriptions (rerender only on slice change).
  const requestsSlice = useAppSelector(s => s.state.requests);
  const userSlice = useAppSelector(s => s.state.user);
  const responsesSlice = useAppSelector(s => s.state.responses);
  const state = {
    requests: requestsSlice,
    user: userSlice,
    responses: responsesSlice,
  };
  const [filter, setFilter] = useState<Filter>('all');

  const sections = useMemo(() => {
    const apply = (list: BloodRequest[]) =>
      list.filter(r => {
        if (filter === 'all') return true;
        if (filter === 'active')
          return r.status === 'searching' || r.status === 'accepted';
        if (filter === 'fulfilled') return r.status === 'fulfilled';
        return r.status === 'cancelled' || r.status === 'expired';
      });
    return [
      {
        title: 'My requests',
        data: apply(
          state.requests.filter(r => r.requesterId === state.user?.id),
        ),
      },
      {
        title: 'Nearby needs from others (demo)',
        data: apply(
          state.requests.filter(r => r.requesterId !== state.user?.id),
        ),
      },
    ];
  }, [state.requests, state.user?.id, filter]);

  const openRequest = useCallback(
    (requestId: string) => navigation.navigate('RequestDetails', { requestId }),
    [navigation],
  );
  const responses = state.responses;
  const renderRequest = useCallback(
    ({ item }: { item: BloodRequest }) => {
      const units = countUnits(responses.filter(r => r.requestId === item.id));
      return (
        <RequestCard
          request={item}
          fulfilled={units.fulfilled}
          accepted={units.accepted}
          onPressRequest={openRequest}
        />
      );
    },
    [responses, openRequest],
  );

  return (
    <SectionList
      style={layout.paper}
      contentContainerStyle={styles.page}
      sections={sections}
      keyExtractor={req => req.id}
      renderItem={renderRequest}
      renderSectionHeader={({ section }) => (
        <SectionTitle>{section.title}</SectionTitle>
      )}
      renderSectionFooter={({ section }) =>
        section.data.length === 0 ? (
          section.title === 'My requests' ? (
            <EmptyState
              title="No requests here yet"
              body="Create an emergency request and BloodBridge will rank the best donors first."
              actionLabel="Create request"
              onAction={() => navigation.navigate('CreateRequest')}
            />
          ) : (
            <Text style={styles.muted}>Nothing in this filter right now.</Text>
          )
        ) : null
      }
      ListHeaderComponent={
        <>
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
            onPress={() => navigation.navigate('CreateRequest')}
          />
        </>
      }
    />
  );
}

export function RequestDetailsScreen({
  navigation,
  route,
}: RootScreenProps<'RequestDetails'>) {
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  // RC-011: narrow slice subscriptions (rerender only on slice change).
  const requestsSlice = useAppSelector(s => s.state.requests);
  const responsesSlice = useAppSelector(s => s.state.responses);
  const donorsSlice = useAppSelector(s => s.state.donors);
  const settingsSlice = useAppSelector(s => s.state.settings);
  const userSlice = useAppSelector(s => s.state.user);
  const state = {
    requests: requestsSlice,
    responses: responsesSlice,
    donors: donorsSlice,
    settings: settingsSlice,
    user: userSlice,
  };
  const { respond, markArrived, markDonated, cancelRequest } = useAppActions();
  const { requestId } = route.params;
  const request = state.requests.find(r => r.id === requestId);
  const responses = state.responses.filter(r => r.requestId === requestId);

  const donorById = useMemo(
    () => new Map(state.donors.map(d => [d.id, d])),
    [state.donors],
  );
  const [processing, setProcessing] = useState<string | null>(null);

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
          onPress: () => {
            if (processing) {
              return;
            }
            setProcessing('cancel');
            cancelRequest(requestId);
          },
        },
      ],
    );

  return (
    <ScrollView style={layout.paper} contentContainerStyle={styles.page}>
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
          <Text style={[styles.unitValue, { color: colors.successText }]}>
            {units.fulfilled}
          </Text>
          <Text style={styles.unitLabel}>Donated</Text>
        </View>
      </View>

      <Text style={styles.detailLine}>
        Needed by {formatNeededBy(request.requiredBy)}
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
            const revealed = canRevealContact(response, request);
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
                  <View style={layout.marginTopSm}>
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
                        : response.status === 'closed'
                        ? 'Closed — request ended'
                        : 'Declined'}
                    </Text>
                    {revealed ? (
                      <PressablePhone phone={donor.phone} name={donor.name} />
                    ) : (
                      <Text style={styles.hiddenPhone}>
                        {open
                          ? 'Phone hidden until this donor accepts'
                          : 'Phone hidden — this request is closed'}
                      </Text>
                    )}
                    {open && response.status === 'pending' ? (
                      <View style={styles.actionRow}>
                        <View style={layout.flex1}>
                          <PrimaryButton
                            label="Simulate accept"
                            tone="success"
                            disabled={processing !== null}
                            loading={processing === donor.id}
                            onPress={() => {
                              if (processing) {
                                return;
                              }
                              setProcessing(donor.id);
                              const result = respond(requestId, donor.id, true);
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
                              }
                            }}
                          />
                        </View>
                        <View style={layout.flex1}>
                          <SecondaryButton
                            label="Simulate decline"
                            danger
                            disabled={processing !== null}
                            onPress={() => {
                              if (processing) {
                                return;
                              }
                              setProcessing(donor.id);
                              respond(requestId, donor.id, false);
                              setProcessing(null);
                            }}
                          />
                        </View>
                      </View>
                    ) : null}
                    {open && response.status === 'accepted' ? (
                      <View style={layout.marginTopSm}>
                        <PrimaryButton
                          label="Mark donor arrived"
                          disabled={processing !== null}
                          loading={processing === donor.id}
                          onPress={() => {
                            if (processing) {
                              return;
                            }
                            setProcessing(donor.id);
                            markArrived(requestId, donor.id);
                          }}
                        />
                      </View>
                    ) : null}
                    {open && response.status === 'arrived' ? (
                      <View style={layout.marginTopSm}>
                        <PrimaryButton
                          label="Mark donated"
                          tone="success"
                          disabled={processing !== null}
                          loading={processing === donor.id}
                          onPress={() => {
                            if (processing) {
                              return;
                            }
                            setProcessing(donor.id);
                            markDonated(requestId, donor.id);
                          }}
                        />
                      </View>
                    ) : null}
                  </View>
                }
              />
            );
          })
      )}

      <View style={layout.actionStack}>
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
            disabled={processing !== null}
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

/**
 * One incoming-request card (BB-035): memoised row for the FlatList.
 */
function IncomingRowBase({
  response,
  request,
  donor,
  anyProcessing,
  isProcessingThis,
  onAnswer,
  onOpenRequest,
}: {
  response: RequestResponse;
  request: BloodRequest;
  donor: Donor;
  anyProcessing: boolean;
  isProcessingThis: boolean;
  onAnswer: (response: RequestResponse, accept: boolean) => void;
  onOpenRequest: (requestId: string) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  const actionable =
    request.status === 'searching' || request.status === 'accepted';
  return (
    <View style={styles.incomingCard}>
      <Text style={styles.incomingTitle}>
        {donor.name} ({donor.bloodGroup}) was notified
      </Text>
      <Text style={styles.muted}>
        {request.unitsNeeded} unit(s) of {request.bloodGroup} ·{' '}
        {request.hospital}, {request.area} · needed by{' '}
        {formatNeededBy(request.requiredBy)} · match {response.matchScore}
      </Text>
      <View style={styles.actionRow}>
        <View style={layout.flex1}>
          <PrimaryButton
            label="Accept as donor"
            tone="success"
            disabled={!actionable || anyProcessing}
            loading={isProcessingThis}
            onPress={() => onAnswer(response, true)}
          />
        </View>
        <View style={layout.flex1}>
          <SecondaryButton
            label="Decline"
            danger
            disabled={!actionable || anyProcessing}
            onPress={() => onAnswer(response, false)}
          />
        </View>
      </View>
      <View style={layout.marginTopSm}>
        <SecondaryButton
          label="Open request"
          onPress={() => onOpenRequest(request.id)}
        />
      </View>
    </View>
  );
}

const IncomingRow = React.memo(IncomingRowBase);

export function IncomingRequestsScreen({
  navigation,
}: RootScreenProps<'IncomingRequests'>) {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  // RC-011: narrow slice subscriptions (rerender only on slice change).
  const requestsSlice = useAppSelector(s => s.state.requests);
  const responsesSlice = useAppSelector(s => s.state.responses);
  const donorsSlice = useAppSelector(s => s.state.donors);
  const state = {
    requests: requestsSlice,
    responses: responsesSlice,
    donors: donorsSlice,
  };
  const { respond } = useAppActions();
  const [processing, setProcessing] = useState<string | null>(null);
  const pending = useMemo(
    () => actionablePendingResponses(state.responses, state.requests),
    [state.responses, state.requests],
  );
  const requestById = useMemo(
    () => new Map(state.requests.map(r => [r.id, r])),
    [state.requests],
  );
  const donorById = useMemo(
    () => new Map(state.donors.map(d => [d.id, d])),
    [state.donors],
  );

  const answer = useCallback(
    (response: RequestResponse, accept: boolean) => {
      const request = requestById.get(response.requestId);
      const donor = donorById.get(response.donorId);
      if (!request || !donor || processing) {
        return;
      }
      const actionable =
        request.status === 'searching' || request.status === 'accepted';
      if (!actionable) {
        return;
      }
      setProcessing(response.id);
      const result = respond(request.id, donor.id, accept);
      setProcessing(null);
      if (accept && !result.ok) {
        Alert.alert(
          'Donor cannot accept',
          result.reason === 'units_fulfilled'
            ? 'Enough donors have already accepted for the units needed.'
            : result.reason === 'already_committed'
            ? 'This donor is already committed to another open request.'
            : 'This response can no longer be changed.',
        );
      } else if (accept) {
        Alert.alert(
          'Accepted',
          'Your phone number is now visible to the requester on the request details.',
        );
      }
    },
    [requestById, donorById, processing, respond],
  );
  const openRequest = useCallback(
    (requestId: string) => navigation.navigate('RequestDetails', { requestId }),
    [navigation],
  );
  const renderIncoming = useCallback(
    ({ item }: { item: RequestResponse }) => {
      const request = requestById.get(item.requestId);
      const donor = donorById.get(item.donorId);
      if (!request || !donor) {
        return null;
      }
      return (
        <IncomingRow
          response={item}
          request={request}
          donor={donor}
          anyProcessing={processing !== null}
          isProcessingThis={processing === item.id}
          onAnswer={answer}
          onOpenRequest={openRequest}
        />
      );
    },
    [requestById, donorById, processing, answer, openRequest],
  );

  return (
    <FlatList
      style={layout.paper}
      contentContainerStyle={styles.page}
      data={pending}
      keyExtractor={response => response.id}
      renderItem={renderIncoming}
      ListHeaderComponent={
        <ScreenHeader
          eyebrow="Donor mode (simulation)"
          title="Incoming requests"
          subtitle="For the viva: switch roles here and answer as the notified donor. In production each donor answers on their own phone."
        />
      }
      ListEmptyComponent={
        <EmptyState
          title="No pending donor responses"
          body="Create a request first — the top-ranked donors will appear here as notified."
          actionLabel="Create emergency request"
          onAction={() => navigation.navigate('CreateRequest')}
        />
      }
    />
  );
}

export const STATUS_FILTERS: { value: RequestStatus | 'all'; label: string }[] =
  [{ value: 'all', label: 'All' }];

function makeStyles(colors: Palette) {
  return StyleSheet.create({
  page: { padding: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  muted: { ...type.body, color: colors.muted },
  badgeRow: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.md },
  unitPanel: {
    flexDirection: 'row',
    backgroundColor: colors.primaryDark,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
  },
  unitStat: { flex: 1, alignItems: 'center' },
  unitValue: {
    fontSize: fontSize.stat,
    fontWeight: '800',
    color: colors.white,
    fontVariant: ['tabular-nums'],
  },
  unitLabel: {
    ...type.caption,
    color: colors.onDark,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  detailLine: { ...type.body, color: colors.ink, marginTop: spacing.xxs },
  responseStatus: { ...type.small, fontWeight: '800', color: colors.ink },
  hiddenPhone: {
    ...type.small,
    color: colors.muted,
    marginTop: spacing.xxs,
    fontStyle: 'italic',
  },
  actionRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  fulfilledNote: {
    ...type.body,
    color: colors.successText,
    fontWeight: '700',
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  // Amber-tinted action card: needs an answer (BB-036).
  incomingCard: {
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: colors.amber,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  incomingTitle: {
    fontSize: fontSize.rowTitle,
    fontWeight: '800',
    color: colors.ink,
    marginBottom: spacing.xxs,
  },
  });
}
