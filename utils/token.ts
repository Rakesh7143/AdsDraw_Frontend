import * as SecureStore from "expo-secure-store";

const ACCESS_TOKEN_KEY = "accessToken";
const REFRESH_TOKEN_KEY = "refreshToken";
const LOGIN_TIME_KEY = "loginTimestamp";

type Listener = () => void;

class TokenStorage {
  private clearedListeners = new Set<Listener>();

  private savedListeners = new Set<Listener>();

  /** Called whenever the saved login is removed. Returns an unsubscribe function. */
  onCleared(listener: Listener) {
    this.clearedListeners.add(listener);
    return () => {
      this.clearedListeners.delete(listener);
    };
  }

  /** Called whenever a new login is saved. Returns an unsubscribe function. */
  onSaved(listener: Listener) {
    this.savedListeners.add(listener);
    return () => {
      this.savedListeners.delete(listener);
    };
  }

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
    this.savedListeners.forEach((fn) => {
      try {
        fn();
      } catch {}
    });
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
    this.clearedListeners.forEach((fn) => {
      try {
        fn();
      } catch {}
    });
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