import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fontSize, spacing, type Palette } from '../theme';
import { useThemedStyles } from '../useThemeColors';
import { BrandMark, PrimaryButton, SecondaryButton } from './ui';
import { errorName, logger } from '../observability/logger';

interface Props {
  children: React.ReactNode;
  /**
   * Clears persisted demo state and remounts the app (wired in App.tsx).
   * Rejecting keeps the recovery screen up with an explanation.
   */
  onResetDemo: () => Promise<void>;
}

interface State {
  hasError: boolean;
  resetting: boolean;
  resetFailed: boolean;
}

/**
 * Top-level error boundary (BB-009): a render throw anywhere below shows
 * this recovery screen instead of white-screening the app. Only the
 * error name is logged — messages/stacks can embed user data.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, resetting: false, resetFailed: false };

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true, resetFailed: false };
  }

  componentDidCatch(error: unknown): void {
    logger.error('render_error', { errorName: errorName(error) });
  }

  private handleRetry = (): void => {
    logger.info('error_boundary_retry');
    this.setState({ hasError: false, resetFailed: false });
  };

  private handleResetDemo = async (): Promise<void> => {
    if (this.state.resetting) {
      return;
    }
    this.setState({ resetting: true, resetFailed: false });
    try {
      await this.props.onResetDemo();
      logger.info('demo_reset', { source: 'error_boundary' });
      this.setState({ hasError: false, resetting: false });
    } catch (error) {
      logger.error('demo_reset_failed', { errorName: errorName(error) });
      this.setState({ resetting: false, resetFailed: true });
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <ErrorRecovery
        resetting={this.state.resetting}
        resetFailed={this.state.resetFailed}
        onResetDemo={() => {
          this.handleResetDemo();
        }}
        onRetry={this.handleRetry}
      />
    );
  }
}

/** Themed recovery screen (RD-013): hooks live here, not in the class. */
function ErrorRecovery({
  resetting,
  resetFailed,
  onResetDemo,
  onRetry,
}: {
  resetting: boolean;
  resetFailed: boolean;
  onResetDemo: () => void;
  onRetry: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.screen} accessibilityRole="alert">
      <BrandMark size={72} />
      <Text style={styles.title}>Something went wrong</Text>
      <Text style={styles.body}>
        BloodBridge hit an unexpected error. This build holds demo data only,
        so resetting it is safe — seeded demo donors will be restored and you
        will be signed out.
      </Text>
      {resetFailed ? (
        <Text style={styles.resetFailed} accessibilityLiveRegion="polite">
          The reset did not complete. Please try again, or clear the app
          storage from system settings.
        </Text>
      ) : null}
      <View style={styles.actions}>
        <PrimaryButton
          label="Reset demo data"
          loading={resetting}
          onPress={onResetDemo}
        />
        <SecondaryButton
          label="Try again"
          disabled={resetting}
          onPress={onRetry}
        />
      </View>
    </View>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  title: {
    fontSize: fontSize.kpi,
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'center',
  },
  body: {
    fontSize: fontSize.lg,
    lineHeight: 24,
    color: colors.muted,
    textAlign: 'center',
  },
  resetFailed: {
    fontSize: fontSize.base,
    lineHeight: 22,
    color: colors.danger,
    fontWeight: '700',
    textAlign: 'center',
  },
  actions: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  });
}
