import { StyleSheet, Text, View } from 'react-native';

import {
  colors,
  radii,
  shadows,
  typography,
} from '../../constants/theme';

interface StatusBadgeProps {
  label?: string;
}

export function StatusBadge({ label = 'GainzAlgo V2 Alpha' }: StatusBadgeProps) {
  return (
    <View style={styles.badge} accessibilityRole="text">
      <View style={styles.statusDot} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.accentGreenBorder,
    backgroundColor: colors.backgroundPanel,
    ...shadows.accentGlow,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.accentGreen,
  },
  label: {
    ...typography.badge,
    color: colors.textPrimary,
  },
});
