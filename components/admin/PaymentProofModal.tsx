// Upload a payment proof for an approved withdrawal (marks it paid + notifies the user).
import { Feather, Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ApiService from '@/utils/api';
import { A, Btn, Initials, inr } from './ui';

type ProofType = 'screenshot' | 'receipt' | 'pdf' | 'other';
type Picked = { uri: string; name: string; type?: string | null };

export default function PaymentProofModal({ visible, withdrawal, onClose, onSuccess }: {
  visible: boolean;
  withdrawal: any;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [file, setFile] = useState<Picked | null>(null);
  const [fileType, setFileType] = useState<ProofType>('screenshot');
  const [notes, setNotes] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!visible) {
      setFile(null);
      setNotes('');
      setFileType('screenshot');
    }
  }, [visible]);

  if (!visible || !withdrawal) return null;

  const qr = withdrawal.upi_scanner_url || withdrawal.upi_scanner || null;
  const isImage = !!file && /\.(jpe?g|png|webp|heic)$/i.test(file.name || file.uri);

  const fromCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') return Alert.alert('Permission needed', 'Camera access is required.');
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!r.canceled && r.assets?.length) {
      setFile({ uri: r.assets[0].uri, name: `proof_${Date.now()}.jpg`, type: 'image/jpeg' });
      setFileType('screenshot');
    }
  };

  const fromGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permission needed', 'Photo access is required.');
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (!r.canceled && r.assets?.length) {
      const a = r.assets[0];
      setFile({ uri: a.uri, name: a.fileName || `proof_${Date.now()}.jpg`, type: a.mimeType || 'image/jpeg' });
      setFileType('screenshot');
    }
  };

  const fromFiles = async () => {
    const r = await DocumentPicker.getDocumentAsync({
      type: ['image/*', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    });
    if (!r.canceled && r.assets?.length) {
      const f = r.assets[0];
      setFile({ uri: f.uri, name: f.name, type: f.mimeType });
      const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase();
      setFileType(ext === '.pdf' ? 'pdf' : ['.doc', '.docx'].includes(ext) ? 'receipt' : 'screenshot');
    }
  };

  const upload = async () => {
    if (!file) return Alert.alert('Select a file', 'Attach a screenshot or receipt first.');
    setUploading(true);
    try {
      const form = new FormData();
      form.append('proof_file', { uri: file.uri, type: file.type || 'image/jpeg', name: file.name } as any);
      form.append('file_type', fileType);
      form.append('notes', notes);
      const res = await ApiService.upload(`/api/admin/withdrawal/${withdrawal.id}/upload-proof/`, form, 'POST');
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        Alert.alert('Payment completed', 'Proof uploaded and the user has been notified.');
        onSuccess?.();
        onClose();
      } else {
        Alert.alert('Upload failed', data?.error || 'Please try again.');
      }
    } catch (e: any) {
      Alert.alert('Upload failed', e?.message === 'SESSION_EXPIRED' ? 'Session expired. Log in again.' : 'Network error.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <Text style={styles.title}>Complete payment</Text>
            <Pressable onPress={onClose} hitSlop={10} style={styles.close}>
              <Feather name="x" size={18} color={A.text} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* payee */}
            <View style={styles.payee}>
              <Initials name={withdrawal.user_name} size={46} />
              <View style={{ flex: 1 }}>
                <Text style={styles.payeeName} numberOfLines={1}>{withdrawal.user_name}</Text>
                <Text style={styles.payeeMeta} numberOfLines={1}>@{withdrawal.user_username || withdrawal.username || '—'}</Text>
              </View>
              <Text style={styles.payeeAmount}>{inr(withdrawal.amount, 2)}</Text>
            </View>

            {/* where to pay */}
            <Text style={styles.label}>Pay to</Text>
            <View style={styles.upiBox}>
              <View style={{ flex: 1 }}>
                <Text style={styles.upiCaption}>UPI ID</Text>
                <Text style={styles.upiId} selectable>{withdrawal.upi_id || 'Not provided'}</Text>
              </View>
              {withdrawal.upi_id ? (
                <Btn
                  small
                  variant="soft"
                  title="Copy"
                  icon="copy-outline"
                  onPress={async () => {
                    await Clipboard.setStringAsync(withdrawal.upi_id);
                    Alert.alert('Copied', withdrawal.upi_id);
                  }}
                />
              ) : null}
            </View>
            {qr ? <Image source={{ uri: qr }} style={styles.qr} resizeMode="contain" /> : null}

            {/* proof */}
            <Text style={styles.label}>Proof type</Text>
            <View style={styles.types}>
              {(['screenshot', 'receipt', 'pdf', 'other'] as ProofType[]).map((t) => (
                <Pressable key={t} onPress={() => setFileType(t)} style={[styles.type, fileType === t && styles.typeActive]}>
                  <Text style={[styles.typeText, fileType === t && { color: '#FFFFFF' }]}>{t[0].toUpperCase() + t.slice(1)}</Text>
                </Pressable>
              ))}
            </View>

            {file ? (
              <View style={styles.fileBox}>
                {isImage ? (
                  <Image source={{ uri: file.uri }} style={styles.preview} />
                ) : (
                  <View style={[styles.preview, styles.docIcon]}>
                    <Ionicons name="document-text" size={30} color={A.indigo} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.fileName} numberOfLines={2}>{file.name}</Text>
                  <Pressable onPress={() => setFile(null)} hitSlop={8}>
                    <Text style={styles.remove}>Remove</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.pickers}>
                <PickTile icon="camera-outline" label="Camera" onPress={fromCamera} />
                <PickTile icon="images-outline" label="Gallery" onPress={fromGallery} />
                <PickTile icon="document-attach-outline" label="Files" onPress={fromFiles} />
              </View>
            )}

            <Text style={styles.label}>Notes (optional)</Text>
            <TextInput
              style={styles.notes}
              placeholder="UTR / reference number, remarks…"
              placeholderTextColor="#ADB5BD"
              value={notes}
              onChangeText={setNotes}
              multiline
            />

            <Btn title="Upload proof & mark paid" icon="checkmark-circle" tone="success" onPress={upload} loading={uploading} disabled={!file} style={{ marginTop: 16 }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function PickTile({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.pick, pressed && { opacity: 0.8 }]}>
      <Ionicons name={icon as any} size={22} color={A.indigo} />
      <Text style={styles.pickText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,30,61,0.55)' },
  sheet: { maxHeight: '90%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 10 },
  handle: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, backgroundColor: '#DEE2E6', marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  title: { flex: 1, color: A.title, fontSize: 19, fontWeight: '800' },
  close: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: A.soft },

  payee: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: A.soft },
  payeeName: { color: A.title, fontSize: 15, fontWeight: '800' },
  payeeMeta: { color: A.muted, fontSize: 12.5 },
  payeeAmount: { color: A.greenDark, fontSize: 20, fontWeight: '900' },

  label: { color: A.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 18, marginBottom: 8 },
  upiBox: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: A.border },
  upiCaption: { color: A.muted, fontSize: 12 },
  upiId: { color: A.title, fontSize: 16, fontWeight: '800', marginTop: 2 },
  qr: { width: 180, height: 180, alignSelf: 'center', marginTop: 12, borderRadius: 12, backgroundColor: A.soft },

  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  type: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: A.border },
  typeActive: { backgroundColor: A.indigo, borderColor: A.indigo },
  typeText: { color: A.text, fontWeight: '700', fontSize: 13 },

  pickers: { flexDirection: 'row', gap: 10, marginTop: 12 },
  pick: {
    flex: 1, alignItems: 'center', gap: 6, paddingVertical: 16, borderRadius: 14,
    borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(94,114,228,0.45)', backgroundColor: 'rgba(94,114,228,0.05)',
  },
  pickText: { color: A.indigo, fontWeight: '800', fontSize: 13 },
  fileBox: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: A.soft },
  preview: { width: 64, height: 64, borderRadius: 10 },
  docIcon: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(94,114,228,0.1)' },
  fileName: { color: A.title, fontWeight: '700', fontSize: 13.5 },
  remove: { color: A.red, fontWeight: '800', fontSize: 13, marginTop: 4 },

  notes: { minHeight: 80, textAlignVertical: 'top', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: A.border, backgroundColor: A.soft, color: A.title, fontSize: 14 },
});
