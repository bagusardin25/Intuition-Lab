import { execFileSync } from "node:child_process";
import type { NextConfig } from "next";

/** The version of the lab, for the files people save in the test with real people. "-dirty": built with changes that were not committed. */
function commit() {
  // LAB_COMMIT is for a host that gets the files without git: vercel deploy --build-env LAB_COMMIT=<hash>
  const given = process.env.LAB_COMMIT || process.env.VERCEL_GIT_COMMIT_SHA;
  if (given) return given;
  try {
    return execFileSync("git", ["describe", "--always", "--dirty", "--abbrev=40", "--exclude=*"], { encoding: "utf8" }).trim();
  } catch {
    return "unknown"; // no git here
  }
}

const nextConfig: NextConfig = {
  env: { LAB_COMMIT: commit() },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
