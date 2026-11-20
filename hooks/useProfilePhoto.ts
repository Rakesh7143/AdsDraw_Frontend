import { router } from 'expo-router';
import { translate as tr } from '@/i18n';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { PhotoSource, pickProfilePhoto, removeProfilePhoto, uploadProfilePhoto } from '@/utils/profilePhoto';

/**
 * State + actions for the "change profile photo" flow:
 * open sheet -> camera/gallery -> crop -> upload (with instant local preview).
 */
export function useProfilePhoto(currentUrl: string | null | undefined, onUpdated: (user: any) => void) {
  const [sheetVisible, setSheetVisible] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  const handleError = (error: any) => {
    if (error?.message === 'SESSION_EXPIRED') {
      router.replace('/auth/login');
      return;
    }
    Alert.alert(tr('photo.failTitle'), error?.message || tr('common.tryAgain'));
  };

  const choose = useCallback(
    async (source: PhotoSource) => {
      setSheetVisible(false);
      // let the sheet close before the system picker opens
      await new Promise((r) => setTimeout(r, 250));
      const uri = await pickProfilePhoto(source);
      if (!uri) return;

      setPreview(uri);
      setUploading(true);
      try {
        const user = await uploadProfilePhoto(uri);
        onUpdated(user);
      } catch (e) {
        handleError(e);
      } finally {
        setPreview(null);
        setUploading(false);
      }
    },
    [onUpdated]
  );

  const remove = useCallback(() => {
    setSheetVisible(false);
    Alert.alert(tr('photo.removeTitle'), tr('photo.removeMsg'), [
      { text: tr('common.cancel'), style: 'cancel' },
      {
        text: tr('common.remove'),
        style: 'destructive',
        onPress: async () => {
          setUploading(true);
          try {
            onUpdated(await removeProfilePhoto());
          } catch (e) {
            handleError(e);
          } finally {
            setUploading(false);
          }
        },
      },
    ]);
  }, [onUpdated]);

  return {
    photoUri: preview || currentUrl || null,
    uploading,
    sheetProps: {
      visible: sheetVisible,
      hasPhoto: !!currentUrl,
      onClose: () => setSheetVisible(false),
      onCamera: () => choose('camera'),
      onLibrary: () => choose('library'),
      onRemove: remove,
    },
    openSheet: () => setSheetVisible(true),
  };
}
