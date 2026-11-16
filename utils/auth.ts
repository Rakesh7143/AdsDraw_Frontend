import TokenStorage from "./token";
import { clearConsoleMode } from "./consoleMode";

import { BASE_URL } from '@/constants/config';

// Must match Django SIMPLE_JWT['REFRESH_TOKEN_LIFETIME'] (15 days). After this the
// refresh token is dead on the server anyway, so we force a fresh login.
const SESSION_MAX_AGE_MS = 15 * 24 * 60 * 60 * 1000;

// Refresh the access token this long before it actually expires, so callers
// that use plain fetch() (no 401 retry) never send an expired token.
const ACCESS_TOKEN_REFRESH_MARGIN_MS = 60 * 1000;

/** Reads the `exp` claim (ms since epoch) from a JWT without verifying it. */
function getJwtExpiry(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const { exp } = JSON.parse(atob(padded));
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

class AuthService {
  // Shared in-flight refresh so parallel requests don't each hit the server.
  private refreshPromise: Promise<string | null> | null = null;

  refreshAccessToken(): Promise<string | null> {
    if (!this.refreshPromise) {
      this.refreshPromise = this.doRefresh().finally(() => {
        this.refreshPromise = null;
      });
    }
    return this.refreshPromise;
  }

  private async doRefresh(): Promise<string | null> {
    try {
      const refreshToken = await TokenStorage.getRefreshToken();

      if (!refreshToken) {
        return null;
      }

      // Django: path('api/auth/refresh/', refresh_token_view)
      const response = await fetch(`${BASE_URL}/api/auth/refresh/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          refresh: refreshToken,
        }),
      });

      if (!response.ok) {
        // Only a rejected refresh token (expired / blacklisted after logout)
        // ends the session. Server errors or rate limits keep the user logged in.
        if (response.status === 400 || response.status === 401) {
          await TokenStorage.clearTokens();
        }
        return null;
      }

      const data = await response.json();

      if (!data.access) {
        return null;
      }

      await TokenStorage.updateAccessToken(data.access);

      return data.access;
    } catch (error) {
      // Network error (offline, server down): keep tokens, try again later.
      console.log("Refresh Token Error:", error);
      return null;
    }
  }

  // Checks if the 15-day session (refresh token lifetime) has passed since login
  async isSessionExpired(): Promise<boolean> {
    const loginTime = await TokenStorage.getLoginTimestamp();

    if (!loginTime) {
      return true;
    }

    return Date.now() - loginTime > SESSION_MAX_AGE_MS;
  }

  async getValidAccessToken(): Promise<string | null> {
    const expired = await this.isSessionExpired();

    if (expired) {
      await TokenStorage.clearTokens();
      return null;
    }

    const accessToken = await TokenStorage.getAccessToken();

    if (accessToken) {
      const expiry = getJwtExpiry(accessToken);
      const stillValid =
        expiry === null || expiry - Date.now() > ACCESS_TOKEN_REFRESH_MARGIN_MS;
      if (stillValid) {
        return accessToken;
      }
    }

    const refreshed = await this.refreshAccessToken();
    if (refreshed) {
      return refreshed;
    }

    // Refresh failed but the session wasn't revoked (e.g. offline): keep the
    // user logged in; the request itself will fail and can be retried.
    if (accessToken && (await TokenStorage.hasRefreshToken())) {
      return accessToken;
    }

    return null;
  }

  // Returns the stored refresh token
  async getRefreshToken(): Promise<string | null> {
    return await TokenStorage.getRefreshToken();
  }

  // Clears all stored authentication tokens
  async logout(): Promise<void> {
    await TokenStorage.clearTokens();
    await clearConsoleMode();
  }
}

export default new AuthService();
