/**
 * Parses a folder id out of a route param.
 *
 * Deliberately stricter than `Number()`, which happily turns "", " ", "0x10" and
 * "Infinity" into numbers — none of which should ever reach a database query.
 * Returns null for anything that is not a plain non-negative integer, and the
 * caller renders a 404.
 */
export function parseFolderId(raw: string | undefined | null): number | null {
  if (typeof raw !== "string") return null;

  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;

  const id = Number(trimmed);
  return Number.isSafeInteger(id) ? id : null;
}
