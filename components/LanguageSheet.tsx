// components/LanguageSheet.tsx — bottom sheet to pick the app language. Switches instantly.
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Brand, Card } from '@/constants/brand';
import { LANGUAGES, useT } from '@/i18n';

// a short sample in each script, so people recognise their language at a glance
const SAMPLE: Record<string, string> = { en: 'Aa', hi: 'अ', te: 'అ', ta: 'அ', kn: 'ಅ' };

export default function LanguageSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { t, lang, setLang } = useT();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 18 }]}>
        <View style={styles.handle} />
        <Text style={styles.title}>{t('lang.sheetTitle')}</Text>
        <Text style={styles.note}>{t('lang.sheetNote')}</Text>
        {LANGUAGES.map((l) => {
          const on = l.code === lang;
          return (
            <Pressable
              key={l.code}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setLang(l.code);
                onClose();
              }}
              style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && { opacity: 0.75 }]}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
            >
              <View style={[styles.glyph, on && { backgroundColor: Brand.indigo }]}>
                <Text style={[styles.glyphText, on && { color: '#FFFFFF' }]}>{SAMPLE[l.code]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.native}>{l.native}</Text>
                {l.code !== 'en' ? <Text style={styles.english}>{l.english}</Text> : null}
              </View>
              <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? Brand.indigo : '#C5CCE0'} />
            </Pressable>
          );
        })}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,30,61,0.55)' },
  sheet: { backgroundColor: Card.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 18, paddingTop: 10 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#DDE2EE', marginBottom: 14 },
  title: { color: Card.title, fontSize: 19, fontWeight: '900' },
  note: { color: Card.muted, fontSize: 12.5, lineHeight: 18, marginTop: 4, marginBottom: 12 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 16, marginTop: 8,
    borderWidth: 1.5, borderColor: Card.border, backgroundColor: Card.bgSoft,
  },
  rowOn: { borderColor: Brand.indigo, backgroundColor: 'rgba(94,114,228,0.07)' },
  glyph: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(94,114,228,0.12)' },
  glyphText: { color: Brand.indigo, fontSize: 18, fontWeight: '800' },
  native: { color: Card.title, fontSize: 16, fontWeight: '800' },
  english: { color: Card.muted, fontSize: 12.5, marginTop: 1 },
});
