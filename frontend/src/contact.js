// Public operator and contact details. Keep the defaults aligned with the
// prerendered static pages in scripts/prerender.mjs.
const env = import.meta.env || {};

export const CONTACT_EMAIL = env.VITE_CONTACT_EMAIL || "";

export const REPOSITORY_URL = "https://github.com/yasinsk23/freevault";
export const CONTACT_URL = env.VITE_CONTACT_URL || `${REPOSITORY_URL}/issues`;
export const CONTACT_NEW_ISSUE_URL = `${CONTACT_URL.replace(/\/+$/, "")}/new`;

export const OPERATOR_NAME = "Yasin";
export const OPERATOR_PROFILE_URL = "https://github.com/yasinsk23";

export function contactHref() {
  return CONTACT_EMAIL ? `mailto:${CONTACT_EMAIL}` : CONTACT_URL;
}

export function contactLabel() {
  return CONTACT_EMAIL || CONTACT_URL.replace(/^https?:\/\//, "");
}
