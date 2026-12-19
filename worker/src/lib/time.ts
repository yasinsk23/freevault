const FRACTION_RE = /\.(\d{3})\d+/;

/**
 * Convert a Date (or timestamp) to the SQLite/UTC text format used by the
 * original SQLAlchemy database so lexicographic date ordering keeps working.
 */
export function toSqlDate(value: Date | string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().replace("T", " ").replace("Z", "000");
}

export function nowSql(now: Date = new Date()): string {
  return toSqlDate(now) as string;
}

export function nowIso(now: Date = new Date()): string {
  return now.toISOString();
}

/** Convert a stored database timestamp to an ISO-8601 UTC string. */
export function sqlToIso(value: string | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  let text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return `${text}T00:00:00Z`;
  }
  text = text.replace(" ", "T");
  if (!/[zZ]$|[+-]\d{2}:?\d{2}$/.test(text)) {
    text = `${text}Z`;
  }
  return text;
}

/** Parse a stored SQLite date or ISO value into epoch milliseconds. */
export function parseDateMs(value: string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  let text = String(value).trim().replace(" ", "T");
  text = text.replace(FRACTION_RE, ".$1");
  if (!/[zZ]$|[+-]\d{2}:?\d{2}$/.test(text)) {
    text = `${text}Z`;
  }
  const parsed = Date.parse(text);
  return Number.isNaN(parsed) ? null : parsed;
}

/** Format a stored SQLite timestamp like Python's naive datetime.isoformat(). */
export function naiveIso(value: string | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  let text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return `${text}T00:00:00`;
  text = text.replace(" ", "T");
  // Drop a timezone suffix for compatibility with naive SQLite values.
  text = text.replace(/(Z|[+-]\d{2}:?\d{2})$/, "");
  const match = /^(.*?)(?:\.(\d+))?$/.exec(text);
  if (!match) return text;
  const base = match[1];
  const fraction = match[2];
  if (!fraction) return base;
  const micros = fraction.slice(0, 6).padEnd(6, "0");
  return micros === "000000" ? base : `${base}.${micros}`;
}

/** ISO-8601 string with a trailing Z for aware UTC "now" timestamps. */
export function awareIso(date: Date): string {
  return date.toISOString();
}

export function parseGithubDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const text = String(value);
  const parsed = new Date(/[zZ]$|[+-]\d{2}:?\d{2}$/.test(text) ? text : `${text}Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
