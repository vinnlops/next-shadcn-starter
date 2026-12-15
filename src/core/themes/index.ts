"use client";
import { useEffect } from "react";
import { useTheme as useMode } from "next-themes";
import { create } from "zustand";
import { appearance } from "./settings.generated";

const { themes, defaultTheme, palettes, base } = appearance;
const modes = ["system", "light", "dark"] as const;
type Mode = (typeof modes)[number];
type Theme = keyof typeof palettes;
type Token = keyof typeof base.light | (string & {});
type Tokens = Record<string, string>;
const usePalette = create<{ theme: Theme; ready: boolean; overrides: Tokens }>(() => ({
  theme: defaultTheme,
  ready: false,
  overrides: {},
}));
function valid(value: string | null): value is Theme {
  return !!value && Object.hasOwn(palettes, value);
}
function setTheme(theme: Theme) {
  if (!valid(theme)) throw Error("Tema não encontrado");
  usePalette.setState({ theme, overrides: {} });
  try {
    localStorage.setItem("starter.palette", theme);
  } catch {
    /* Preferência apenas em memória. */
  }
}
export function PaletteSync() {
  const { theme, overrides } = usePalette();
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("starter.palette");
    } catch {
      /* Armazenamento desabilitado. */
    }
    usePalette.setState({ ready: true, theme: valid(saved) ? saved : defaultTheme });
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    const previous = Object.keys(overrides).map((key) => [key, root.style.getPropertyValue("--" + key)]);
    for (const [key, value] of Object.entries(overrides)) root.style.setProperty("--" + key, value);
    return () => {
      for (const [key, value] of previous) root.style.setProperty("--" + key, value);
    };
  }, [theme, overrides]);
  return null;
}
export function useTheme() {
  const { theme: preference, resolvedTheme, setTheme: set } = useMode();
  const theme = usePalette((s) => s.theme),
    isReady = usePalette((s) => s.ready);
  const mode: Mode = isReady && (preference === "light" || preference === "dark") ? preference : "system";
  const resolvedMode = isReady && resolvedTheme === "dark" ? "dark" : "light";
  return {
    theme,
    themes,
    mode,
    modes,
    defaultTheme,
    resolvedMode:resolvedMode as 'light'|'dark',
    isReady,
    isDark: resolvedMode === "dark",
    isLight: resolvedMode === "light",
    isSystem: mode === "system",
    setTheme,
    setMode: (value: Mode) => set(value),
    toggleMode: () => set(resolvedMode === "dark" ? "light" : "dark"),
    resetTheme: () => {
      setTheme(defaultTheme);
      set("system");
    },
  };
}
function setTokens(values: Tokens) {
  for (const [key, value] of Object.entries(values)) {
    if (
      !/^[a-z][a-z0-9-]*$/.test(key) ||
      !value ||
      !CSS.supports(
        key === "radius" ? "border-radius" : Object.hasOwn(base.light, key) ? "color" : "--" + key,
        value,
      )
    )
      throw Error("Token inválido: " + key);
  }
  usePalette.setState((s) => ({ overrides: { ...s.overrides, ...values } }));
}
export function useTokens() {
  const { theme, resolvedMode } = useTheme();
  const overrides = usePalette((s) => s.overrides);
  const tokens: Tokens = {
    ...base.light,
    ...base[resolvedMode],
    ...palettes[theme][resolvedMode],
    ...overrides,
  };
  const colors = Object.fromEntries(
    Object.entries(tokens).filter(([k, v]) => k !== "radius" && !/^[\d.]+(px|rem|em|%)$/.test(v)),
  );
  return {
    tokens,
    colors,
    radius: tokens.radius,
    getToken: (key: Token) => tokens[key],
    setToken: (key: Token, value: string) => setTokens({ [key]: value }),
    setTokens,
    resetToken: (key: Token) =>
      usePalette.setState((s) => {
        const overrides = { ...s.overrides };
        delete overrides[key];
        return { overrides };
      }),
    resetTokens: () => usePalette.setState({ overrides: {} }),
  };
}
