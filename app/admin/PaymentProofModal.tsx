import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Image,
  Alert,
  TextInput,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import Colors from '../../constants/colors';

interface PaymentProofModalProps {
  visible: boolean;
  withdrawal: any;
  onClose: () => void;
  onSuccess?: () => void;
  baseUrl: string;
  headers: any;
}

export default function PaymentProofModal({
  visible,
  withdrawal,
  onClose,
  onSuccess,
  baseUrl,
  headers,
}: PaymentProofModalProps) {
  const [loading, setLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<any>(null);
  const [fileType, setFileType] = useState<'screenshot' | 'receipt' | 'pdf' | 'other'>('screenshot');
  const [notes, setNotes] = useState('');
  const [showUpiScanner, setShowUpiScanner] = useState(false);

  const pickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      });

      if (!result.canceled && result.assets.length > 0) {
        const file = result.assets[0];
        console.log('Selected File:', file);
        
        setSelectedFile(file);

        const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
        if (ext === '.pdf') {
          setFileType('pdf');
        } else if (['.doc', '.docx'].includes(ext)) {
          setFileType('receipt');
        } else {
          setFileType('screenshot');
        }
      }
    } catch (err) {
      console.log('Document Picker Error:', err);
      Alert.alert('Error', 'Failed to pick file');
    }
  };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Camera access is required');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
      });

      if (!result.canceled && result.assets.length > 0) {
        const asset = result.assets[0];
        const fileObj = {
          uri: asset.uri,
          name: `screenshot_${Date.now()}.jpg`,
          type: 'image/jpeg',
        };
        console.log('Camera Image:', fileObj);
        
        setSelectedFile(fileObj);
        setFileType('screenshot');
      }
    } catch (err) {
      console.log('Image Picker Error:', err);
      Alert.alert('Error', 'Failed to capture image');
    }
  };

  const uploadProof = async () => {
    if (!selectedFile) {
      Alert.alert('Error', 'Please select a file');
      return;
    }

    if (!withdrawal || !withdrawal.id) {
      Alert.alert('Error', 'Invalid withdrawal request');
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();

      // ✅ CRITICAL FIX: Use correct FormData append syntax
      formData.append('proof_file', {
        uri: selectedFile.uri,
        type: selectedFile.type || 'image/jpeg',
        name: selectedFile.name,
      } as any);

      formData.append('file_type', fileType);
      formData.append('notes', notes);

      const authHeader = headers.Authorization || '';
      const token = authHeader.replace('Bearer ', '');

      if (!token) {
        Alert.alert('Error', 'Authentication token not found');
        return;
      }

      console.log('═══════════════════════════════════');
      console.log('📤 Uploading Payment Proof');
      console.log('Withdrawal ID:', withdrawal.id);
      console.log('File:', selectedFile.name);
      console.log('File URI:', selectedFile.uri);
      console.log('File Type (MIME):', selectedFile.type);
      console.log('Proof Type:', fileType);
      console.log('═══════════════════════════════════');

      const response = await fetch(
        `${baseUrl}/api/admin/withdrawal/${withdrawal.id}/upload-proof/`,
        {
          method: 'POST',
          body: formData,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const responseData = await response.json();

      console.log('Response Status:', response.status);
      console.log('Response:', responseData);

      if (response.ok) {
        Alert.alert(
          'Success! ✅',
          'Payment proof uploaded successfully!\nUser has been notified.'
        );
        
        setSelectedFile(null);
        setNotes('');
        setFileType('screenshot');
        
        onSuccess?.();
        onClose();
      } else {
        const errorMessage = responseData?.error || 'Upload failed';
        Alert.alert('Upload Failed ❌', errorMessage);
      }
    } catch (err) {
      console.error('Upload Error:', err);
      Alert.alert('Error', 'Failed to upload payment proof');
    } finally {
      setLoading(false);
    }
  };

  if (!visible || !withdrawal) {
    return null;
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>💳 Upload Payment Proof</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.close}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.content}>
            {/* User Card */}
            <View style={styles.userCard}>
              <Text style={styles.userName}>{withdrawal.user_name}</Text>
              <Text style={styles.userEmail}>{withdrawal.user_email}</Text>
              <Text style={styles.amount}>₹{withdrawal.amount}</Text>
            </View>

            {/* UPI Card */}
            {withdrawal.upi_id && (
              <View style={styles.upiCard}>
                <TouchableOpacity onPress={() => setShowUpiScanner(!showUpiScanner)}>
                  <Text style={styles.upiLabel}>👁️ {showUpiScanner ? 'Hide' : 'View'} UPI Details</Text>
                </TouchableOpacity>

                {showUpiScanner && (
                  <View style={styles.upiDetails}>
                    <Text style={styles.upiIdText}>UPI ID: {withdrawal.upi_id}</Text>
                    {withdrawal.upi_scanner && (
                      <>
                        <Text style={styles.qrLabel}>QR Code:</Text>
                        <Image
                          source={{ uri: withdrawal.upi_scanner }}
                          style={styles.qrImage}
                        />
                      </>
                    )}
                  </View>
                )}
              </View>
            )}

            {/* File Type Selection */}
            <Text style={styles.label}>📋 Proof Type</Text>
            <View style={styles.typeButtons}>
              {['screenshot', 'receipt', 'pdf', 'other'].map(type => (
                <TouchableOpacity
                  key={type}
                  style={[
                    styles.typeBtn,
                    fileType === type && styles.typeBtnActive,
                  ]}
                  onPress={() => setFileType(type as any)}
                >
                  <Text
                    style={[
                      styles.typeBtnText,
                      fileType === type && styles.typeBtnTextActive,
                    ]}
                  >
                    {type.charAt(0).toUpperCase() + type.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* File Preview */}
            {selectedFile && (
              <View style={styles.fileDisplay}>
                <Text style={styles.fileName}>📎 {selectedFile.name}</Text>
                {selectedFile.uri.endsWith('.jpg') ||
                  selectedFile.uri.endsWith('.jpeg') ||
                  selectedFile.uri.endsWith('.png') ? (
                  <Image
                    source={{ uri: selectedFile.uri }}
                    style={styles.preview}
                  />
                ) : (
                  <View style={styles.fileIcon}>
                    <Text style={styles.fileIconText}>📄</Text>
                  </View>
                )}
                <TouchableOpacity
                  onPress={() => setSelectedFile(null)}
                  style={styles.removeBtn}
                >
                  <Text style={styles.removeBtnText}>Remove</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Upload Buttons */}
            <TouchableOpacity style={styles.uploadBtn} onPress={pickImage}>
              <Text style={styles.uploadBtnText}>📷 Take Screenshot</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.uploadBtn} onPress={pickFile}>
              <Text style={styles.uploadBtnText}>📁 Choose File</Text>
            </TouchableOpacity>

            {/* Notes */}
            <Text style={styles.label}>📝 Notes (Optional)</Text>
            <TextInput
              style={styles.notesInput}
              placeholder="Add any additional details..."
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={3}
            />

            {/* Submit */}
            <TouchableOpacity
              style={[styles.confirmBtn, !selectedFile && styles.confirmBtnDisabled]}
              onPress={uploadProof}
              disabled={!selectedFile || loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.confirmBtnText}>✅ Upload Proof</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>

            <View style={styles.infoBox}>
              <Text style={styles.infoText}>
                Max 10MB. Formats: PDF, JPG, PNG, GIF, DOC, DOCX
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    paddingTop: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E293B',
  },
  close: {
    fontSize: 24,
    color: '#94A3B8',
    fontWeight: 'bold',
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  userCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    marginTop: 16,
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary,
  },
  userName: {
    fontWeight: '700',
    color: '#1E293B',
    fontSize: 16,
  },
  userEmail: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 4,
  },
  amount: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.primary,
    marginTop: 8,
  },
  upiCard: {
    backgroundColor: '#E0E7FF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  upiLabel: {
    color: '#4C1D95',
    fontWeight: '700',
    fontSize: 14,
  },
  upiDetails: {
    marginTop: 12,
  },
  upiIdText: {
    backgroundColor: '#fff',
    padding: 10,
    borderRadius: 8,
    fontWeight: '600',
    marginBottom: 10,
  },
  qrLabel: {
    color: '#4C1D95',
    fontWeight: '600',
    marginBottom: 8,
  },
  qrImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
  },
  label: {
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 10,
    marginTop: 12,
  },
  typeButtons: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
    flexWrap: 'wrap',
  },
  typeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  typeBtnActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary,
  },
  typeBtnText: {
    color: '#64748B',
    fontWeight: '600',
    fontSize: 12,
  },
  typeBtnTextActive: {
    color: '#fff',
  },
  fileDisplay: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    alignItems: 'center',
  },
  fileName: {
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 10,
  },
  preview: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    marginBottom: 10,
  },
  fileIcon: {
    width: 100,
    height: 100,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  fileIconText: {
    fontSize: 48,
  },
  removeBtn: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  removeBtnText: {
    color: '#DC2626',
    fontWeight: '600',
    fontSize: 12,
  },
  uploadBtn: {
    backgroundColor: '#DBEAFE',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  uploadBtnText: {
    fontWeight: '700',
    color: '#1D4ED8',
  },
  notesInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
    color: '#1E293B',
  },
  confirmBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 10,
  },
  confirmBtnDisabled: {
    backgroundColor: '#CBD5E1',
    opacity: 0.6,
  },
  confirmBtnText: {
    fontWeight: '700',
    color: '#fff',
  },
  cancelBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontWeight: '700',
    color: '#64748B',
  },
  infoBox: {
    backgroundColor: '#FEF3C7',
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
    borderRadius: 8,
    padding: 12,
    marginTop: 20,
  },
  infoText: {
    color: '#92400E',
    fontSize: 12,
    fontWeight: '600',
  },
});