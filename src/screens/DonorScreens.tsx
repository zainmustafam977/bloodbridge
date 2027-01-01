import React, { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fontSize, radius, spacing, type, type Palette } from '../theme';
import { useThemeColors, useThemedStyles } from '../useThemeColors';
import { useLayout } from '../components/layout';
import {
  BloodBadge,
  ChipRow,
  EmptyState,
  Field,
  KeyboardAvoider,
  InfoBanner,
  PrimaryButton,
  SectionTitle,
} from '../components/ui';
import {
  AVAILABILITY_LABEL,
  DonorRow,
  PrivacyNote,
  ScoreBreakdown,
  ScreenHeader,
  formatDate,
} from '../components/cards';
import { useAppActions, useAppSelector } from '../state/AppContext';
import { BLOOD_GROUPS, isEligible } from '../domain/matching';
import { canRevealContact } from '../domain/lifecycle';
import type { BloodGroup } from '../domain/types';

import type { RootScreenProps, TabScreenProps } from '../navigation/types';

type GroupFilter = BloodGroup | 'all';
type AvailabilityFilter = 'all' | 'available' | 'eligible';

export function DonorsScreen({ navigation }: TabScreenProps<'Donors'>) {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  // RC-011: narrow slice subscriptions (rerender only on slice change).
  const donorsSlice = useAppSelector(s => s.state.donors);
  const settingsSlice = useAppSelector(s => s.state.settings);
  const state = { donors: donorsSlice, settings: settingsSlice };
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [group, setGroup] = useState<GroupFilter>('all');
  const [filter, setFilter] = useState<AvailabilityFilter>('all');

  const donors = useMemo(() => {
    // Evaluated when the memo recomputes, not every render (RB-014).
    const now = new Date();
    return state.donors.filter(donor => {
      const q = deferredQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        donor.name.toLowerCase().includes(q) ||
        donor.area.toLowerCase().includes(q) ||
        donor.city.toLowerCase().includes(q);
      const matchesGroup = group === 'all' || donor.bloodGroup === group;
      const matchesFilter =
        filter === 'all' ||
        (filter === 'available' && donor.availability !== 'unavailable') ||
        (filter === 'eligible' &&
          donor.availability !== 'unavailable' &&
          isEligible(donor.lastDonationDate, state.settings.cooldownDays, now));
      return matchesQuery && matchesGroup && matchesFilter;
    });
  }, [state.donors, state.settings.cooldownDays, deferredQuery, group, filter]);

  const openDonor = useCallback(
    (donorId: string) => navigation.navigate('DonorDetails', { donorId }),
    [navigation],
  );
  const cooldownDays = state.settings.cooldownDays;
  const renderDonor = useCallback(
    ({ item }: { item: (typeof donors)[number] }) => (
      <DonorRow
        donor={item}
        cooldownDays={cooldownDays}
        onPressDonor={openDonor}
      />
    ),
    [cooldownDays, openDonor],
  );

  return (
    <KeyboardAvoider>
      <FlatList
        style={layout.paper}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
      data={donors}
      keyExtractor={donor => donor.id}
      renderItem={renderDonor}
      ListHeaderComponent={
        <>
          <ScreenHeader
            eyebrow="Donor pool (demo)"
            title="Donors"
            subtitle="Seeded demo donors, plus you when signed in as a donor. Search by name, area or city. Phone numbers are never listed here."
          />
          <Field
            label="Search donors"
            value={query}
            maxLength={80}
            onChangeText={setQuery}
            placeholder="Name, area or city"
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="search"
          />
          <ChipRow
            label="Blood group"
            value={group}
            onChange={setGroup}
            options={[
              { value: 'all' as GroupFilter, label: 'All groups' },
              ...BLOOD_GROUPS.map(g => ({ value: g as GroupFilter, label: g })),
            ]}
          />
          <ChipRow
            label="Show"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Everyone' },
              { value: 'available', label: 'Available' },
              { value: 'eligible', label: 'Eligible now' },
            ]}
          />
          <Text style={styles.countLine}>
            {donors.length} donor{donors.length === 1 ? '' : 's'} shown
          </Text>
        </>
      }
      ListEmptyComponent={
        <EmptyState
          title="No donor matches these filters"
          body="Try a different blood group, clear the search, or include donors in cooldown."
        />
      }
        ListFooterComponent={<PrivacyNote />}
      />
    </KeyboardAvoider>
  );
}

export function DonorDetailsScreen({
  navigation,
  route,
}: RootScreenProps<'DonorDetails'>) {
  const colors = useThemeColors();
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  // RC-011: narrow slice subscriptions (rerender only on slice change).
  const donorsSlice = useAppSelector(s => s.state.donors);
  const requestsSlice = useAppSelector(s => s.state.requests);
  const responsesSlice = useAppSelector(s => s.state.responses);
  const donationsSlice = useAppSelector(s => s.state.donations);
  const state = {
    donors: donorsSlice,
    requests: requestsSlice,
    responses: responsesSlice,
    donations: donationsSlice,
  };
  const { scoreDonorFor, donorEligibility } = useAppActions();
  const { donorId, requestId } = route.params;
  const donor = state.donors.find(d => d.id === donorId);
  const request = requestId
    ? state.requests.find(r => r.id === requestId)
    : undefined;
  const response = requestId
    ? state.responses.find(
        r => r.requestId === requestId && r.donorId === donorId,
      )
    : undefined;
  const history = state.donations.filter(d => d.donorId === donorId);

  if (!donor) {
    return (
      <View style={styles.page}>
        <EmptyState
          title="Donor not found"
          body="This demo donor may have been reset."
        />
      </View>
    );
  }

  // Scoring/eligibility via the state API (RB-015).
  const eligibility = donorEligibility(donor.id);
  const eligible = eligibility?.eligible ?? false;
  const next = eligibility?.nextEligibleDate ?? null;
  const scored = request ? scoreDonorFor(donor.id, request.bloodGroup) : null;
  const revealed = canRevealContact(response, request);

  return (
    <ScrollView style={layout.paper} contentContainerStyle={styles.page}>
      <View style={styles.profileHead}>
        <BloodBadge group={donor.bloodGroup} large />
        <View style={layout.flex1}>
          <Text accessibilityRole="header" style={styles.donorName}>
            {donor.name}
            {donor.isCurrentUser ? ' (You)' : ''}
          </Text>
          <Text style={styles.muted}>
            {donor.area}, {donor.city} · {donor.distanceKm} km (seeded distance)
          </Text>
          <Text style={styles.muted}>
            {AVAILABILITY_LABEL[donor.availability]}
            {donor.verified ? ' · Verified (demo)' : ' · Not yet verified'}
          </Text>
        </View>
      </View>

      <View style={styles.statGrid}>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{donor.totalDonations}</Text>
          <Text style={styles.statLabel}>Total donations</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>
            {donor.responseTotal > 0
              ? `${donor.responseSuccess}/${donor.responseTotal}`
              : 'New'}
          </Text>
          <Text style={styles.statLabel}>Response record</Text>
        </View>
        <View style={styles.statBox}>
          <Text
            style={[
              styles.statValue,
              { color: eligible ? colors.success : colors.amber },
            ]}
          >
            {eligible ? 'Eligible' : 'Cooldown'}
          </Text>
          <Text style={styles.statLabel}>
            {eligible
              ? donor.lastDonationDate
                ? `Last: ${formatDate(donor.lastDonationDate)}`
                : 'First-time donor'
              : `Again ${formatDate(next)}`}
          </Text>
        </View>
      </View>

      {scored && request ? (
        <>
          <SectionTitle>{`Match for this ${request.bloodGroup} request: ${scored.total}/100`}</SectionTitle>
          <Text style={styles.explanation}>{scored.explanation}</Text>
          <ScoreBreakdown scored={scored} />
        </>
      ) : null}

      <SectionTitle>Contact</SectionTitle>
      {donor.isCurrentUser ? (
        <Text style={styles.phone}>
          {donor.phone} (your number — shared only after you accept a request)
        </Text>
      ) : revealed ? (
        <Text style={styles.phone}>{donor.phone} (demo number)</Text>
      ) : (
        <InfoBanner
          title="Phone number protected"
          body="This donor's number is revealed only after they accept a specific request, and hidden again when that request closes. It is never shown in donor search."
        />
      )}

      <SectionTitle>Donation history (demo)</SectionTitle>
      {history.length === 0 ? (
        <Text style={styles.muted}>
          {donor.totalDonations > 0
            ? `${donor.totalDonations} past donation(s) on record; detailed entries appear after donations made in this demo.`
            : 'No donations yet. A first donation will appear here.'}
        </Text>
      ) : (
        history.map(record => (
          <View key={record.id} style={styles.historyRow}>
            <Text style={styles.historyDate}>{formatDate(record.date)}</Text>
            <Text style={styles.muted}>
              {record.units} unit of {record.bloodGroup} · {record.hospital}
            </Text>
          </View>
        ))
      )}

      {request ? (
        <View style={layout.marginTopLg}>
          <PrimaryButton
            label="Back to request tracking"
            onPress={() =>
              navigation.navigate('RequestDetails', { requestId: request.id })
            }
          />
        </View>
      ) : null}
    </ScrollView>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
  page: { padding: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  muted: { ...type.body, color: colors.muted },
  countLine: {
    ...type.small,
    color: colors.muted,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  profileHead: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  donorName: { ...type.title, color: colors.ink },
  statGrid: { flexDirection: 'row', gap: spacing.sm },
  statBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
  },
  statValue: {
    fontSize: fontSize.displaySm,
    fontWeight: '800',
    color: colors.primaryDark,
    textAlign: 'center',
  },
  statLabel: {
    ...type.caption,
    color: colors.muted,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: spacing.xxs,
  },
  explanation: {
    ...type.body,
    color: colors.primaryDark,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  phone: { fontSize: fontSize.phone, fontWeight: '800', color: colors.successText },
  historyRow: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  historyDate: { fontSize: fontSize.lg, fontWeight: '800', color: colors.ink },
  });
}
