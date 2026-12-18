const CLIENT_ID_KEY = "freevault:client-id:v1";
const DOWNLOADS_KEY = "freevault:pending-ratings:v1";
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

function randomId() {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // Fall through to the timestamp-based identifier below.
  }
  return `fv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

// A new module load happens on every full page visit. Downloads recorded in
// the current visit are not prompted until a later visit loads the site again.
const VISIT_ID = randomId();

function storage() {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function readList() {
  try {
    const raw = storage()?.getItem(DOWNLOADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.slug === "string" &&
        item.slug &&
        typeof item.name === "string",
    );
  } catch {
    return [];
  }
}

function writeList(list) {
  try {
    storage()?.setItem(DOWNLOADS_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    // Storage can be unavailable in private mode; rating prompts simply stay off.
  }
}

export function getClientId() {
  try {
    const existing = storage()?.getItem(CLIENT_ID_KEY);
    if (existing && /^[A-Za-z0-9_-]{8,64}$/.test(existing)) return existing;
    const created = randomId().replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
    storage()?.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    return randomId().replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
  }
}

export function recordDownload(app) {
  if (!app?.slug) return;
  const list = readList().filter((item) => item.slug !== app.slug);
  list.unshift({
    slug: app.slug,
    name: app.name || app.slug,
    downloadedAt: Date.now(),
    visitId: VISIT_ID,
  });
  writeList(list);
}

export function getPendingRatingDownloads(now = Date.now()) {
  return readList().filter(
    (item) =>
      item.visitId !== VISIT_ID &&
      (!item.snoozedUntil || item.snoozedUntil <= now),
  );
}

export function snoozeRatingPrompt(slug) {
  const now = Date.now();
  writeList(
    readList().map((item) =>
      item.slug === slug ? { ...item, snoozedUntil: now + SNOOZE_MS } : item,
    ),
  );
}

export function markAppRated(slug) {
  writeList(readList().filter((item) => item.slug !== slug));
}

export function clearPendingRatings() {
  writeList([]);
}
