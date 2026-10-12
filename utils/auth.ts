import TokenStorage from "./token";

const BASE_URL = "https://adsdraw.in";
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 24 hours

class AuthService {
  async refreshAccessToken(): Promise<string | null> {
    try {
      const refreshToken = await TokenStorage.getRefreshToken();

      if (!refreshToken) {
        return null;
      }

      const response = await fetch(`${BASE_URL}/api/token/refresh/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          refresh: refreshToken,
        }),
      });

      if (!response.ok) {
        await TokenStorage.clearTokens();
        return null;
      }

      const data = await response.json();

      if (!data.access) {
        await TokenStorage.clearTokens();
        return null;
      }

      await TokenStorage.updateAccessToken(data.access);

      return data.access;
    } catch (error) {
      console.log("Refresh Token Error:", error);
      return null;
    }
  }

  // Checks if 24 hours have passed since the user last logged in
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

    let accessToken = await TokenStorage.getAccessToken();

    if (!accessToken) {
      accessToken = await this.refreshAccessToken();
    }

    return accessToken;
  }

  // Returns the stored refresh token
  async getRefreshToken(): Promise<string | null> {
    return await TokenStorage.getRefreshToken();
  }

  // Clears all stored authentication tokens
  async logout(): Promise<void> {
    await TokenStorage.clearTokens();
  }
}

export default new AuthService();