/**
 * Settings screen (RC-007, extracted from ProfileScreens.tsx):
 * profile editing, cooldown, demo data export/import/undo, delete,
 * and diagnostics. Behaviour unchanged; ProfileScreens re-exports
 * it so navigation imports keep working.
 */
import React, { useEffect, useState } from 'react';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';
import { spacing, type, type Palette } from '../theme';
import { useThemedStyles } from '../useThemeColors';
import { useLayout } from '../components/layout';
import {
  ChipRow,
  Field,
  FormScroller,
  PrimaryButton,
  SecondaryButton,
  SectionTitle,
} from '../components/ui';
import { ScreenHeader } from '../components/cards';
import {
  MAX_PAYLOAD_CHARS,
  useAppActions,
  useAppSelector,
} from '../state/AppContext';
import {
  formatDiagnostics,
  getLogEntries,
  getLogMetrics,
  getSessionId,
} from '../observability/logger';
import { BLOOD_GROUPS, isEligible, nextEligibleDate } from '../domain/matching';
import {
  validateDonorPhone,
  validateLastDonationDate,
  type LastDonationMode,
} from '../domain/lifecycle';
import type { Availability, BloodGroup, Role } from '../domain/types';

export function SettingsScreen() {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  // RC-011: narrow slice subscriptions (rerender only on slice change).
  const userSlice = useAppSelector(s => s.state.user);
  const ownLastDonationDateSlice = useAppSelector(
    s => s.state.ownLastDonationDate,
  );
  const settingsSlice = useAppSelector(s => s.state.settings);
  const state = {
    user: userSlice,
    ownLastDonationDate: ownLastDonationDateSlice,
    settings: settingsSlice,
  };
  const {
    updateUser,
    setCooldown,
    resetDemo,
    deleteMyData,
    exportData,
    importData,
    undoImport,
    setOwnLastDonationDate,
  } = useAppActions();
  const user = state.user;
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [area, setArea] = useState(user?.area ?? '');
  const [role, setRole] = useState<Role>(user?.role ?? 'both');
  // BB-039: requester-only users were never asked their group, so
  // switching to a donor role requires an explicit choice here too.
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | null>(
    user && user.role !== 'requester' ? user.bloodGroup : null,
  );
  const [lastDonationMode, setLastDonationMode] =
    useState<LastDonationMode | null>(
      state.ownLastDonationDate ? 'date' : 'never',
    );
  const [lastDonationDate, setLastDonationDate] = useState(
    state.ownLastDonationDate ?? '',
  );
  const [availability, setAvailability] = useState<Availability>(
    user?.availability ?? 'now',
  );
  const [cooldown, setCooldownText] = useState(
    String(state.settings.cooldownDays),
  );
  const [error, setError] = useState('');
  const [phoneError, setPhoneError] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [importText, setImportText] = useState('');
  // Bumped to re-read the in-memory log buffer for Diagnostics (RB-010).
  const [, setDiagnosticsTick] = useState(0);

  useEffect(() => {
    setCooldownText(String(state.settings.cooldownDays));
  }, [state.settings.cooldownDays]);

  const save = () => {
    if (saving) {
      return;
    }
    const days = Number.parseInt(cooldown, 10);
    if (!name.trim() || !city.trim() || !area.trim()) {
      setError('Name, city and area are required.');
      return;
    }
    if (role !== 'requester' && !bloodGroup) {
      setError('Choose your blood group explicitly before saving as a donor.');
      return;
    }
    if (role !== 'requester' && lastDonationMode === 'date') {
      const dateError = validateLastDonationDate(lastDonationDate, new Date());
      if (dateError) {
        setError(dateError);
        return;
      }
    }
    const invalidPhone = validateDonorPhone(phone, role);
    setPhoneError(invalidPhone);
    if (invalidPhone) {
      setError(invalidPhone);
      return;
    }
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      setError('Cooldown must be between 1 and 365 days.');
      return;
    }
    setError('');
    setSaving(true);
    const profileResult = updateUser({
      name: name.trim(),
      phone: phone.trim(),
      city: city.trim(),
      area: area.trim(),
      role,
      ...(bloodGroup ? { bloodGroup } : {}),
      availability,
    });
    const dateResult =
      role !== 'requester'
        ? setOwnLastDonationDate(
            lastDonationMode === 'date' ? lastDonationDate.trim() : null,
          )
        : null;
    const cooldownResult = setCooldown(days);
    setSaving(false);
    if (
      !profileResult.ok ||
      (dateResult && !dateResult.ok) ||
      !cooldownResult.ok
    ) {
      // RC-002: never claim "Saved" when the API refused.
      Alert.alert(
        'Not saved',
        'Your changes were refused. Sign in and check the highlighted details, then try again.',
      );
      return;
    }
    Alert.alert(
      'Saved',
      'Profile and matching settings updated on this device.',
    );
  };

  return (
    <FormScroller
      style={layout.paper}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      <ScreenHeader
        title="Profile & matching"
        subtitle="Stored locally on this device only."
      />
      <Field
        label="Full name"
        value={name}
        maxLength={80}
        onChangeText={setName}
        autoComplete="name"
        autoCapitalize="words"
      />
      <Field
        label={
          role === 'requester'
            ? 'Mobile number (never public, optional for requesters)'
            : 'Mobile number (never public, required for donors)'
        }
        value={phone}
        maxLength={20}
        onChangeText={v => {
          setPhone(v);
          setPhoneError(undefined);
        }}
        error={phoneError}
        keyboardType="phone-pad"
        autoComplete="tel"
        placeholder="0300-0000000"
      />
      <Field
        label="City"
        value={city}
        maxLength={60}
        onChangeText={setCity}
        autoCapitalize="words"
      />
      <Field
        label="Area"
        value={area}
        maxLength={60}
        onChangeText={setArea}
        autoCapitalize="words"
      />
      <ChipRow
        label="Role"
        value={role}
        onChange={setRole}
        options={[
          { value: 'both', label: 'Donor & requester' },
          { value: 'donor', label: 'Donor' },
          { value: 'requester', label: 'Requester' },
        ]}
      />
      {role !== 'requester' ? (
        <>
          <ChipRow
            label="My blood group"
            value={bloodGroup}
            onChange={setBloodGroup}
            hint="Explicit choice — matching never guesses your group."
            options={BLOOD_GROUPS.map(g => ({ value: g, label: g }))}
          />
          <ChipRow
            label="Availability"
            value={availability}
            onChange={setAvailability}
            options={[
              { value: 'now', label: 'Available now' },
              { value: 'today', label: 'Available today' },
              { value: 'recent', label: 'Recently active' },
              { value: 'unavailable', label: 'Unavailable' },
            ]}
          />
          <ChipRow
            label="Have you donated blood before?"
            value={lastDonationMode}
            onChange={setLastDonationMode}
            options={[
              { value: 'never', label: 'Never donated' },
              { value: 'date', label: 'Yes — enter date' },
            ]}
          />
          {lastDonationMode === 'date' ? (
            <Field
              label="Last donation date (YYYY-MM-DD)"
              value={lastDonationDate}
              maxLength={10}
              onChangeText={setLastDonationDate}
              hint={
                validateLastDonationDate(lastDonationDate, new Date())
                  ? undefined
                  : isEligible(
                      lastDonationDate,
                      state.settings.cooldownDays,
                      new Date(),
                    )
                  ? 'Eligible now under the current cooldown, subject to hospital screening.'
                  : `In cooldown; eligible again ${nextEligibleDate(
                      lastDonationDate,
                      state.settings.cooldownDays,
                    )}.`
              }
              placeholder="2026-06-01"
              keyboardType="numbers-and-punctuation"
            />
          ) : null}
        </>
      ) : null}
      <Field
        label="Donation cooldown (days)"
        value={cooldown}
        maxLength={3}
        onChangeText={setCooldownText}
        keyboardType="number-pad"
        placeholder="90"
      />
      <Text style={styles.muted}>
        Proposal default is 90 days. Guidance varies by authority, so the MVP
        keeps this configurable instead of hard-coding a medical rule.
      </Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={layout.marginTopMd}>
        <PrimaryButton
          label="Save settings"
          onPress={save}
          disabled={saving}
          loading={saving}
        />
      </View>

      <SectionTitle>Demo data</SectionTitle>
      <Text style={styles.muted}>
        Reset restores the seeded fictional donors and requests with fresh
        relative dates, so the viva demo never goes stale.
      </Text>
      <View style={layout.marginTopMd}>
        <SecondaryButton
          label="Reset demo data"
          danger
          disabled={saving}
          onPress={() =>
            Alert.alert(
              'Reset demo data?',
              'Requests and responses created in this demo will be replaced by the original seed.',
              [
                { text: 'Keep my data', style: 'cancel' },
                {
                  text: 'Reset',
                  style: 'destructive',
                  onPress: () => {
                    if (!resetDemo().ok) {
                      Alert.alert(
                        'Reset refused',
                        'Sign in before resetting the demo data.',
                      );
                      return;
                    }
                    Alert.alert(
                      'Demo reset',
                      'Seeded donors and requests restored.',
                    );
                  },
                },
              ],
            )
          }
        />
      </View>
      <SectionTitle>Your data</SectionTitle>
      <Text style={styles.muted}>
        Demo storage is local and not encrypted: details you enter are kept in
        the app's on-device storage, so please use demo details, not real
        patient information. Signing out clears your entered data from this
        device. Production would need encrypted, keystore-backed storage (or a
        secure server) before real data.
      </Text>
      <View style={layout.marginTopMd}>
        <SecondaryButton
          label="Export my data (JSON)"
          disabled={saving || deleting}
          onPress={() =>
            Alert.alert(
              'Export my data?',
              'This creates a JSON copy of your data in the demo on ' +
                'this device, including your phone number and patient ' +
                'details you entered. Seeded demo donor phone numbers ' +
                'are redacted. Only share it where you would share ' +
                'those details.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Export',
                  onPress: () => {
                    const result = exportData();
                    if (!result.ok) {
                      Alert.alert(
                        'Export refused',
                        result.reason === 'signed_out'
                          ? 'Sign in before exporting your data.'
                          : 'Your data is too large to export in a ' +
                              'form this app could restore, so no ' +
                              'export was created.',
                      );
                      return;
                    }
                    Share.share({
                      title: 'BloodBridge demo data export',
                      message: result.value,
                    }).catch(() =>
                      Alert.alert(
                        'Export failed',
                        'The share sheet could not be opened. Your data ' +
                          'is unchanged on this device.',
                      ),
                    );
                  },
                },
              ],
            )
          }
        />
      </View>
      <Field
        label="Restore from export (paste JSON)"
        value={importText}
        onChangeText={setImportText}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        maxLength={MAX_PAYLOAD_CHARS}
        hint="Paste a BloodBridge export. It is validated before anything is replaced; a corrupt import changes nothing."
        placeholder='{"app":"BloodBridge",...}'
      />
      <View style={layout.marginTopMd}>
        <SecondaryButton
          label="Import / restore data"
          disabled={saving || deleting || importText.trim() === ''}
          onPress={() =>
            Alert.alert(
              'Restore this export?',
              'Everything currently stored in the demo on this device ' +
                'will be replaced by the imported copy.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Restore',
                  style: 'destructive',
                  onPress: () => {
                    const result = importData(importText);
                    if (result.ok) {
                      setImportText('');
                      // RD-006: only promise undo when a snapshot
                      // was actually kept for this restore.
                      Alert.alert(
                        'Restored',
                        'The imported demo data is now on this device. ' +
                          (result.value.checksumVerified
                            ? 'Its integrity checksum verified. '
                            : 'This was an older export without an ' +
                              'integrity checksum. ') +
                          (result.value.undoAvailable
                            ? 'You can undo this restore below.'
                            : 'Undo is not available for this restore: ' +
                              'no pre-restore snapshot could be kept ' +
                              'for it in this session.'),
                      );
                    } else if (result.reason === 'signed_out') {
                      Alert.alert(
                        'Import refused',
                        'Sign in before restoring an export, so nothing ' +
                          'was changed.',
                      );
                    } else {
                      Alert.alert(
                        'Import rejected',
                        'That export did not pass validation, so nothing ' +
                          'was changed. Problems: ' +
                          (result.issues ?? []).slice(0, 5).join(', '),
                      );
                    }
                  },
                },
              ],
            )
          }
        />
      </View>
      <View style={layout.marginTopMd}>
        <SecondaryButton
          label="Undo last restore"
          disabled={saving || deleting}
          onPress={() => {
            const result = undoImport();
            Alert.alert(
              result.ok ? 'Restore undone' : 'Nothing to undo',
              result.ok
                ? 'Your data from before the last restore is back on this device.'
                : 'There is no pre-restore snapshot in this session, so nothing was changed.',
            );
          }}
        />
      </View>
      <SectionTitle>Diagnostics</SectionTitle>
      <Text style={styles.muted}>
        Session {getSessionId()} · {getLogEntries().length} log entries kept on
        this device (errors are retained first). Entries are scrubbed when
        written (event names, counts and statuses; phone/email-like values are
        redacted), but sharing diagnostics still reveals this session's
        activity pattern — share it only where you would share that.
      </Text>
      <Text style={styles.muted}>
        This session: {getLogMetrics().totalEvents} events ·{' '}
        {getLogMetrics().byLevel.error} errors ·{' '}
        {getLogMetrics().byLevel.warn} warnings ·{' '}
        {getLogMetrics().evictedEntries} older entries evicted from the{' '}
        {getLogMetrics().bufferCapacity}-entry buffer. Counters are kept in
        memory only and clear on sign-out.
      </Text>
      {Object.entries(getLogMetrics().byEvent)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 5)
        .map(([event, count]) => (
          <Text key={event} style={styles.muted}>
            {event}: {count}
          </Text>
        ))}
      {getLogEntries()
        .slice(-5)
        .map(entry => (
          <Text key={entry.seq} style={styles.muted}>
            #{entry.seq} {entry.level} {entry.event}
          </Text>
        ))}
      <View style={layout.marginTopMd}>
        <SecondaryButton
          label="Refresh diagnostics"
          onPress={() => setDiagnosticsTick(t => t + 1)}
        />
      </View>
      <View style={layout.marginTopMd}>
        <SecondaryButton
          label="Share diagnostics"
          onPress={() =>
            Share.share({
              title: 'BloodBridge diagnostics',
              message: formatDiagnostics(),
            }).catch(() =>
              Alert.alert(
                'Share failed',
                'The share sheet could not be opened.',
              ),
            )
          }
        />
      </View>
      <View style={layout.marginTopMd}>
        <SecondaryButton
          label="Delete my data"
          danger
          disabled={saving || deleting}
          onPress={() => {
            if (deleting) {
              return;
            }
            Alert.alert(
              'Delete my data?',
              'Your profile, requests, patient details, notifications ' +
                'and settings on this device will be erased and you ' +
                'will be signed out. Fresh fictional demo data will be ' +
                'shown instead. This cannot be undone.',
              [
                { text: 'Keep my data', style: 'cancel' },
                {
                  text: 'Delete my data',
                  style: 'destructive',
                  onPress: () => {
                    setDeleting(true);
                    deleteMyData();
                  },
                },
              ],
            );
          }}
        />
      </View>
    </FormScroller>
  );
}

/**
 * One notification row (BB-035): memoised for the FlatList.
 */

function makeStyles(colors: Palette) {
  return StyleSheet.create({
  page: { padding: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  muted: { ...type.body, color: colors.muted },
  error: { color: colors.danger, fontWeight: '700', marginTop: spacing.sm },
  });
}
