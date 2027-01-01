import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '../theme';
import {
  BloodBadge,
  ChipRow,
  EmptyState,
  Field,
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
import { useApp } from '../state/AppContext';
import {
  BLOOD_GROUPS,
  isEligible,
  nextEligibleDate,
  scoreDonor,
} from '../domain/matching';
import { canRevealContact } from '../domain/lifecycle';
import type { BloodGroup } from '../domain/types';

type Props = { navigation: any; route: any };

type GroupFilter = BloodGroup | 'all';
type AvailabilityFilter = 'all' | 'available' | 'eligible';

export function DonorsScreen({ navigation }: Props) {
  const { state } = useApp();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<GroupFilter>('all');
  const [filter, setFilter] = useState<AvailabilityFilter>('all');
  const parent = navigation.getParent();
  const now = new Date();

  const donors = useMemo(
    () =>
      state.donors.filter(donor => {
        const q = query.trim().toLowerCase();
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
            isEligible(
              donor.lastDonationDate,
              state.settings.cooldownDays,
              now,
            ));
        return matchesQuery && matchesGroup && matchesFilter;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.donors, state.settings.cooldownDays, query, group, filter],
  );

  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      <ScreenHeader
        eyebrow="Seeded demo donors"
        title="Donors"
        subtitle="Search by name, area or city. Phone numbers are never listed here."
      />
      <Field
        label="Search donors"
        value={query}
        onChangeText={setQuery}
        placeholder="Name, area or city"
        autoCapitalize="words"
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
      {donors.length === 0 ? (
        <EmptyState
          title="No donor matches these filters"
          body="Try a different blood group, clear the search, or include donors in cooldown."
        />
      ) : (
        donors.map(donor => (
          <DonorRow
            key={donor.id}
            donor={donor}
            cooldownDays={state.settings.cooldownDays}
            onPress={() =>
              parent?.navigate('DonorDetails', { donorId: donor.id })
            }
          />
        ))
      )}
      <PrivacyNote />
    </ScrollView>
  );
}

export function DonorDetailsScreen({ navigation, route }: Props) {
  const { state } = useApp();
  const donorId: string = route.params.donorId;
  const requestId: string | undefined = route.params.requestId;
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

  const now = new Date();
  const eligible = isEligible(
    donor.lastDonationDate,
    state.settings.cooldownDays,
    now,
  );
  const next = nextEligibleDate(
    donor.lastDonationDate,
    state.settings.cooldownDays,
  );
  const scored = request
    ? scoreDonor(donor, request.bloodGroup, {
        now,
        cooldownDays: state.settings.cooldownDays,
      })
    : null;
  const revealed = canRevealContact(response);

  return (
    <ScrollView
      style={{ backgroundColor: colors.paper }}
      contentContainerStyle={styles.page}
    >
      <View style={styles.profileHead}>
        <BloodBadge group={donor.bloodGroup} large />
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={styles.donorName}>
            {donor.name}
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
      {revealed ? (
        <Text style={styles.phone}>{donor.phone} (demo number)</Text>
      ) : (
        <InfoBanner
          title="Phone number protected"
          body="This donor's number is revealed only after they accept a specific request. It is never shown in donor search."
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
        <View style={{ marginTop: spacing.lg }}>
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

const styles = StyleSheet.create({
  page: { padding: spacing.lg, paddingBottom: 44, flexGrow: 1 },
  muted: { ...type.body, color: colors.muted },
  countLine: {
    ...type.small,
    color: colors.muted,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  profileHead: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  donorName: { ...type.title, color: colors.ink },
  statGrid: { flexDirection: 'row', gap: 10 },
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
    fontSize: 20,
    fontWeight: '800',
    color: colors.primaryDark,
    textAlign: 'center',
  },
  statLabel: {
    ...type.caption,
    color: colors.muted,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 3,
  },
  explanation: {
    ...type.body,
    color: colors.primaryDark,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  phone: { fontSize: 19, fontWeight: '800', color: colors.success },
  historyRow: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  historyDate: { fontSize: 16, fontWeight: '800', color: colors.ink },
});
