import { StyleSheet, View } from 'react-native';

import { PRIMARY_CHART_TIMEFRAMES, TIMEFRAME_LABELS } from '../../constants/market';
import { colors, spacing } from '../../constants/theme';
import type { ChartTimeframe } from '../../types/chart';
import type { Timeframe } from '../../types/market';
import { CompactDropdown } from '../common/CompactDropdown';

interface TimeframeSelectorProps {
  selected: Timeframe;
  onSelect: (timeframe: ChartTimeframe) => void;
  compact?: boolean;
}

const OPTIONS = PRIMARY_CHART_TIMEFRAMES.map((timeframe) => ({
  value: timeframe,
  label: TIMEFRAME_LABELS[timeframe],
}));

export function TimeframeSelector({
  selected,
  onSelect,
}: TimeframeSelectorProps) {
  const value: ChartTimeframe = (
    PRIMARY_CHART_TIMEFRAMES as readonly string[]
  ).includes(selected)
    ? (selected as ChartTimeframe)
    : PRIMARY_CHART_TIMEFRAMES[0];

  return (
    <View style={styles.root}>
      <CompactDropdown
        value={value}
        options={OPTIONS}
        onChange={onSelect}
        accessibilityLabel="Chart timeframe"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: spacing.sm,
    paddingBottom: 4,
    backgroundColor: colors.backgroundMain,
  },
});
