import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { DashboardSurface, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ConfirmationModalProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmationModal({
  visible, title, message, confirmLabel, cancelLabel = 'Cancel', tone = 'primary', onConfirm, onCancel,
}: ConfirmationModalProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const { height } = useWindowDimensions();

  return (
    <Modal visible={visible} onRequestClose={onCancel} transparent
      animationType={reduceMotion ? 'none' : 'fade'} statusBarTranslucent>
      <View style={styles.backdrop}>
        <View accessibilityViewIsModal style={[styles.surface, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <ScrollView bounces={false} style={{ maxHeight: height * 0.72 }}
            contentContainerStyle={styles.content}>
            <ThemedText variant="heading" accessibilityRole="header">{title}</ThemedText>
            <ThemedText variant="label" themeColor="textSecondary">{message}</ThemedText>
            <View style={styles.actions}>
              <Pressable accessibilityRole="button" onPress={onCancel}
                style={({ pressed }) => [styles.button, { backgroundColor: theme.backgroundSelected }, pressed && styles.pressed]}>
                <ThemedText variant="labelStrong" themeColor="primary" style={styles.label}>{cancelLabel}</ThemedText>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={onConfirm}
                style={({ pressed }) => [styles.button, { backgroundColor: tone === 'danger' ? theme.dangerSoft : theme.primary }, pressed && styles.pressed]}>
                <ThemedText variant="labelStrong" themeColor={tone === 'danger' ? 'danger' : 'onPrimary'} style={styles.label}>
                  {confirmLabel}
                </ThemedText>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#07172475', padding: Spacing.four },
  surface: { width: '100%', maxWidth: 400, borderRadius: DashboardSurface.radius,
    borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, boxShadow: DashboardSurface.shadow },
  content: { padding: Spacing.comfortable, gap: Spacing.compact },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: Spacing.one },
  button: { flexGrow: 1, minHeight: 44, padding: Spacing.two, borderRadius: Radius.medium, justifyContent: 'center' },
  label: { textAlign: 'center' },
  pressed: { opacity: 0.75 },
});
