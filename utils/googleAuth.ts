import TokenStorage from "./token";

const BASE_URL = "https://adsdraw.in";

export async function loginWithGoogle(idToken: string) {
  const response = await fetch(`${BASE_URL}/api/auth/google/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id_token: idToken }),
  });

  const data = await response.json();

  if (response.ok) {
    await TokenStorage.saveTokens(data.access, data.refresh);
    return { success: true, isAdmin: data.user?.is_admin, isNewUser: data.is_new_user };
  }

  return { success: false, error: data.message || "Google sign-in failed." };
}