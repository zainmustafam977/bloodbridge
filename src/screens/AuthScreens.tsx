import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fontSize, spacing, type, type Palette } from '../theme';
import { useThemedStyles } from '../useThemeColors';
import { useLayout } from '../components/layout';
import {
  BrandMark,
  ChipRow,
  Field,
  FormScroller,
  InfoBanner,
  PrimaryButton,
  SecondaryButton,
} from '../components/ui';
import { useAppActions } from '../state/AppContext';
import {
  validateAuthInput,
  validateLastDonationDate,
  validateSignUpChoices,
  type LastDonationMode,
} from '../domain/lifecycle';
import { isEligible, nextEligibleDate } from '../domain/matching';
import { BLOOD_GROUPS } from '../domain/matching';
import type { Availability, BloodGroup, Role } from '../domain/types';

import type { RootScreenProps } from '../navigation/types';

export function WelcomeScreen({ navigation }: RootScreenProps<'Welcome'>) {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  const insets = useSafeAreaInsets();
  const { signInDemo } = useAppActions();
  const [submitting, setSubmitting] = useState(false);
  const continueDemo = () => {
    if (submitting) {
      return;
    }
    setSubmitting(true);
    if (!signInDemo().ok) {
      setSubmitting(false);
      Alert.alert(
        'Demo sign-in unavailable',
        'Simulated accounts are disabled in this build.',
      );
    }
  };
  return (
    <FormScroller
      contentContainerStyle={[styles.welcome, { paddingTop: insets.top + 36 }]}
      style={layout.primaryDarkBg}
    >
      <BrandMark size={72} />
      <Text style={styles.welcomeEyebrow}>Smart emergency blood matching</Text>
      <Text accessibilityRole="header" style={styles.welcomeTitle}>
        BloodBridge
      </Text>
      <Text style={styles.welcomeBody}>
        When blood is needed urgently, BloodBridge ranks compatible, eligible
        and nearby donors — instead of leaving families to search a static donor
        list under pressure.
      </Text>
      <View style={styles.welcomePoints}>
        <Text style={styles.welcomePoint}>
          1 · Create an emergency request in under a minute
        </Text>
        <Text style={styles.welcomePoint}>
          2 · See donors ranked by a transparent match score
        </Text>
        <Text style={styles.welcomePoint}>
          3 · Phone numbers appear only after a donor accepts
        </Text>
      </View>
      <View style={layout.actionStack}>
        <PrimaryButton
          label="Continue as demo requester"
          onPress={continueDemo}
          tone="dark"
          disabled={submitting}
          loading={submitting}
        />
        <SecondaryButton
          label="Sign in"
          disabled={submitting}
          onPress={() => navigation.navigate('SignIn')}
        />
        <SecondaryButton
          label="Create account"
          disabled={submitting}
          onPress={() => navigation.navigate('SignUp')}
        />
      </View>
      <Text style={styles.welcomeDisclaimer}>
        Semester demo with seeded fictional donors. BloodBridge never replaces
        hospital screening, blood typing and cross-matching.
      </Text>
    </FormScroller>
  );
}

export function SignInScreen({ navigation }: RootScreenProps<'SignIn'>) {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  const { signIn, signInDemo } = useAppActions();
  const [email, setEmail] = useState('demo@bloodbridge.local');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const submit = () => {
    if (submitting) {
      return;
    }
    const found = validateAuthInput({ email, password });
    setErrors(found);
    if (Object.keys(found).length === 0) {
      setSubmitting(true);
      if (!signIn(email).ok) {
        setSubmitting(false);
        Alert.alert(
          'Sign-in unavailable',
          'Simulated accounts are disabled in this build.',
        );
      }
    }
  };
  const continueDemo = () => {
    if (submitting) {
      return;
    }
    setSubmitting(true);
    if (!signInDemo().ok) {
      setSubmitting(false);
      Alert.alert(
        'Demo sign-in unavailable',
        'Simulated accounts are disabled in this build.',
      );
    }
  };

  return (
    <FormScroller
      contentContainerStyle={styles.formPage}
      keyboardShouldPersistTaps="handled"
    >
      <Text accessibilityRole="header" style={styles.formTitle}>
        Sign in
      </Text>
      <Text style={styles.formSubtitle}>
        Demo authentication only — no account is checked on a server and your
        password is never stored on this device.
      </Text>
      <Field
        label="Email"
        value={email}
        maxLength={254}
        onChangeText={setEmail}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        placeholder="you@example.com"
      />
      <Field
        label="Password"
        value={password}
        maxLength={128}
        onChangeText={setPassword}
        error={errors.password}
        secureTextEntry
        autoComplete="password"
        placeholder="At least 6 characters (demo)"
      />
      <PrimaryButton
        label="Sign in to BloodBridge"
        onPress={submit}
        disabled={submitting}
        loading={submitting}
      />
      <View style={layout.spacer12} />
      <SecondaryButton
        label="Use demo requester instead"
        disabled={submitting}
        onPress={continueDemo}
      />
      <View style={layout.spacer12} />
      <SecondaryButton
        label="Create a new account"
        disabled={submitting}
        onPress={() => navigation.navigate('SignUp')}
      />
    </FormScroller>
  );
}

export function SignUpScreen({ navigation }: RootScreenProps<'SignUp'>) {
  const styles = useThemedStyles(makeStyles);
  const layout = useLayout();
  const { signUp } = useAppActions();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  // BB-039: no leading defaults — role, blood group, availability and
  // last-donation status are explicit choices; donor fields only appear
  // for donor/both roles.
  const [role, setRole] = useState<Role | null>(null);
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | null>(null);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [lastDonationMode, setLastDonationMode] =
    useState<LastDonationMode | null>(null);
  const [lastDonationDate, setLastDonationDate] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const clearError = (key: string) =>
    setErrors(prev => {
      if (!prev[key]) {
        return prev;
      }
      const next = { ...prev };
      delete next[key];
      return next;
    });

  const isDonor = role === 'donor' || role === 'both';
  const eligibilityHint = (() => {
    if (!isDonor || !lastDonationMode) {
      return undefined;
    }
    if (lastDonationMode === 'never') {
      return 'First-time donor: eligible now, subject to hospital screening.';
    }
    if (validateLastDonationDate(lastDonationDate, new Date())) {
      return undefined;
    }
    const eligible = isEligible(lastDonationDate, 90, new Date());
    const next = nextEligibleDate(lastDonationDate, 90);
    return eligible
      ? 'Eligible now under the 90-day demo cooldown, subject to hospital screening.'
      : `In cooldown under the 90-day demo rule; eligible again ${
          next ?? ''
        }. You can still join — matching will wait.`;
  })();

  const submit = () => {
    if (submitting) {
      return;
    }
    const found = validateAuthInput({
      email,
      password,
      name,
      phone,
      role: role ?? undefined,
    });
    Object.assign(
      found,
      validateSignUpChoices(
        { role, bloodGroup, availability, lastDonationMode, lastDonationDate },
        new Date(),
      ),
    );
    if (!area.trim()) {
      found.area = 'Area is required.';
    }
    if (!city.trim()) {
      found.city = 'City is required.';
    }
    setErrors(found);
    if (Object.keys(found).length === 0 && role) {
      setSubmitting(true);
      const result = signUp({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role,
        bloodGroup: isDonor ? bloodGroup : null,
        city: city.trim(),
        area: area.trim(),
        availability: availability ?? 'unavailable',
        lastDonationDate:
          isDonor && lastDonationMode === 'date'
            ? lastDonationDate.trim()
            : null,
      });
      if (!result.ok) {
        setSubmitting(false);
        Alert.alert(
          'Sign-up unavailable',
          result.reason === 'non_demo'
            ? 'Simulated accounts are disabled in this build.'
            : 'Choose your blood group explicitly before creating a donor account.',
        );
      }
    }
  };

  return (
    <FormScroller
      contentContainerStyle={styles.formPage}
      keyboardShouldPersistTaps="handled"
    >
      <Text accessibilityRole="header" style={styles.formTitle}>
        Create account
      </Text>
      <Text style={styles.formSubtitle}>
        Local demo account. Your password is validated for the form only and is
        never saved.
      </Text>
      <Field
        label="Full name"
        value={name}
        maxLength={80}
        onChangeText={v => {
          setName(v);
          clearError('name');
        }}
        error={errors.name}
        autoComplete="name"
        placeholder="Your name"
      />
      <Field
        label="Email"
        value={email}
        maxLength={254}
        onChangeText={v => {
          setEmail(v);
          clearError('email');
        }}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        placeholder="you@example.com"
      />
      <ChipRow
        label="I am joining as"
        value={role}
        onChange={v => {
          setRole(v);
          clearError('role');
        }}
        error={errors.role}
        options={[
          { value: 'both', label: 'Donor & requester' },
          { value: 'donor', label: 'Donor' },
          { value: 'requester', label: 'Requester' },
        ]}
      />
      {role ? (
        <Field
          label={
            role === 'requester'
              ? 'Mobile number (optional for requesters)'
              : 'Mobile number (required for donors)'
          }
          value={phone}
          maxLength={20}
          onChangeText={v => {
            setPhone(v);
            clearError('phone');
          }}
          error={errors.phone}
          keyboardType="phone-pad"
          autoComplete="tel"
          placeholder="0300-0000000"
        />
      ) : null}
      {isDonor ? (
        <>
          <ChipRow
            label="My blood group"
            value={bloodGroup}
            onChange={v => {
              setBloodGroup(v);
              clearError('bloodGroup');
            }}
            error={errors.bloodGroup}
            hint="Choose explicitly — matching never guesses your group."
            options={BLOOD_GROUPS.map(g => ({ value: g, label: g }))}
          />
          <ChipRow
            label="Availability"
            value={availability}
            onChange={v => {
              setAvailability(v);
              clearError('availability');
            }}
            error={errors.availability}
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
            onChange={v => {
              setLastDonationMode(v);
              clearError('lastDonation');
            }}
            error={
              lastDonationMode === 'never' ? errors.lastDonation : undefined
            }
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
              onChangeText={v => {
                setLastDonationDate(v);
                clearError('lastDonation');
              }}
              error={errors.lastDonation}
              hint={eligibilityHint}
              placeholder="2026-06-01"
              keyboardType="numbers-and-punctuation"
            />
          ) : eligibilityHint ? (
            <Text style={styles.eligibilityHint}>{eligibilityHint}</Text>
          ) : null}
        </>
      ) : null}
      <Field
        label="City"
        value={city}
        maxLength={60}
        onChangeText={v => {
          setCity(v);
          clearError('city');
        }}
        error={errors.city}
        placeholder="e.g. Lahore"
      />
      <Field
        label="Area"
        value={area}
        maxLength={60}
        onChangeText={v => {
          setArea(v);
          clearError('area');
        }}
        error={errors.area}
        placeholder="e.g. Johar Town"
      />
      <Field
        label="Password"
        value={password}
        maxLength={128}
        onChangeText={v => {
          setPassword(v);
          clearError('password');
        }}
        error={errors.password}
        secureTextEntry
        autoComplete="new-password"
        placeholder="At least 6 characters (demo)"
      />
      <InfoBanner
        title="Privacy promise"
        body="Your phone number is never shown publicly. It is revealed to a requester only after you accept their request, and hidden again when that request closes."
      />
      <PrimaryButton
        label="Create demo account"
        onPress={submit}
        disabled={submitting}
        loading={submitting}
      />
      <View style={layout.spacer12} />
      <SecondaryButton
        label="Already have an account? Sign in"
        disabled={submitting}
        onPress={() => navigation.navigate('SignIn')}
      />
    </FormScroller>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
  welcome: { padding: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  welcomeEyebrow: {
    ...type.eyebrow,
    color: colors.onDark,
    marginTop: spacing.lg,
  },
  welcomeTitle: {
    fontSize: fontSize.welcome,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: -1,
    marginTop: spacing.xs,
  },
  welcomeBody: {
    fontSize: fontSize.xxl,
    lineHeight: 27,
    color: colors.onDarkMuted,
    marginTop: spacing.sm,
  },
  welcomePoints: { marginTop: spacing.lg, gap: spacing.sm },
  welcomePoint: {
    fontSize: fontSize.lg,
    lineHeight: 23,
    color: colors.white,
    fontWeight: '600',
  },
  welcomeDisclaimer: {
    ...type.small,
    color: colors.onDarkFaint,
    marginTop: spacing.lg,
  },
  formPage: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    backgroundColor: colors.paper,
    flexGrow: 1,
  },
  formTitle: { ...type.display, color: colors.ink },
  eligibilityHint: {
    ...type.small,
    color: colors.muted,
    marginBottom: spacing.md,
  },
  formSubtitle: {
    ...type.body,
    color: colors.muted,
    marginVertical: spacing.md,
  },
  });
}
