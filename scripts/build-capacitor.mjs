import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const apiDir = path.join(rootDir, "src", "app", "api");
const stashDir = path.join(rootDir, ".capacitor-api-stash");

let moved = false;

function restoreApiDir() {
  if (moved && fs.existsSync(stashDir)) {
    fs.renameSync(stashDir, apiDir);
    moved = false;
  }
}

try {
  // Temporarily hide Next.js server Route Handlers during static export (`output: 'export'`).
  // Android APK calls the deployed web `/api/sync/*` endpoints via NEXT_PUBLIC_SYNC_API_BASE.
  if (fs.existsSync(apiDir)) {
    if (fs.existsSync(stashDir)) {
      fs.rmSync(stashDir, { recursive: true, force: true });
    }
    fs.renameSync(apiDir, stashDir);
    moved = true;
  }

  const result = spawnSync("npx", ["next", "build", "--webpack"], {
    stdio: "inherit",
    env: {
      ...process.env,
      CAPACITOR_BUILD: "true",
      NEXT_PUBLIC_SYNC_API_BASE:
        process.env.NEXT_PUBLIC_SYNC_API_BASE || "https://kanso-daily.vercel.app",
    },
  });

  if (result.status !== 0) {
    process.exitCode = result.status ?? 1;
  }
} finally {
  restoreApiDir();
}
