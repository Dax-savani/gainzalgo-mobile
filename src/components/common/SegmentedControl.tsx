import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  colors,
  controlHeights,
  radii,
  spacing,
  typography,
} from '../../constants/theme';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  options: Array<SegmentOption<T>>;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  return (
    <View
      style={styles.root}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            style={[styles.item, active && styles.itemActive]}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.label}
          >
            <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
              {option.label}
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
    borderRadius: radii.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundMain,
    overflow: 'hidden',
  },
  item: {
    flex: 1,
    minHeight: controlHeights.compact,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    paddingVertical: 6,
    backgroundColor: colors.backgroundInput,
  },
  itemActive: {
    backgroundColor: colors.accentGreen,
  },
  label: {
    ...typography.micro,
    color: colors.textSecondary,
    fontWeight: '600',
    fontSize: 10,
  },
  labelActive: {
    color: colors.textOnAccent,
    fontWeight: '700',
  },
});
