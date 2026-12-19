"use client";

import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { KeepAwake } from "@capacitor-community/keep-awake";
import type { ResolvedTheme } from "./theme";

export function isNativePlatform(): boolean {
  return typeof window !== "undefined" && Capacitor.isNativePlatform();
}

/**
 * Syncs Android/iOS native status bar background & icon contrast
 * with Kanso's matte Dark (#0B0B0C) / Light (#F8F8F9) theme.
 */
export async function syncNativeStatusBar(
  resolvedTheme: ResolvedTheme,
): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    if (resolvedTheme === "dark") {
      await StatusBar.setBackgroundColor({ color: "#0B0B0C" });
      await StatusBar.setStyle({ style: Style.Dark });
    } else {
      await StatusBar.setBackgroundColor({ color: "#F8F8F9" });
      await StatusBar.setStyle({ style: Style.Light });
    }
  } catch {
    // Ignore on platforms/versions where StatusBar API is unavailable
  }
}

/**
 * Keeps the device screen awake while the Focus timer is actively running.
 */
export async function setNativeKeepAwake(keepAwake: boolean): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    if (keepAwake) {
      await KeepAwake.keepAwake();
    } else {
      await KeepAwake.allowSleep();
    }
  } catch {
    // Ignore if plugin unsupported
  }
}
