import AuthService from "./auth";
import TokenStorage from "./token";

import { BASE_URL } from '@/constants/config';
import { deviceHeaders } from './device';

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
        ...deviceHeaders,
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

  /**
   * multipart/form-data request (file uploads). Content-Type is left to fetch so
   * it can add the multipart boundary. Same 401 -> refresh -> retry logic.
   */
  async upload(endpoint: string, form: FormData, method: "PUT" | "POST" | "PATCH" = "PUT") {
    const send = (token: string | null) =>
      fetch(`${BASE_URL}${endpoint}`, {
        method,
        headers: {
          Accept: "application/json",
          ...deviceHeaders,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: form,
      });

    let response = await send(await AuthService.getValidAccessToken());

    if (response.status === 401) {
      const fresh = await AuthService.refreshAccessToken();
      if (!fresh) {
        await AuthService.logout();
        throw new Error("SESSION_EXPIRED");
      }
      response = await send(fresh);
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