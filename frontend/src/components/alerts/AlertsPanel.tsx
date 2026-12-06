import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';

import {
  colors,
  iconSizes,
  radii,
  shadows,
  spacing,
  typography,
} from '../../constants/theme';
import type { useAlerts } from '../../hooks/useAlerts';
import { DEMO_STRATEGY_DISCLOSURE } from '../../types/signals';
import { AlertsTabs } from './AlertsTabs';
import { AllAlertsTab } from './AllAlertsTab';
import { DestinationsTab } from './DestinationsTab';
import { DiscardChangesDialog } from './DiscardChangesDialog';
import { ThisChartTab } from './ThisChartTab';

type AlertsApi = ReturnType<typeof useAlerts>;

export function AlertsPanel({ alerts }: { alerts: AlertsApi }) {
  const insets = useSafeAreaInsets();

  return (
    <>
      <Modal
        transparent
        visible={alerts.panelOpen}
        animationType="fade"
        onRequestClose={alerts.requestClosePanel}
      >
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable style={styles.dismissArea} onPress={alerts.requestClosePanel} />
          <View
            style={[
              styles.panel,
              {
                marginTop: insets.top + 48,
                marginBottom: Math.max(insets.bottom, spacing.sm),
              },
            ]}
          >
            <View style={styles.header}>
              <View style={styles.headerText}>
                <View style={styles.titleRow}>
                  <View style={styles.statusDot} />
                  <Text style={styles.title} numberOfLines={2}>
                    Alert: GainzAlgo V2 Alpha on BTC/USDT
                  </Text>
                </View>
                <Text style={styles.disclosure} numberOfLines={2}>
                  {DEMO_STRATEGY_DISCLOSURE}
                </Text>
              </View>
              <Pressable
                onPress={alerts.requestClosePanel}
                accessibilityRole="button"
                accessibilityLabel="Close alerts"
                hitSlop={8}
                style={styles.close}
              >
                <X color={colors.textSecondary} size={iconSizes.md} />
              </Pressable>
            </View>

            <AlertsTabs
              active={alerts.activeTab}
              onChange={alerts.setActiveTab}
            />

            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              bounces={false}
            >
              {alerts.activeTab === 'this-chart' ? (
                <ThisChartTab
                  rule={alerts.draftRule}
                  hasEmail={alerts.hasEmail}
                  hasDiscord={alerts.hasDiscord}
                  hasWebhook={alerts.hasWebhook}
                  onChangeTimeframe={alerts.setDraftTimeframe}
                  onChangeSide={alerts.setDraftSide}
                  onChangeChannel={alerts.setDraftChannel}
                  onOpenDestinations={() => alerts.setActiveTab('destinations')}
                  onOpenAllAlerts={() => alerts.setActiveTab('all-alerts')}
                />
              ) : null}

              {alerts.activeTab === 'all-alerts' ? (
                <AllAlertsTab
                  rule={alerts.draftRule}
                  dirty={alerts.dirty}
                  saving={alerts.saving}
                  hasEmail={alerts.hasEmail}
                  hasDiscord={alerts.hasDiscord}
                  hasWebhook={alerts.hasWebhook}
                  onEnsureRule={() =>
                    alerts.ensureDraftRule(
                      alerts.draftRule?.timeframe ?? '15m',
                    )
                  }
                  onRemoveRule={alerts.removeDraftRule}
                  onChangeTimeframe={alerts.setDraftTimeframe}
                  onChangeSide={alerts.setDraftSide}
                  onChangeChannel={alerts.setDraftChannel}
                  onSave={() => {
                    void alerts.saveDraft();
                  }}
                  onDiscard={alerts.openDiscard}
                />
              ) : null}

              {alerts.activeTab === 'destinations' ? (
                <DestinationsTab
                  emailConfig={alerts.draft.email}
                  emailAddress={alerts.draft.email?.address ?? ''}
                  destinations={alerts.draft.destinations}
                  onChangeEmail={alerts.setDraftEmail}
                  onBeginEmailEdit={alerts.beginEmailEdit}
                  onRequestConfirmation={alerts.requestConfirmation}
                  onSendTestEmail={alerts.sendTestEmail}
                  onRemoveEmail={alerts.removeEmailDestination}
                  onRefreshEmailStatus={async () => {
                    await alerts.syncEmailStatus();
                  }}
                  onAddDestination={alerts.addDestinationValidated}
                  onRemoveDestination={(id) => {
                    void alerts.removeDestination(id);
                  }}
                  onTestDestination={alerts.sendTestDestination}
                />
              ) : null}

              {alerts.error ? (
                <Text style={styles.error}>{alerts.error}</Text>
              ) : null}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <DiscardChangesDialog
        visible={alerts.discardOpen}
        onDiscard={alerts.discardDraft}
        onKeepEditing={alerts.keepEditing}
      />
      <DiscardChangesDialog
        visible={alerts.closeConfirmOpen}
        title="Close with unsaved changes?"
        onDiscard={() => {
          alerts.discardDraft();
          alerts.forceClosePanel();
        }}
        onKeepEditing={alerts.keepEditing}
      />
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-start',
    paddingHorizontal: spacing.sm,
  },
  dismissArea: {
    ...StyleSheet.absoluteFill,
  },
  panel: {
    maxHeight: '86%',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.accentGreenBorder,
    backgroundColor: colors.backgroundPanel,
    padding: spacing.sm,
    gap: spacing.sm,
    ...shadows.panelGlow,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  headerText: { flex: 1, minWidth: 0, gap: 2 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 99,
    backgroundColor: colors.accentGreen,
  },
  title: {
    ...typography.label,
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  disclosure: {
    ...typography.micro,
    color: colors.textSecondary,
    paddingLeft: 12,
  },
  close: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flexGrow: 0 },
  scrollContent: {
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  error: {
    ...typography.caption,
    color: colors.candleBearish,
  },
});
