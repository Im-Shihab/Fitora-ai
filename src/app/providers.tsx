import { useEffect, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "@/components/ui/toast";
import { useTheme } from "@/stores/theme";
import { AuthProvider } from "@/features/auth/auth-context";
import { ShoppingCloudSync } from "@/features/cart/shopping-cloud-sync";

const queryClient = new QueryClient();
export function AppProviders({ children }: { children: ReactNode }) {
  const theme = useTheme((state) => state.theme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return <QueryClientProvider client={queryClient}><ToastProvider><AuthProvider><ShoppingCloudSync />{children}</AuthProvider></ToastProvider></QueryClientProvider>;
}

