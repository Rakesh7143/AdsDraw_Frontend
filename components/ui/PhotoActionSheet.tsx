import { Feather, Ionicons } from '@expo/vector-icons';
import { useT } from '@/i18n';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Brand } from '@/constants/brand';

type Props = {
  visible: boolean;
  hasPhoto: boolean;
  onClose: () => void;
  onCamera: () => void;
  onLibrary: () => void;
  onRemove: () => void;
};

function Row({ icon, label, hint, color = Brand.text, onPress }: {
  icon: React.ReactNode; label: string; hint?: string; color?: string; onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: Brand.surfaceStrong }]}>
      <View style={styles.rowIcon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, { color }]}>{label}</Text>
        {hint ? <Text style={styles.rowHint}>{hint}</Text> : null}
      </View>
      <Feather name="chevron-right" size={18} color={Brand.textMuted} />
    </Pressable>
  );
}

/** Bottom sheet: take photo / choose from gallery / remove. Both pickers open the crop editor. */
export default function PhotoActionSheet({ visible, hasPhoto, onClose, onCamera, onLibrary, onRemove }: Props) {
  const insets = useSafeAreaInsets();

  const { t } = useT();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
        <View style={styles.handle} />
        <Text style={styles.title}>{t('photo.title')}</Text>
        <Text style={styles.subtitle}>{t('photo.subtitle')}</Text>

        <Row
          icon={<Ionicons name="camera-outline" size={22} color={Brand.primary} />}
          label={t('photo.take')}
          hint={t('photo.takeHint')}
          onPress={onCamera}
        />
        <Row
          icon={<Ionicons name="images-outline" size={22} color={Brand.primary} />}
          label={t('photo.gallery')}
          hint={t('photo.galleryHint')}
          onPress={onLibrary}
        />
        {hasPhoto && (
          <Row
            icon={<Feather name="trash-2" size={20} color={Brand.danger} />}
            label={t('photo.remove')}
            color={Brand.danger}
            onPress={onRemove}
          />
        )}

        <Pressable onPress={onClose} style={styles.cancel}>
          <Text style={styles.cancelText}>{t('common.cancel')}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: '#1E2F5C',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: Brand.border,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  handle: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', marginBottom: 14 },
  title: { color: Brand.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: Brand.textMuted, fontSize: 13, textAlign: 'center', marginTop: 4, marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 10, borderRadius: 16 },
  rowIcon: {
    width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    backgroundColor: Brand.primarySoft, borderWidth: 1, borderColor: 'rgba(45,206,137,0.2)',
  },
  rowLabel: { fontSize: 16, fontWeight: '700' },
  rowHint: { color: Brand.textMuted, fontSize: 12, marginTop: 2 },
  cancel: { marginTop: 10, paddingVertical: 15, borderRadius: 16, alignItems: 'center', backgroundColor: Brand.surface },
  cancelText: { color: Brand.textSecondary, fontWeight: '700', fontSize: 15 },
});
