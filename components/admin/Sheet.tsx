import { Feather } from '@expo/vector-icons';
import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { A } from './ui';

export type AdminApi = (path: string, init?: RequestInit) => Promise<{ ok: boolean; data: any }>;

/** Bottom sheet used by the admin console (forms, details, password tools). */
export default function Sheet({ visible, onClose, title, subtitle, children, footer, tall = true, header, contentStyle }: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  tall?: boolean;
  /** custom header instead of title row (e.g. gradient profile header) */
  header?: React.ReactNode;
  contentStyle?: ViewStyle;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View style={[styles.sheet, tall && { height: '92%' }]}>
          {header ?? (
            <View style={styles.head}>
              <View style={styles.handle} />
              <View style={styles.titleRow}>
                <View style={{ flex: 1 }}>
                  {title ? <Text style={styles.title} numberOfLines={1}>{title}</Text> : null}
                  {subtitle ? <Text style={styles.subtitle} numberOfLines={2}>{subtitle}</Text> : null}
                </View>
                <Pressable onPress={onClose} hitSlop={10} style={styles.close} accessibilityLabel="Close">
                  <Feather name="x" size={18} color={A.text} />
                </Pressable>
              </View>
            </View>
          )}
          <ScrollView
            // tall: fill the fixed-height sheet · short: size to the content (flex: 1 would collapse it to 0)
            style={tall ? { flex: 1 } : { flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={[{ padding: 18, paddingBottom: footer ? 18 : insets.bottom + 24 }, contentStyle]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
          {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function CloseChip({ onPress, light }: { onPress: () => void; light?: boolean }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={[styles.close, light && { backgroundColor: 'rgba(255,255,255,0.2)' }]} accessibilityLabel="Close">
      <Feather name="x" size={18} color={light ? '#FFFFFF' : A.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,30,61,0.55)' },
  sheet: { maxHeight: '94%', backgroundColor: A.page, borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden' },
  head: { backgroundColor: '#FFFFFF', paddingHorizontal: 18, paddingTop: 10, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: A.border },
  handle: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, backgroundColor: '#DEE2E6', marginBottom: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: A.title, fontSize: 19, fontWeight: '900' },
  subtitle: { color: A.muted, fontSize: 13, marginTop: 2 },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: A.soft },
  footer: { paddingHorizontal: 18, paddingTop: 12, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: A.border },
});
