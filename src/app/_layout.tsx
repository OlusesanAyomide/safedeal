import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  DarkTheme,
  DefaultTheme,
  type Href,
  Slot,
  ThemeProvider,
  useGlobalSearchParams,
  useRouter,
  useSegments,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { useColorScheme } from "react-native";

import { AuthProvider, useAuth } from "@/hooks/use-auth";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function RootNavigator() {
  const { session, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const { redirect } = useGlobalSearchParams<{ redirect?: string }>();

  useEffect(() => {
    if (isLoading) return;

    SplashScreen.hideAsync().catch((error) => {
      console.error("[RootNavigator] Failed to hide splash screen:", error);
    });

    const firstSegment = segments[0] as string | undefined;
    const inAuthGroup = firstSegment === "(auth)";
    const isPublicInvite = firstSegment === "deal";

    if (!session && !inAuthGroup && !isPublicInvite) {
      router.replace("/(auth)/login");
      return;
    }

    if (session && inAuthGroup) {
      const safeRedirect =
        typeof redirect === "string" && redirect.startsWith("/") && !redirect.startsWith("//")
          ? (redirect as Href)
          : "/";
      router.replace(safeRedirect);
    }
  }, [isLoading, redirect, router, segments, session]);

  if (isLoading) {
    return null;
  }

  return <Slot />;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
          <RootNavigator />
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
