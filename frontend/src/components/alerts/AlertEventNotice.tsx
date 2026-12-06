import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../../constants/theme';
import type { AlertEventRecord } from '../../types/alerts';
import { DEMO_STRATEGY_LABEL } from '../../types/signals';

interface AlertEventNoticeProps {
  event: AlertEventRecord | null;
  notice?: string | null;
}

export function AlertEventNotice({ event, notice }: AlertEventNoticeProps) {
  if (!event && !notice) {
    return null;
  }

  return (
    <View style={styles.root} pointerEvents="none">
      {event ? (
        <>
          <Text style={styles.title}>
            {event.signal.side.toUpperCase()} · BTC/USDT · {event.signal.timeframe}
          </Text>
          <Text style={styles.body}>
            {event.signal.signalPrice} · {DEMO_STRATEGY_LABEL} · D
            {statusLetter(event.delivery.discord)} W
            {statusLetter(event.delivery.webhook)} E
            {statusLetter(event.delivery.email)}
          </Text>
        </>
      ) : (
        <Text style={styles.title}>{notice}</Text>
      )}
    </View>
  );
}

function statusLetter(status: string): string {
  switch (status) {
    case 'success':
      return '✓';
    case 'failed':
      return '×';
    case 'unavailable':
      return '?';
    case 'skipped':
      return '-';
    default:
      return '~';
  }
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    top: spacing.sm,
    borderRadius: radii.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.accentGreenBorder,
    backgroundColor: colors.backgroundPanel,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    gap: 1,
  },
  title: {
    ...typography.micro,
    color: colors.accentGreen,
    fontWeight: '700',
  },
  body: {
    ...typography.micro,
    color: colors.textSecondary,
  },
});
