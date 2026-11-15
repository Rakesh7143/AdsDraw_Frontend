import AuthService from "./auth";
import TokenStorage from "./token";

import { BASE_URL } from '@/constants/config';

class ApiService {

  async request(
    endpoint: string,
    options: RequestInit = {}
  ) {

    let accessToken =
      await AuthService.getValidAccessToken();

    const makeRequest = async (
      token: string | null
    ) => {

      const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {}),
        ...(token
          ? {
              Authorization: `Bearer ${token}`,
            }
          : {}),
      };

      return fetch(
        `${BASE_URL}${endpoint}`,
        {
          ...options,
          headers,
        }
      );
    };

    let response =
      await makeRequest(accessToken);

    // Access Token Expired
    if (response.status === 401) {

      accessToken =
        await AuthService.refreshAccessToken();

      if (!accessToken) {

        await AuthService.logout();

        throw new Error(
          "SESSION_EXPIRED"
        );
      }

      response =
        await makeRequest(accessToken);
    }

    return response;
  }

  get(endpoint: string) {

    return this.request(endpoint, {
      method: "GET",
    });

  }

  post(
    endpoint: string,
    body: any
  ) {

    return this.request(endpoint, {
      method: "POST",
      body: JSON.stringify(body),
    });

  }

  put(
    endpoint: string,
    body: any
  ) {

    return this.request(endpoint, {
      method: "PUT",
      body: JSON.stringify(body),
    });

  }

  delete(endpoint: string) {

    return this.request(endpoint, {
      method: "DELETE",
    });

  }

}

export default new ApiService();