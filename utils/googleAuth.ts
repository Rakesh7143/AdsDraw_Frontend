import TokenStorage from "./token";
import { getDeviceFingerprint } from "./deviceFingerprint";

import { BASE_URL } from '@/constants/config';
import { deviceHeaders } from './device';

type GoogleLoginOptions = {
  /** Applied only when this Google sign-in creates a new account. */
  referralCode?: string;
};

export async function loginWithGoogle(idToken: string, options: GoogleLoginOptions = {}) {
  try {
    let deviceFingerprint = "";
    try {
      deviceFingerprint = await getDeviceFingerprint();
    } catch {
      // backend decides whether a missing fingerprint is allowed
    }

    const response = await fetch(`${BASE_URL}/api/auth/google/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...deviceHeaders },
      body: JSON.stringify({
        id_token: idToken,
        device_fingerprint: deviceFingerprint,
        referral_code: options.referralCode?.trim() || undefined,
      }),
    });

    const data = await response.json();

    if (response.ok) {
      await TokenStorage.saveTokens(data.access, data.refresh);
      return { success: true, isAdmin: data.user?.is_admin, isNewUser: data.is_new_user };
    }

    return { success: false, error: data.message || "Google sign-in failed." };
  } catch (error) {
    console.log("Google login error:", error);
    return { success: false, error: "Could not reach the server. Please check your connection." };
  }
}
