/**
 * Storage accounting shared by the upload route, the delete path, and the UI.
 *
 * Two limits, not one. UploadThing's free plan caps the whole *account* at 2 GB;
 * a per-user quota set to that same number would let a single user consume the
 * entire plan, after which everyone else's uploads fail inside UploadThing with
 * an opaque error instead of a message we control.
 */

/** UploadThing free plan ceiling for the entire app. */
export const ACCOUNT_STORAGE_LIMIT_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB

/** Per-user allowance, sized so several users fit inside the account ceiling. */
export const USER_STORAGE_QUOTA_BYTES = 256 * 1024 * 1024; // 256 MB

/** Human-readable byte size, e.g. "5.0 MB", "15 MB", "2.0 GB". */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const size = bytes / Math.pow(1024, i);
  return `${size.toFixed(size >= 10 ? 0 : 1)} ${units[i]}`;
}

/**
 * The UploadThing key for a stored file, or null if it cannot be determined.
 *
 * Every upload since the route started persisting `fileKey` has one. Legacy rows
 * predate that, so fall back to the URL — matching any CDN subdomain rather than
 * the single hardcoded host this used to check. Returning null means "delete the
 * row but leave the blob alone", since we have nothing safe to delete remotely.
 */
export function deriveFileKey(file: { fileKey: string | null; url: string }): string | null {
  if (file.fileKey) return file.fileKey;
  // Note: an empty segment (".../f/") must become null, so this cannot collapse
  // to `?? null` — that only catches null/undefined, not "".
  const key = file.url.split("/f/")[1];
  if (!key) return null;
  return key;
}

export type QuotaResult = { allowed: boolean; message?: string };

/**
 * Decides whether an upload fits. Pure — callers supply the current usage, so
 * this works for both the per-user quota and the account-wide ceiling.
 */
export function checkQuota(input: {
  usedBytes: number;
  incomingBytes: number;
  limitBytes: number;
  label: string;
}): QuotaResult {
  const { usedBytes, incomingBytes, limitBytes, label } = input;

  if (usedBytes + incomingBytes <= limitBytes) {
    return { allowed: true };
  }

  // Clamp at zero: an account already over its limit must not report negative
  // remaining space.
  const remaining = Math.max(0, limitBytes - usedBytes);

  return {
    allowed: false,
    message:
      `${label} limit reached. ${formatBytes(remaining)} of ${formatBytes(limitBytes)} remaining, ` +
      `but this upload needs ${formatBytes(incomingBytes)}.`,
  };
}
