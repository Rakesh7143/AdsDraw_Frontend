// app/index.tsx
import { router } from "expo-router";
import React, { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import AuthService from "../utils/auth";

export default function Index() {
  useEffect(() => {
    checkAuthAndRedirect();
  }, []);

  const checkAuthAndRedirect = async () => {
    try {
      const token = await AuthService.getValidAccessToken();

      if (token) {
        router.replace("/dashboard");
      } else {
        router.replace("/auth/login");
      }
    } catch (error) {
      console.log("Auth check error:", error);
      router.replace("/auth/login");
    }
  };

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#9BE22D" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#09090B",
  },
});