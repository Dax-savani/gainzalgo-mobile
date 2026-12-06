import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Info } from 'lucide-react-native';

import {
  colors,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../../constants/theme';
import type {
  DestinationKind,
  DestinationRecord,
  EmailDestinationConfig,
} from '../../types/alerts';
import { getEmailDeliveryStatus } from '../../services/alerts/emailDelivery';
import { isEmailApiConfigured } from '../../services/alerts/emailApiClient';
import { CompactDropdown } from '../common/CompactDropdown';

interface DestinationsTabProps {
  emailConfig: EmailDestinationConfig | null;
  emailAddress: string;
  destinations: DestinationRecord[];
  onChangeEmail: (value: string) => void;
  onBeginEmailEdit?: () => void;
  onRequestConfirmation: (email: string) => Promise<{ ok: boolean; message: string }>;
  onSendTestEmail: () => Promise<{ ok: boolean; message: string }>;
  onRemoveEmail: () => Promise<{ ok: boolean; message: string }>;
  onRefreshEmailStatus: () => Promise<void>;
  onAddDestination: (
    kind: DestinationKind,
    url: string,
  ) => Promise<{ ok: boolean; message: string }>;
  onRemoveDestination: (id: string) => void;
  onTestDestination: (id: string) => Promise<{ ok: boolean; message: string }>;
}

const KIND_OPTIONS: Array<{ value: DestinationKind; label: string }> = [
  { value: 'discord', label: 'Discord webhook' },
  { value: 'webhook', label: 'Webhook' },
];

export function DestinationsTab({
  emailConfig,
  emailAddress,
  destinations,
  onChangeEmail,
  onBeginEmailEdit,
  onRequestConfirmation,
  onSendTestEmail,
  onRemoveEmail,
  onRefreshEmailStatus,
  onAddDestination,
  onRemoveDestination,
  onTestDestination,
}: DestinationsTabProps) {
  const [kind, setKind] = useState<DestinationKind>('discord');
  const [url, setUrl] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Local controlled draft so live chart re-renders / remote status sync
  // cannot wipe keystrokes or reset cursor position.
  const [emailInput, setEmailInput] = useState(emailAddress);
  const [emailInputDirty, setEmailInputDirty] = useState(false);
  const [changeEmailMode, setChangeEmailMode] = useState(false);
  const emailInputRef = useRef(emailInput);
  emailInputRef.current = emailInput;

  useEffect(() => {
    if (emailInputDirty || changeEmailMode) {
      return;
    }
    setEmailInput(emailAddress);
  }, [emailAddress, emailInputDirty, changeEmailMode]);

  useEffect(() => {
    if (
      emailConfig?.verified &&
      emailConfig.address &&
      emailInputRef.current.trim().toLowerCase() ===
        emailConfig.address.trim().toLowerCase()
    ) {
      setChangeEmailMode(false);
      setEmailInputDirty(false);
      setEmailInput(emailConfig.address);
    }
  }, [emailConfig?.address, emailConfig?.verified]);

  const showEmailEditor = !emailConfig?.verified || changeEmailMode;
  const emailStatus = getEmailDeliveryStatus(emailInput, {
    configured: Boolean(emailConfig?.address || emailInput.trim()),
    email: emailConfig?.address ?? null,
    verified: Boolean(emailConfig?.verified) && !changeEmailMode,
    verifiedAt: emailConfig?.verifiedAt ?? null,
    awaitingVerification:
      Boolean(emailConfig?.awaitingVerification) && !changeEmailMode,
    pendingExpiresAt: null,
    serviceAvailable: isEmailApiConfigured(),
  });

  const handleEmailChange = (value: string) => {
    setEmailInputDirty(true);
    setEmailInput(value);
    onBeginEmailEdit?.();
    onChangeEmail(value);
  };

  return (
    <View style={styles.root}>
      <Text style={styles.heading}>Discord and webhook destinations</Text>
      <Text style={styles.body}>
        Matching signals can be delivered while the app is foregrounded.
        Providers may rate-limit delivery.
      </Text>

      <View style={styles.emailCard}>
        <View style={styles.emailHeader}>
          <Text style={styles.section}>Email</Text>
          <Info color={colors.accentGreen} size={iconSizes.sm} />
        </View>

        {emailStatus.phase === 'service_unavailable' ? (
          <Text style={styles.body}>{emailStatus.message}</Text>
        ) : null}

        {!showEmailEditor ? (
          <>
            <Text style={styles.verifiedLabel}>Verified</Text>
            <Text style={styles.verifiedEmail}>{emailConfig?.address}</Text>
            <View style={styles.emailActions}>
              <Pressable
                style={styles.secondaryButton}
                disabled={busy}
                onPress={async () => {
                  setBusy(true);
                  const result = await onSendTestEmail();
                  setMessage(result.message);
                  setBusy(false);
                }}
              >
                <Text style={styles.secondaryText}>Send test email</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  onBeginEmailEdit?.();
                  setChangeEmailMode(true);
                  setEmailInputDirty(true);
                  setEmailInput('');
                  onChangeEmail('');
                  setMessage('Enter a new address to re-verify.');
                }}
              >
                <Text style={styles.link}>Change email</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  setBusy(true);
                  const result = await onRemoveEmail();
                  setChangeEmailMode(false);
                  setEmailInputDirty(false);
                  setEmailInput('');
                  setMessage(result.message);
                  setBusy(false);
                }}
              >
                <Text style={styles.remove}>Remove</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <Text style={styles.meta}>Change alert email</Text>
            <TextInput
              style={styles.input}
              value={emailInput}
              onChangeText={handleEmailChange}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="alert@example.com"
              placeholderTextColor={colors.textSecondary}
              accessibilityLabel="Change alert email"
              editable={!busy}
            />
            <Pressable
              style={[
                styles.primaryButton,
                (!emailStatus.confirmationAvailable || busy) &&
                  styles.primaryDisabled,
              ]}
              disabled={!emailStatus.confirmationAvailable || busy}
              onPress={async () => {
                setBusy(true);
                const result = await onRequestConfirmation(emailInput);
                setMessage(result.message);
                if (result.ok) {
                  setEmailInputDirty(false);
                }
                setBusy(false);
              }}
              accessibilityRole="button"
              accessibilityLabel="Send confirmation link"
            >
              {busy ? (
                <ActivityIndicator color={colors.textOnAccent} />
              ) : (
                <Text style={styles.primaryText}>Send confirmation link</Text>
              )}
            </Pressable>
            <Pressable onPress={() => void onRefreshEmailStatus()}>
              <Text style={styles.link}>Check verification status</Text>
            </Pressable>
          </>
        )}

        <Text style={styles.status}>
          {!showEmailEditor && emailConfig?.verified
            ? 'Status: verified'
            : emailConfig?.awaitingVerification && !changeEmailMode
              ? 'Status: awaiting verification'
              : 'Status: unverified'}
        </Text>
      </View>

      <Text style={styles.section}>Destination type</Text>
      <CompactDropdown
        value={kind}
        options={KIND_OPTIONS}
        onChange={setKind}
        accessibilityLabel="Destination type"
      />

      <Text style={styles.meta}>
        {kind === 'discord' ? 'Discord webhook URL' : 'Webhook URL'}
      </Text>
      <TextInput
        style={styles.input}
        value={url}
        onChangeText={setUrl}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder={
          kind === 'discord'
            ? 'https://discord.com/api/webhooks/…'
            : 'https://example.com/hooks/…'
        }
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={
          kind === 'discord' ? 'Discord webhook URL' : 'Webhook URL'
        }
      />
      <Pressable
        style={[styles.primaryButton, !url.trim() && styles.primaryDisabled]}
        disabled={!url.trim()}
        onPress={async () => {
          const result = await onAddDestination(kind, url);
          setMessage(result.message);
          if (result.ok) {
            setUrl('');
          }
        }}
        accessibilityRole="button"
      >
        <Text style={styles.primaryText}>Add destination</Text>
      </Pressable>

      {destinations.map((dest) => (
        <View key={dest.id} style={styles.destCard}>
          <Text style={styles.destTitle}>
            {dest.kind === 'discord' ? 'Discord' : 'Webhook'}
          </Text>
          <Text style={styles.destLabel}>{dest.label}</Text>
          <View style={styles.destActions}>
            <Pressable
              onPress={async () => {
                const result = await onTestDestination(dest.id);
                setMessage(result.message);
              }}
            >
              <Text style={styles.link}>Send test alert</Text>
            </Pressable>
            <Pressable onPress={() => onRemoveDestination(dest.id)}>
              <Text style={styles.remove}>Remove</Text>
            </Pressable>
          </View>
        </View>
      ))}

      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  heading: { ...typography.label, color: colors.textPrimary, fontWeight: '700' },
  body: { ...typography.micro, color: colors.textSecondary, lineHeight: 14 },
  emailCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radii.sm,
    padding: spacing.sm,
    gap: 6,
    backgroundColor: colors.backgroundInput,
  },
  emailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  section: {
    ...typography.micro,
    color: colors.textSecondary,
    letterSpacing: 0.4,
  },
  meta: { ...typography.micro, color: colors.textSecondary },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radii.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    color: colors.textPrimary,
    backgroundColor: colors.backgroundPanel,
    fontSize: 12,
  },
  primaryButton: {
    backgroundColor: colors.accentGreen,
    borderRadius: radii.xs,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 34,
    paddingVertical: 8,
  },
  primaryDisabled: { opacity: 0.4 },
  primaryText: {
    ...typography.label,
    color: colors.textOnAccent,
    fontWeight: '700',
  },
  secondaryButton: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radii.xs,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  secondaryText: { ...typography.caption, color: colors.textSecondary },
  status: { ...typography.micro, color: colors.textSecondary },
  verifiedLabel: {
    ...typography.micro,
    color: colors.accentGreen,
    fontWeight: '700',
  },
  verifiedEmail: {
    ...typography.label,
    color: colors.textPrimary,
  },
  emailActions: {
    gap: 8,
  },
  destCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radii.sm,
    padding: spacing.sm,
    gap: 4,
    backgroundColor: colors.backgroundInput,
  },
  destTitle: { ...typography.label, color: colors.textPrimary, fontSize: 12 },
  destLabel: { ...typography.micro, color: colors.textSecondary },
  destActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  link: { ...typography.caption, color: colors.accentGreen, fontWeight: '600' },
  remove: {
    ...typography.caption,
    color: colors.candleBearish,
    fontWeight: '600',
  },
  message: { ...typography.micro, color: colors.textSecondary },
});
