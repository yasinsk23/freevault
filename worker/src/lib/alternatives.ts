/** Curated paid-app switch list matched against real catalog tags. */

import { all, hydrateApps } from "./db";
import { appCard } from "./serializers";
import type { ApplicationRow } from "./types";

export const SWITCHES: Array<{ product: string; tag: string; summary: string }> = [
  { product: "Adobe Photoshop", tag: "photoshop alternative", summary: "Layer-based photo editing and compositing." },
  { product: "Adobe Illustrator", tag: "illustrator alternative", summary: "Vector artwork, logos, and SVG editing." },
  { product: "Microsoft Office", tag: "microsoft office alternative", summary: "Documents, spreadsheets, and presentations." },
  { product: "Notion", tag: "notion alternative", summary: "Notes, wikis, databases, and project pages." },
  { product: "Adobe Premiere Pro", tag: "premiere pro alternative", summary: "Multi-track video editing for creators." },
  { product: "Postman", tag: "postman alternative", summary: "API requests and test collections." },
  { product: "LastPass / 1Password", tag: "lastpass alternative", summary: "Encrypted password vaults you control." },
  { product: "WhatsApp", tag: "whatsapp alternative", summary: "Private, end-to-end encrypted messaging." },
  { product: "Dropbox / Google Drive sync", tag: "dropbox alternative", summary: "Direct device-to-device file synchronization." },
  { product: "AirDrop", tag: "airdrop alternative", summary: "Local file transfer across phones and computers." },
  { product: "ChatGPT Plus", tag: "chatgpt alternative", summary: "Local models and private AI workflows." },
  { product: "Visual Studio Code", tag: "vs code alternative", summary: "A familiar editor without telemetry." },
];

function normalize(value: string): string {
  return value
    .toLowerCase()
    .split("")
    .map((character) => (/[a-z0-9]/.test(character) ? character : " "))
    .join("")
    .split(/\s+/)
    .filter(Boolean)
    .join(" ");
}

export async function buildAlternativeGroups(
  db: D1Database,
): Promise<Array<Record<string, unknown>>> {
  const rows = await all<ApplicationRow>(
    db,
    `SELECT * FROM applications WHERE verification_status = 'published'
     ORDER BY stars DESC, name ASC`,
  );
  const apps = await hydrateApps(db, rows);
  const normalizedTags = new Map<number, string[]>();
  for (const app of apps) {
    normalizedTags.set(
      app.app.id,
      app.tags.map((tag) => normalize(tag.tag_name)),
    );
  }
  const groups: Array<Record<string, unknown>> = [];
  for (const entry of SWITCHES) {
    const wanted = normalize(entry.tag);
    const matched = apps.filter((app) =>
      (normalizedTags.get(app.app.id) || []).some(
        (tag) => tag.includes(wanted) || wanted.includes(tag),
      ),
    );
    groups.push({
      product: entry.product,
      tag: entry.tag,
      summary: entry.summary,
      apps: matched.slice(0, 6).map(appCard),
    });
  }
  return groups;
}
