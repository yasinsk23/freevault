/** Project-health classification with deterministic thresholds. */

import { parseDateMs } from "./time";

export const ACTIVE_DAYS = 90;
export const MAINTAINED_DAYS = 365;
export const LOW_ACTIVITY_DAYS = 730;

export const HEALTH_RULES: Record<string, string> = {
  active: `Code activity within ${ACTIVE_DAYS} days or a release within 180 days.`,
  maintained: `Code or release activity within ${MAINTAINED_DAYS} days.`,
  low_activity: `Latest code or release activity is ${MAINTAINED_DAYS}-${LOW_ACTIVITY_DAYS} days old.`,
  inactive: `No code or release activity in more than ${LOW_ACTIVITY_DAYS} days.`,
  archived: "The repository owner has archived the project.",
  unknown: "Insufficient activity metadata was available for a reliable classification.",
};

export const HEALTH_LABELS: Record<string, string> = {
  active: "Active",
  maintained: "Maintained",
  low_activity: "Low activity",
  inactive: "Inactive",
  archived: "Archived",
  unknown: "Unknown",
};

export function classifyHealth(input: {
  isArchived: boolean;
  lastActivity: string | Date | null;
  latestRelease?: string | Date | null;
  now?: Date;
}): string {
  if (input.isArchived) return "archived";
  const now = input.now ?? new Date();
  const activity =
    input.lastActivity instanceof Date
      ? input.lastActivity.getTime()
      : parseDateMs(input.lastActivity);
  const release =
    input.latestRelease instanceof Date
      ? input.latestRelease.getTime()
      : parseDateMs(input.latestRelease);
  if (activity === null && release === null) return "unknown";
  const candidates = [activity, release].filter((value): value is number => value !== null);
  const newest = Math.max(...candidates);
  const ageDays = Math.floor((now.getTime() - newest) / (24 * 60 * 60 * 1000));
  if (ageDays <= ACTIVE_DAYS) return "active";
  if (release !== null && Math.floor((now.getTime() - release) / (24 * 60 * 60 * 1000)) <= 180) {
    return "active";
  }
  if (ageDays <= MAINTAINED_DAYS) return "maintained";
  if (ageDays <= LOW_ACTIVITY_DAYS) return "low_activity";
  return "inactive";
}
