import { GoogleSignin } from '@react-native-google-signin/google-signin';

GoogleSignin.configure({
  webClientId: '597545200439-234kvfn6ehi5ka53rqs82u6p40jbv0sg.apps.googleusercontent.com',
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