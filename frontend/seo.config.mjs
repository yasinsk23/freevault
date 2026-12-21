export const DEFAULT_SITE_URL = "https://freevault.pages.dev";

// Set SITE_URL in the Cloudflare Pages build environment when a custom domain goes live.
export const SITE_URL = (process.env.SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, "");

export const INDEXNOW_KEY =
  process.env.INDEXNOW_KEY || "1c5abb268023dabda4cba56012cd3067";
