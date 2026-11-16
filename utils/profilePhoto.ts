import * as ImagePicker from 'expo-image-picker';
import { Alert, Platform } from 'react-native';

import ApiService from './api';

export type PhotoSource = 'camera' | 'library';

/**
 * Opens the camera or gallery with the built-in square crop editor.
 * Returns the cropped image URI, or null if the user cancelled / denied access.
 */
export async function pickProfilePhoto(source: PhotoSource): Promise<string | null> {
  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    Alert.alert(
      'Permission needed',
      source === 'camera'
        ? 'Allow camera access in Settings to take a profile picture.'
        : 'Allow photo access in Settings to choose a profile picture.'
    );
    return null;
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true, // shows the crop screen
    aspect: [1, 1], // square crop for a round avatar
    quality: 0.85,
  };

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync({ ...options, cameraType: ImagePicker.CameraType.front })
      : await ImagePicker.launchImageLibraryAsync(options);

  if (result.canceled || !result.assets?.length) return null;
  return result.assets[0].uri;
}

function errorMessage(data: any, fallback: string) {
  const fieldErrors = data?.errors && Object.values(data.errors).flat();
  return (fieldErrors && fieldErrors[0]) || data?.message || data?.error || fallback;
}

/** Uploads the cropped image. The server resizes it and returns the updated user. */
export async function uploadProfilePhoto(uri: string) {
  const name = uri.split('/').pop() || 'avatar.jpg';
  const ext = (/\.(\w+)$/.exec(name)?.[1] || 'jpg').toLowerCase();
  const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

  const form = new FormData();
  form.append('profile_pic', {
    uri: Platform.OS === 'ios' ? uri.replace('file://', '') : uri,
    name,
    type,
  } as any);

  const response = await ApiService.upload('/api/auth/profile/', form);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(errorMessage(data, 'Could not upload the photo.'));
  return data.user;
}

export async function removeProfilePhoto() {
  const form = new FormData();
  form.append('remove_profile_pic', 'true');
  const response = await ApiService.upload('/api/auth/profile/', form);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(errorMessage(data, 'Could not remove the photo.'));
  return data.user;
}

/** Updates text fields; throws with { fieldErrors } attached on validation errors. */
export async function updateProfileDetails(fields: Record<string, string>) {
  const response = await ApiService.put('/api/auth/profile/', fields);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err: any = new Error(errorMessage(data, 'Could not save your details.'));
    err.fieldErrors = data?.errors || {};
    throw err;
  }
  return data.user;
}
