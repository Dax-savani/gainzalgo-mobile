import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ChevronDown } from 'lucide-react-native';

import {
  colors,
  controlHeights,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../../constants/theme';

export interface CompactDropdownOption<T extends string> {
  value: T;
  label: string;
}

interface CompactDropdownProps<T extends string> {
  value: T;
  options: Array<CompactDropdownOption<T>>;
  onChange: (value: T) => void;
  accessibilityLabel: string;
  placeholder?: string;
  disabled?: boolean;
  fullWidth?: boolean;
}

export function CompactDropdown<T extends string>({
  value,
  options,
  onChange,
  accessibilityLabel,
  placeholder,
  disabled = false,
  fullWidth = true,
}: CompactDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <>
      <Pressable
        style={[
          styles.trigger,
          fullWidth && styles.triggerFull,
          disabled && styles.triggerDisabled,
        ]}
        disabled={disabled}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled, expanded: open }}
      >
        <Text style={styles.triggerText} numberOfLines={1}>
          {selected?.label ?? placeholder ?? value}
        </Text>
        <ChevronDown color={colors.textSecondary} size={iconSizes.sm} />
      </Pressable>

      <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View style={styles.menu}>
            <ScrollView bounces={false} style={styles.list}>
              {options.map((option) => {
                const active = option.value === value;
                return (
                  <Pressable
                    key={option.value}
                    style={[styles.item, active && styles.itemActive]}
                    onPress={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.itemText, active && styles.itemTextActive]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    minHeight: controlHeights.standard,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundInput,
  },
  triggerFull: {
    width: '100%',
  },
  triggerDisabled: {
    opacity: 0.45,
  },
  triggerText: {
    ...typography.caption,
    color: colors.textPrimary,
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlayStrong,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  menu: {
    maxHeight: '55%',
    borderRadius: radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundPanel,
    overflow: 'hidden',
  },
  list: {
    maxHeight: 280,
  },
  item: {
    minHeight: controlHeights.touch,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderSubtle,
  },
  itemActive: {
    backgroundColor: colors.accentGreenMuted,
  },
  itemText: {
    ...typography.label,
    color: colors.textSecondary,
  },
  itemTextActive: {
    color: colors.accentGreen,
    fontWeight: '700',
  },
});
