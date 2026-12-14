import { type ReactNode, createContext, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { isThemeMode, resolveTheme, type ThemeMode } from "@mybiblelog/shared";
import { appStorage } from "@/src/storage/keys";
import { type ColorSchemeName, colorsByScheme } from "./tokens/colors";
import { type Gradients, gradientsByScheme } from "./tokens/gradients";
import { type Shadows, makeShadows } from "./tokens/shadows";

export type { ThemeMode };

type ThemeContextValue = {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  scheme: ColorSchemeName;
  colors: (typeof colorsByScheme)[ColorSchemeName];
  /**
   * Semantic elevation roles for the active scheme. Shadow *ink* is themed, so
   * unlike spacing/radius these can't be imported statically — see `shadows.ts`.
   */
  shadows: Shadows;
  gradients: Gradients;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({
  children,
  initialMode = "system",
}: {
  children: ReactNode;
  /**
   * Starting mode before the persisted value loads. Defaults to "system";
   * pass an explicit mode to pin the scheme (tests, previews).
   */
  initialMode?: ThemeMode;
}) {
  const systemScheme = useColorScheme(); // "light" | "dark" | null
  const [mode, setModeState] = useState<ThemeMode>(initialMode);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const stored = await appStorage.get("themeMode");
        if (isMounted && isThemeMode(stored)) setModeState(stored);
      } catch (err) {
        console.warn("Failed to load theme mode", err);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    void appStorage.set("themeMode", mode);
  }, [mode]);

  const scheme: ColorSchemeName = resolveTheme(mode, systemScheme);
  const colors = colorsByScheme[scheme];
  const gradients = gradientsByScheme[scheme];
  const shadows = useMemo(() => makeShadows(colors), [colors]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      setMode: (next) => setModeState(next),
      scheme,
      colors,
      shadows,
      gradients,
    }),
    [colors, gradients, mode, scheme, shadows]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
