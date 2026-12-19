import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import type { PluginListenerHandle } from "@capacitor/core";
import { isNativePlatform } from "./native";
import {
  KansoSnapshot,
  createKansoSnapshot,
  validateSnapshot,
  STORAGE_KEYS,
  getLocal,
  setLocal,
} from "./storage";

export interface GoogleOAuthTokenResponse {
  access_token: string;
  error?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
}

export interface GoogleOAuthTokenClient {
  requestAccessToken: (options?: { prompt?: string }) => void;
}

export interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (resp: GoogleOAuthTokenResponse) => void;
  }) => GoogleOAuthTokenClient;
}

export interface GoogleNamespace {
  accounts: {
    oauth2: GoogleAccountsOAuth2;
  };
}

declare global {
  interface Window {
    google?: GoogleNamespace;
  }
}

const CANONICAL_BACKUP_FILENAME = "kanso_snapshot.json";
const LEGACY_BACKUP_FILENAME = "streakflow_snapshot.json";
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.appdata";

const PKCE_VERIFIER_KEY = "kanso_oauth_pkce_verifier";
const PKCE_STATE_KEY = "kanso_oauth_pkce_state";

/**
 * Generates a cryptographically random URL-safe string for OAuth PKCE.
 */
function randomUrlSafeString(byteLength: number = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function createCodeChallenge(verifier: string): Promise<string> {
  const encoded = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  const bytes = new Uint8Array(digest);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/**
 * Computes Google's required reversed client ID redirect URI for native Android OAuth:
 * e.g. `123456-abc.apps.googleusercontent.com` -> `com.googleusercontent.apps.123456-abc:/oauth2redirect`
 */
function getNativeRedirectUri(clientId: string): string {
  const prefix = clientId.replace(".apps.googleusercontent.com", "");
  return `com.googleusercontent.apps.${prefix}:/oauth2redirect`;
}

export interface SyncState {
  isSignedIn: boolean;
  lastSyncedAt: string | null;
}

class GoogleDriveSync {
  private tokenClient: GoogleOAuthTokenClient | null = null;
  private accessToken: string | null = null;
  private autoSyncTimer: NodeJS.Timeout | null = null;
  private onAuthSuccess: ((token: string) => void) | null = null;
  private appUrlListener: PluginListenerHandle | null = null;

  /**
   * Initializes Google Drive OAuth:
   * - On Web: uses Google Identity Services (GIS) popup token client.
   * - On Capacitor Android: listens for the system browser PKCE deep link redirect.
   */
  initTokenClient(onSuccess: (token: string) => void) {
    if (typeof window === "undefined") return;
    this.onAuthSuccess = onSuccess;

    if (isNativePlatform()) {
      this.setupNativeOAuthListener();
      return;
    }

    if (!window.google) return;

    this.tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "",
      // Strict Option B: Drive appDataFolder only. No email or profile identity scopes.
      scope: DRIVE_SCOPE,
      callback: (resp: GoogleOAuthTokenResponse) => {
        if (resp.error) {
          console.error("Google Drive Auth error:", resp.error);
          return;
        }
        this.accessToken = resp.access_token;
        onSuccess(resp.access_token);
      },
    });
  }

  private async setupNativeOAuthListener() {
    if (this.appUrlListener) return;

    try {
      this.appUrlListener = await App.addListener(
        "appUrlOpen",
        async ({ url }) => {
          if (!url || !url.includes("oauth2redirect")) return;
          try {
            await Browser.close();
          } catch {}
          await this.handleNativeOAuthCallback(url);
        },
      );
    } catch (err) {
      console.warn("Failed to register native OAuth deep link listener:", err);
    }
  }

  private getNativeClientId(): string {
    return (
      process.env.NEXT_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ||
      process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
      ""
    );
  }

  private async handleNativeOAuthCallback(callbackUrl: string) {
    const clientId = this.getNativeClientId();
    if (!clientId) return;

    let parsed: URL;
    try {
      parsed = new URL(callbackUrl);
    } catch {
      console.error("Invalid OAuth callback URL:", callbackUrl);
      return;
    }

    const code = parsed.searchParams.get("code");
    const returnedState = parsed.searchParams.get("state");
    const error = parsed.searchParams.get("error");

    if (error) {
      console.error("Google Drive native OAuth error:", error);
      return;
    }

    const expectedState = sessionStorage.getItem(PKCE_STATE_KEY);
    const codeVerifier = sessionStorage.getItem(PKCE_VERIFIER_KEY);
    sessionStorage.removeItem(PKCE_STATE_KEY);
    sessionStorage.removeItem(PKCE_VERIFIER_KEY);

    if (!code || !codeVerifier || (expectedState && returnedState !== expectedState)) {
      console.error("Google Drive PKCE validation failed.");
      return;
    }

    const redirectUri = getNativeRedirectUri(clientId);

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        code,
        code_verifier: codeVerifier,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }).toString(),
    });

    if (!tokenRes.ok) {
      console.error("Google token exchange failed:", tokenRes.status);
      return;
    }

    const tokenData = (await tokenRes.json()) as GoogleOAuthTokenResponse;
    if (tokenData.access_token) {
      this.accessToken = tokenData.access_token;
      this.onAuthSuccess?.(tokenData.access_token);
    }
  }

  async requestLogin() {
    if (isNativePlatform()) {
      const clientId = this.getNativeClientId();
      if (!clientId) {
        console.warn(
          "NEXT_PUBLIC_GOOGLE_ANDROID_CLIENT_ID is not configured for native OAuth.",
        );
        return;
      }

      await this.setupNativeOAuthListener();

      const codeVerifier = randomUrlSafeString(48);
      const codeChallenge = await createCodeChallenge(codeVerifier);
      const state = randomUrlSafeString(16);
      const redirectUri = getNativeRedirectUri(clientId);

      sessionStorage.setItem(PKCE_VERIFIER_KEY, codeVerifier);
      sessionStorage.setItem(PKCE_STATE_KEY, state);

      const authParams = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: DRIVE_SCOPE,
        code_challenge: codeChallenge,
        code_challenge_method: "S256",
        state,
        prompt: "select_account",
      });

      await Browser.open({
        url: `https://accounts.google.com/o/oauth2/v2/auth?${authParams.toString()}`,
      });
      return;
    }

    if (this.tokenClient) {
      this.tokenClient.requestAccessToken({ prompt: "" });
    } else {
      console.warn("Google Drive token client not initialized");
    }
  }

  isAuthenticated(): boolean {
    return Boolean(this.accessToken);
  }

  /**
   * Search for backup files in the private appDataFolder.
   * Checks canonical kanso_snapshot.json first, then falls back to legacy streakflow_snapshot.json.
   */
  private async findBackupFile(): Promise<{ id: string; name: string } | null> {
    if (!this.accessToken) throw new Error("Not authenticated with Google Drive");

    const queryCanonical = encodeURIComponent(
      `name = '${CANONICAL_BACKUP_FILENAME}' and 'appDataFolder' in parents and trashed = false`,
    );
    const resCanonical = await fetch(
      `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${queryCanonical}&fields=files(id,name)`,
      {
        headers: { Authorization: `Bearer ${this.accessToken}` },
      },
    );

    if (resCanonical.ok) {
      const data = await resCanonical.json();
      if (data.files && data.files.length > 0) {
        return { id: data.files[0].id, name: data.files[0].name };
      }
    }

    const queryLegacy = encodeURIComponent(
      `name = '${LEGACY_BACKUP_FILENAME}' and 'appDataFolder' in parents and trashed = false`,
    );
    const resLegacy = await fetch(
      `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${queryLegacy}&fields=files(id,name)`,
      {
        headers: { Authorization: `Bearer ${this.accessToken}` },
      },
    );

    if (resLegacy.ok) {
      const data = await resLegacy.json();
      if (data.files && data.files.length > 0) {
        return { id: data.files[0].id, name: data.files[0].name };
      }
    }

    return null;
  }

  /**
   * Upload or overwrite backup JSON in appDataFolder.
   * Always names newly created files kanso_snapshot.json.
   */
  async uploadSnapshot(customSnapshot?: KansoSnapshot): Promise<KansoSnapshot> {
    if (!this.accessToken) throw new Error("Not authenticated with Google Drive");

    const payload = customSnapshot || createKansoSnapshot();
    const existingFile = await this.findBackupFile();
    const fileContent = JSON.stringify(payload, null, 2);
    const blob = new Blob([fileContent], { type: "application/json" });

    if (existingFile) {
      const updateRes = await fetch(
        `https://www.googleapis.com/upload/drive/v3/files/${existingFile.id}?uploadType=media`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
            "Content-Type": "application/json",
          },
          body: blob,
        },
      );

      if (!updateRes.ok) {
        throw new Error(`Drive upload failed with status ${updateRes.status}`);
      }
    } else {
      const metadata = {
        name: CANONICAL_BACKUP_FILENAME,
        parents: ["appDataFolder"],
      };

      const formData = new FormData();
      formData.append(
        "metadata",
        new Blob([JSON.stringify(metadata)], { type: "application/json" }),
      );
      formData.append("file", blob);

      const createRes = await fetch(
        "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${this.accessToken}` },
          body: formData,
        },
      );

      if (!createRes.ok) {
        throw new Error(`Drive create failed with status ${createRes.status}`);
      }
    }

    const now = payload.synced_at;
    setLocal(STORAGE_KEYS.DRIVE_LAST_SYNC, now);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("kanso-drive-synced", { detail: { timestamp: now } }),
      );
      window.dispatchEvent(
        new CustomEvent("streakflow-drive-synced", { detail: { timestamp: now } }),
      );
    }

    return payload;
  }

  /**
   * Downloads and validates the backup snapshot from Google Drive without applying it.
   */
  async downloadSnapshot(): Promise<KansoSnapshot | null> {
    if (!this.accessToken) throw new Error("Not authenticated with Google Drive");

    const file = await this.findBackupFile();
    if (!file) return null;

    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`,
      {
        headers: { Authorization: `Bearer ${this.accessToken}` },
      },
    );

    if (!res.ok) {
      throw new Error(`Failed to download backup file (${res.status})`);
    }

    const raw = await res.json();
    const validated = validateSnapshot(raw);
    if (!validated.valid || !validated.snapshot) {
      throw new Error(
        validated.error || "Corrupted snapshot file downloaded from Drive",
      );
    }

    return validated.snapshot;
  }

  /**
   * Triggers background auto-sync if authenticated and enabled.
   * Includes conflict prevention: will not overwrite if remote snapshot has a newer timestamp.
   */
  async triggerAutoSync(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    const isAutoSync = getLocal<boolean>(STORAGE_KEYS.DRIVE_AUTOSYNC, false);
    if (!isAutoSync || !this.accessToken) return false;

    try {
      const remote = await this.downloadSnapshot();
      if (remote) {
        const localLastModified = getLocal<string | null>(
          STORAGE_KEYS.LAST_MODIFIED,
          null,
        );
        const localLastSync = getLocal<string | null>(
          STORAGE_KEYS.DRIVE_LAST_SYNC,
          null,
        );
        const localEffectiveTime = localLastModified || localLastSync;

        const remoteTime = new Date(remote.synced_at).getTime();
        const localTime = localEffectiveTime
          ? new Date(localEffectiveTime).getTime()
          : 0;

        if (remoteTime > localTime + 5000) {
          window.dispatchEvent(
            new CustomEvent("kanso-sync-conflict", {
              detail: {
                remoteSyncedAt: remote.synced_at,
                localLastModified: localEffectiveTime,
              },
            }),
          );
          return false;
        }
      }

      await this.uploadSnapshot();
      return true;
    } catch (err) {
      console.warn("Kanso Google Drive auto-sync error:", err);
      return false;
    }
  }

  /**
   * Debounced auto-sync scheduler.
   */
  scheduleAutoSync(delayMs: number = 3000) {
    if (this.autoSyncTimer) clearTimeout(this.autoSyncTimer);
    this.autoSyncTimer = setTimeout(() => {
      this.triggerAutoSync();
    }, delayMs);
  }
}

export const driveSync = new GoogleDriveSync();
