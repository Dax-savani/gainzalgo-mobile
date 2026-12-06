import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  colors,
  radii,
  shadows,
  spacing,
  typography,
} from '../../constants/theme';
import type { AlertsTabId } from '../../types/alerts';

const TABS: Array<{ id: AlertsTabId; label: string }> = [
  { id: 'this-chart', label: 'This chart' },
  { id: 'all-alerts', label: 'All alerts' },
  { id: 'destinations', label: 'Destinations' },
];

interface AlertsTabsProps {
  active: AlertsTabId;
  onChange: (tab: AlertsTabId) => void;
}

export function AlertsTabs({ active, onChange }: AlertsTabsProps) {
  return (
    <View style={styles.root}>
      {TABS.map((tab) => {
        const selected = tab.id === active;
        return (
          <Pressable
            key={tab.id}
            style={[styles.tab, selected && styles.tabActive]}
            onPress={() => onChange(tab.id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={tab.label}
          >
            <Text style={[styles.label, selected && styles.labelActive]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    gap: 4,
    padding: 3,
    borderRadius: radii.sm,
    backgroundColor: colors.backgroundMain,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: radii.xs,
    backgroundColor: colors.backgroundPanel,
  },
  tabActive: {
    backgroundColor: colors.accentGreen,
    ...shadows.accentGlow,
  },
  label: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
    fontSize: 11,
  },
  labelActive: {
    color: colors.textOnAccent,
    fontWeight: '700',
  },
});
