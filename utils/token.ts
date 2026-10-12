import * as SecureStore from "expo-secure-store";

const ACCESS_TOKEN_KEY = "accessToken";
const REFRESH_TOKEN_KEY = "refreshToken";
const LOGIN_TIME_KEY = "loginTimestamp";

class TokenStorage {

  async saveTokens(accessToken: string, refreshToken: string) {
    await Promise.all([
      SecureStore.setItemAsync(
        ACCESS_TOKEN_KEY,
        accessToken
      ),
      SecureStore.setItemAsync(
        REFRESH_TOKEN_KEY,
        refreshToken
      ),
      SecureStore.setItemAsync(
        LOGIN_TIME_KEY,
        Date.now().toString()
      ),
    ]);
  }

  async getAccessToken(): Promise<string | null> {
    return await SecureStore.getItemAsync(
      ACCESS_TOKEN_KEY
    );
  }

  async getRefreshToken(): Promise<string | null> {
    return await SecureStore.getItemAsync(
      REFRESH_TOKEN_KEY
    );
  }

  async getLoginTimestamp(): Promise<number | null> {
    const value = await SecureStore.getItemAsync(
      LOGIN_TIME_KEY
    );
    return value ? parseInt(value, 10) : null;
  }

  async updateAccessToken(accessToken: string) {
    await SecureStore.setItemAsync(
      ACCESS_TOKEN_KEY,
      accessToken
    );
  }

  async clearTokens() {
    await Promise.all([
      SecureStore.deleteItemAsync(
        ACCESS_TOKEN_KEY
      ),
      SecureStore.deleteItemAsync(
        REFRESH_TOKEN_KEY
      ),
      SecureStore.deleteItemAsync(
        LOGIN_TIME_KEY
      ),
    ]);
  }

  async hasRefreshToken() {
    const token =
      await SecureStore.getItemAsync(
        REFRESH_TOKEN_KEY
      );

    return !!token;
  }
}

export default new TokenStorage();