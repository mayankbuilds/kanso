import type { NextConfig } from "next";
import withPWAInit from "@ducanh2912/next-pwa";

const isCapacitorBuild = process.env.CAPACITOR_BUILD === "true";

const withPWA = withPWAInit({
  dest: "public",
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: true,
  disable: process.env.NODE_ENV === "development" || isCapacitorBuild,
});

const nextConfig: NextConfig = {
  ...(isCapacitorBuild
    ? {
        output: "export",
        images: {
          unoptimized: true,
        },
        trailingSlash: true,
      }
    : {}),
};

export default withPWA(nextConfig);
