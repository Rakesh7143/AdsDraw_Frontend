import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { GOOGLE_WEB_CLIENT_ID } from '@/constants/config';

GoogleSignin.configure({
  webClientId: GOOGLE_WEB_CLIENT_ID,
  offlineAccess: false,
});

export async function signInWithGoogle(): Promise<{ idToken: string } | { error: string }> {
  try {
    await GoogleSignin.hasPlayServices();
    const response = await GoogleSignin.signIn();

    if (response.type === 'success' && response.data?.idToken) {
      return { idToken: response.data.idToken };
    }

    return { error: 'Google sign-in was cancelled or failed.' };
  } catch (error: any) {
    console.log('Google Sign-In error:', error);
    return { error: error?.message || 'Google sign-in failed.' };
  }
}