import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { GOOGLE_WEB_CLIENT_ID } from '@/constants/config';
import { friendlyError, MESSAGES } from '@/utils/friendlyError';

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
    // Google's own text ("DEVELOPER_ERROR", "A non-recoverable sign in failure occurred") is not for users.
    switch (error?.code) {
      case statusCodes.SIGN_IN_CANCELLED:
        return { error: 'Google sign-in was cancelled.' };
      case statusCodes.IN_PROGRESS:
        return { error: 'Google sign-in is already in progress.' };
      case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
        return { error: 'Google Play services are not available on this phone. Please update them and try again.' };
      default: {
        const network = friendlyError(error) === MESSAGES.network;
        return { error: network ? MESSAGES.network : 'Google sign-in failed. Please try again.' };
      }
    }
  }
}