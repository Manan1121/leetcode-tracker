"use client";

import { SessionProvider } from "next-auth/react";
import { ThemeProvider, useTheme } from "next-themes";
import { Toaster } from "sonner";
import { CommandProvider } from "./command";

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      position="bottom-center"
      mobileOffset={{ bottom: 84 }}
      toastOptions={{ style: { background: "var(--surface)", color: "var(--ink)", border: "1px solid var(--line)", fontFamily: "inherit", fontSize: 14 } }}
    />
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <CommandProvider>{children}</CommandProvider>
        <ThemedToaster />
      </ThemeProvider>
    </SessionProvider>
  );
}
