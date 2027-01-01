import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, type } from '../theme';
import {
  BrandMark,
  ChipRow,
  Field,
  InfoBanner,
  PrimaryButton,
  SecondaryButton,
} from '../components/ui';
import { useApp } from '../state/AppContext';
import { validateAuthInput } from '../domain/lifecycle';
import { BLOOD_GROUPS } from '../domain/matching';
import type { BloodGroup, Role } from '../domain/types';

type NavProps = { navigation: any };

export function WelcomeScreen({ navigation }: NavProps) {
  const insets = useSafeAreaInsets();
  const { signInDemo } = useApp();
  return (
    <ScrollView
      contentContainerStyle={[styles.welcome, { paddingTop: insets.top + 36 }]}
      style={{ backgroundColor: colors.primaryDark }}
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
      <View style={{ gap: 12, marginTop: spacing.lg }}>
        <PrimaryButton
          label="Continue as demo requester"
          onPress={signInDemo}
          tone="dark"
        />
        <SecondaryButton
          label="Sign in"
          onPress={() => navigation.navigate('SignIn')}
        />
        <SecondaryButton
          label="Create account"
          onPress={() => navigation.navigate('SignUp')}
        />
      </View>
      <Text style={styles.welcomeDisclaimer}>
        Semester demo with seeded fictional donors. BloodBridge never replaces
        hospital screening, blood typing and cross-matching.
      </Text>
    </ScrollView>
  );
}

export function SignInScreen({ navigation }: NavProps) {
  const { signIn, signInDemo } = useApp();
  const [email, setEmail] = useState('demo@bloodbridge.local');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = () => {
    const found = validateAuthInput({ email, password });
    setErrors(found);
    if (Object.keys(found).length === 0) {
      signIn(email);
    }
  };

  return (
    <ScrollView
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
        onChangeText={setPassword}
        error={errors.password}
        secureTextEntry
        autoComplete="password"
        placeholder="At least 6 characters (demo)"
      />
      <PrimaryButton label="Sign in to BloodBridge" onPress={submit} />
      <View style={{ height: 12 }} />
      <SecondaryButton
        label="Use demo requester instead"
        onPress={signInDemo}
      />
      <View style={{ height: 12 }} />
      <SecondaryButton
        label="Create a new account"
        onPress={() => navigation.navigate('SignUp')}
      />
    </ScrollView>
  );
}

export function SignUpScreen({ navigation }: NavProps) {
  const { signUp } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('both');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('B+');
  const [city, setCity] = useState('Lahore');
  const [area, setArea] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = () => {
    const found = validateAuthInput({ email, password, name, phone });
    if (!area.trim()) {
      found.area = 'Area is required.';
    }
    if (!city.trim()) {
      found.city = 'City is required.';
    }
    setErrors(found);
    if (Object.keys(found).length === 0) {
      signUp({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role,
        bloodGroup,
        city: city.trim(),
        area: area.trim(),
      });
    }
  };

  return (
    <ScrollView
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
        onChangeText={setName}
        error={errors.name}
        autoComplete="name"
        placeholder="Your name"
      />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        placeholder="you@example.com"
      />
      <Field
        label="Mobile number"
        value={phone}
        onChangeText={setPhone}
        error={errors.phone}
        keyboardType="phone-pad"
        placeholder="0300-0000000"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        secureTextEntry
        placeholder="At least 6 characters (demo)"
      />
      <ChipRow
        label="I am joining as"
        value={role}
        onChange={setRole}
        options={[
          { value: 'both', label: 'Donor & requester' },
          { value: 'donor', label: 'Donor' },
          { value: 'requester', label: 'Requester' },
        ]}
      />
      <ChipRow
        label="My blood group"
        value={bloodGroup}
        onChange={setBloodGroup}
        options={BLOOD_GROUPS.map(g => ({ value: g, label: g }))}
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
        placeholder="e.g. Johar Town"
      />
      <InfoBanner
        title="Privacy promise"
        body="Your phone number is never shown publicly. It is revealed to a requester only after you accept their request."
      />
      <PrimaryButton label="Create demo account" onPress={submit} />
      <View style={{ height: 12 }} />
      <SecondaryButton
        label="Already have an account? Sign in"
        onPress={() => navigation.navigate('SignIn')}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  welcome: { padding: spacing.lg, paddingBottom: 44, flexGrow: 1 },
  welcomeEyebrow: { ...type.eyebrow, color: '#F3C6CC', marginTop: 26 },
  welcomeTitle: {
    fontSize: 46,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: -1,
    marginTop: 6,
  },
  welcomeBody: {
    fontSize: 18,
    lineHeight: 27,
    color: '#F7E3E6',
    marginTop: 12,
  },
  welcomePoints: { marginTop: spacing.lg, gap: 10 },
  welcomePoint: {
    fontSize: 16,
    lineHeight: 23,
    color: colors.white,
    fontWeight: '600',
  },
  welcomeDisclaimer: { ...type.small, color: '#E9B9C0', marginTop: spacing.lg },
  formPage: {
    padding: spacing.lg,
    paddingBottom: 44,
    backgroundColor: colors.paper,
    flexGrow: 1,
  },
  formTitle: { ...type.display, color: colors.ink },
  formSubtitle: {
    ...type.body,
    color: colors.muted,
    marginVertical: spacing.md,
  },
});
