import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ChevronRight,
  ChevronsRight,
  CircleHelp,
  Eye,
  EyeOff,
  Gauge,
  Pause,
  Play,
  Scissors,
  Timer,
  X,
} from 'lucide-react-native';

import {
  colors,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../../constants/theme';
import type { Timeframe } from '../../types/market';
import type {
  ReplayDataMode,
  ReplayIntervalId,
  ReplaySpeed,
  ReplayStatus,
} from '../../types/replay';
import { ReplayHelp } from './ReplayHelp';
import { ReplayIntervalSelector } from './ReplayIntervalSelector';
import { ReplaySpeedSelector } from './ReplaySpeedSelector';

interface ReplayToolbarProps {
  status: ReplayStatus;
  timeframe: Timeframe;
  speed: ReplaySpeed;
  intervalId: ReplayIntervalId;
  dataMode: ReplayDataMode;
  progressCurrent: number;
  progressTotal: number;
  progressLoadedOnly?: boolean;
  toolbarVisible: boolean;
  canAdvance: boolean;
  onReselect: () => void;
  onTogglePlayPause: () => void;
  onStep: () => void;
  onSkip: () => void;
  onChangeSpeed: (speed: ReplaySpeed) => void;
  onChangeInterval: (intervalId: ReplayIntervalId) => void;
  onToggleToolbar: () => void;
  onExit: () => void;
}

export function ReplayToolbar({
  status,
  timeframe,
  speed,
  intervalId,
  dataMode,
  progressCurrent,
  progressTotal,
  progressLoadedOnly = false,
  toolbarVisible,
  canAdvance,
  onReselect,
  onTogglePlayPause,
  onStep,
  onSkip,
  onChangeSpeed,
  onChangeInterval,
  onToggleToolbar,
  onExit,
}: ReplayToolbarProps) {
  const insets = useSafeAreaInsets();
  const [speedOpen, setSpeedOpen] = useState(false);
  const [intervalOpen, setIntervalOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const playing = status === 'playing';
  const controlsDisabled = status === 'loading';
  const progressLabel = progressLoadedOnly
    ? `${progressCurrent} / ${progressTotal}*`
    : `${progressCurrent} / ${progressTotal}`;

  if (!toolbarVisible) {
    return (
      <View
        style={[
          styles.hiddenWrap,
          { bottom: Math.max(insets.bottom, spacing.sm) + 8 },
        ]}
      >
        <Pressable
          onPress={onToggleToolbar}
          style={styles.showButton}
          accessibilityRole="button"
          accessibilityLabel="Show replay toolbar"
        >
          <Eye color={colors.accentGreen} size={iconSizes.sm} strokeWidth={2} />
          <Text style={styles.showText}>Show</Text>
        </Pressable>
        <Pressable
          onPress={onExit}
          style={styles.showButton}
          accessibilityRole="button"
          accessibilityLabel="Exit replay"
        >
          <X color={colors.textSecondary} size={iconSizes.sm} strokeWidth={2} />
          <Text style={styles.exitText}>Exit</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <>
      <View
        style={[
          styles.root,
          { bottom: Math.max(insets.bottom, spacing.sm) + 52 },
        ]}
        accessibilityRole="summary"
        accessibilityLabel="Replay toolbar"
      >
        <View style={styles.row}>
          <IconButton
            label="Select another starting candle"
            onPress={onReselect}
            disabled={controlsDisabled}
          >
            <Scissors color={colors.textSecondary} size={iconSizes.sm} />
          </IconButton>
          <IconButton
            label={playing ? 'Pause replay' : 'Play replay'}
            onPress={onTogglePlayPause}
            disabled={controlsDisabled}
            active={playing}
          >
            {playing ? (
              <Pause color={colors.accentGreen} size={iconSizes.sm} />
            ) : (
              <Play color={colors.textSecondary} size={iconSizes.sm} />
            )}
          </IconButton>
          <IconButton
            label="Step forward"
            onPress={onStep}
            disabled={controlsDisabled || !canAdvance}
          >
            <ChevronRight color={colors.textSecondary} size={iconSizes.sm} />
          </IconButton>
          <IconButton
            label="Skip forward"
            onPress={onSkip}
            disabled={controlsDisabled || !canAdvance}
          >
            <ChevronsRight color={colors.textSecondary} size={iconSizes.sm} />
          </IconButton>
          <IconButton
            label="Playback speed"
            onPress={() => setSpeedOpen(true)}
            disabled={controlsDisabled}
          >
            <Gauge color={colors.textSecondary} size={iconSizes.sm} />
          </IconButton>
          <Text style={styles.speedLabel}>{speed}x</Text>
          <IconButton
            label="Replay interval"
            onPress={() => setIntervalOpen(true)}
            disabled={controlsDisabled}
          >
            <Timer color={colors.textSecondary} size={iconSizes.sm} />
          </IconButton>
          <Text style={styles.intervalLabel}>{intervalId}</Text>
          <IconButton label="Replay help" onPress={() => setHelpOpen(true)}>
            <CircleHelp color={colors.textSecondary} size={iconSizes.sm} />
          </IconButton>
          <Text
            style={styles.progress}
            accessibilityLabel={
              progressLoadedOnly
                ? 'Replay progress for loaded aggregate trades'
                : 'Replay progress'
            }
          >
            {progressLabel}
          </Text>
          <IconButton label="Hide replay toolbar" onPress={onToggleToolbar}>
            <EyeOff color={colors.textSecondary} size={iconSizes.sm} />
          </IconButton>
          <IconButton label="Exit replay" onPress={onExit}>
            <X color={colors.textSecondary} size={iconSizes.sm} />
          </IconButton>
        </View>
        {status === 'loading' || status === 'completed' ? (
          <Text style={styles.modeLine}>
            {dataMode === 'aggregate-trade' ? 'Trades' : 'Candles'}
            {status === 'loading' ? ' · loading' : ' · completed'}
          </Text>
        ) : null}
      </View>

      <ReplaySpeedSelector
        visible={speedOpen}
        selected={speed}
        onSelect={onChangeSpeed}
        onClose={() => setSpeedOpen(false)}
      />
      <ReplayIntervalSelector
        visible={intervalOpen}
        timeframe={timeframe}
        selected={intervalId}
        onSelect={onChangeInterval}
        onClose={() => setIntervalOpen(false)}
      />
      <ReplayHelp visible={helpOpen} onClose={() => setHelpOpen(false)} />
    </>
  );
}

function IconButton({
  label,
  onPress,
  children,
  disabled,
  active,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.iconButton,
        active && styles.iconButtonActive,
        disabled && styles.iconButtonDisabled,
      ]}
      hitSlop={4}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    borderRadius: radii.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundPanel,
    paddingHorizontal: 2,
    paddingTop: 1,
    paddingBottom: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 0,
  },
  iconButton: {
    width: 28,
    height: 28,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonActive: {
    backgroundColor: colors.accentGreenMuted,
  },
  iconButtonDisabled: {
    opacity: 0.35,
  },
  speedLabel: {
    ...typography.micro,
    color: colors.accentGreen,
    fontWeight: '700',
    minWidth: 20,
  },
  intervalLabel: {
    ...typography.micro,
    color: colors.textSecondary,
    marginRight: 2,
  },
  progress: {
    ...typography.micro,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
    flexGrow: 1,
    textAlign: 'center',
    fontWeight: '600',
    minWidth: 56,
  },
  modeLine: {
    ...typography.micro,
    color: colors.textSecondary,
    fontSize: 9,
    paddingHorizontal: 4,
  },
  hiddenWrap: {
    position: 'absolute',
    left: spacing.sm,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  showButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundPanel,
  },
  showText: {
    ...typography.caption,
    color: colors.accentGreen,
    fontWeight: '700',
    fontSize: 11,
  },
  exitText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
    fontSize: 11,
  },
});
