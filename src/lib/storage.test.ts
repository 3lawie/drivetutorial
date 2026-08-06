import { describe, expect, test } from "vitest";
import {
  ACCOUNT_STORAGE_LIMIT_BYTES,
  USER_STORAGE_QUOTA_BYTES,
  checkQuota,
  deriveFileKey,
  formatBytes,
  storageUsage,
} from "~/lib/storage";

const MB = 1024 * 1024;
const GB = 1024 * MB;

describe("formatBytes", () => {
  // Expected values are known literals, not recomputed the way the code does.
  test("reports zero", () => {
    expect(formatBytes(0)).toBe("0 B");
  });

  test("scales through each unit", () => {
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(5242880)).toBe("5.0 MB");
    expect(formatBytes(2147483648)).toBe("2.0 GB");
  });

  test("drops the decimal once the number is big enough to not need it", () => {
    expect(formatBytes(15728640)).toBe("15 MB");
  });
});

describe("checkQuota", () => {
  test("allows an upload that lands exactly on the limit", () => {
    const result = checkQuota({
      usedBytes: 90,
      incomingBytes: 10,
      limitBytes: 100,
      label: "Your storage",
    });

    expect(result.allowed).toBe(true);
  });

  test("blocks an upload that would cross the limit", () => {
    const result = checkQuota({
      usedBytes: 90,
      incomingBytes: 20,
      limitBytes: 100,
      label: "Your storage",
    });

    expect(result.allowed).toBe(false);
  });

  test("tells the user how much room is actually left", () => {
    const result = checkQuota({
      usedBytes: 255 * MB,
      incomingBytes: 5 * MB,
      limitBytes: 256 * MB,
      label: "Your storage",
    });

    expect(result.message).toContain("1.0 MB");
    expect(result.message).toContain("Your storage");
  });

  test("reports no room left rather than negative room when already over", () => {
    const result = checkQuota({
      usedBytes: 300,
      incomingBytes: 10,
      limitBytes: 100,
      label: "App storage",
    });

    expect(result.allowed).toBe(false);
    expect(result.message).toContain("0 B");
    expect(result.message).not.toContain("-");
  });
});

describe("deriveFileKey", () => {
  // Decides whether deleting a row also reclaims the blob from UploadThing.
  // Get it wrong and storage leaks against the account cap forever.
  test("uses the stored key when the row has one", () => {
    expect(deriveFileKey({ fileKey: "abc123", url: "https://xyz.ufs.sh/f/ignored" })).toBe(
      "abc123",
    );
  });

  test("recovers the key from a legacy row's URL on any CDN subdomain", () => {
    expect(deriveFileKey({ fileKey: null, url: "https://xyz789.ufs.sh/f/KEY123" })).toBe("KEY123");
  });

  test("returns null when the URL is not an UploadThing file", () => {
    expect(deriveFileKey({ fileKey: null, url: "https://example.com/nope" })).toBeNull();
  });

  test("returns null rather than an empty key when the URL has no key segment", () => {
    expect(deriveFileKey({ fileKey: null, url: "https://xyz789.ufs.sh/f/" })).toBeNull();
  });
});

describe("storage limits", () => {
  // UploadThing's free plan caps the whole account at 2 GB. A per-user quota at
  // that same value would let one user consume the entire plan, after which
  // every other user's upload fails inside UploadThing with an opaque error.
  test("per-user quota leaves room for multiple users inside the account cap", () => {
    expect(USER_STORAGE_QUOTA_BYTES).toBeLessThan(ACCOUNT_STORAGE_LIMIT_BYTES);
    expect(ACCOUNT_STORAGE_LIMIT_BYTES / USER_STORAGE_QUOTA_BYTES).toBeGreaterThanOrEqual(4);
  });

  test("account cap matches the UploadThing free plan", () => {
    expect(ACCOUNT_STORAGE_LIMIT_BYTES).toBe(2 * GB);
  });
});

describe("storageUsage", () => {
  test("reports used, remaining and percentage for ordinary usage", () => {
    const usage = storageUsage({ usedBytes: 96 * MB, limitBytes: 256 * MB });

    expect(usage.usedBytes).toBe(96 * MB);
    expect(usage.limitBytes).toBe(256 * MB);
    expect(usage.remainingBytes).toBe(160 * MB);
    expect(usage.percentUsed).toBe(37);
    expect(usage.level).toBe("ok");
    expect(usage.label).toBe("96 MB of 256 MB used");
  });

  test("warns from 90% of the quota", () => {
    const usage = storageUsage({ usedBytes: 230.4 * MB, limitBytes: 256 * MB });

    expect(usage.percentUsed).toBe(90);
    expect(usage.level).toBe("warning");
  });

  test("stays 'ok' just below the warning threshold", () => {
    expect(storageUsage({ usedBytes: 229 * MB, limitBytes: 256 * MB }).level).toBe("ok");
  });

  test("is 'full' only when the quota is genuinely gone", () => {
    const exhausted = storageUsage({ usedBytes: 256 * MB, limitBytes: 256 * MB });
    expect(exhausted.level).toBe("full");
    expect(exhausted.percentUsed).toBe(100);
    expect(exhausted.remainingBytes).toBe(0);
  });

  test("never shows 100% while space remains", () => {
    // Rounding would report 100% here; flooring must not.
    const nearlyFull = storageUsage({ usedBytes: 256 * MB - 1, limitBytes: 256 * MB });

    expect(nearlyFull.percentUsed).toBe(99);
    expect(nearlyFull.level).toBe("warning");
    expect(nearlyFull.remainingBytes).toBe(1);
  });

  test("clamps an over-quota account instead of going negative", () => {
    const over = storageUsage({ usedBytes: 300 * MB, limitBytes: 256 * MB });

    expect(over.percentUsed).toBe(100);
    expect(over.level).toBe("full");
    expect(over.remainingBytes).toBe(0);
  });

  test("treats a zero limit as full rather than dividing by zero", () => {
    const usage = storageUsage({ usedBytes: 100, limitBytes: 0 });

    expect(usage.percentUsed).toBe(100);
    expect(usage.level).toBe("full");
    expect(usage.remainingBytes).toBe(0);
    expect(usage.label).toBe("100 B of 0 B used");
  });

  test("treats a negative limit as full", () => {
    const usage = storageUsage({ usedBytes: 10, limitBytes: -100 });

    expect(usage.percentUsed).toBe(100);
    expect(usage.level).toBe("full");
    expect(usage.remainingBytes).toBe(0);
  });

  test("treats negative usage as empty", () => {
    const usage = storageUsage({ usedBytes: -50, limitBytes: 256 * MB });

    expect(usage.usedBytes).toBe(0);
    expect(usage.percentUsed).toBe(0);
    expect(usage.level).toBe("ok");
    expect(usage.remainingBytes).toBe(256 * MB);
  });

  test("the real user quota renders as a whole allowance", () => {
    expect(storageUsage({ usedBytes: 0, limitBytes: USER_STORAGE_QUOTA_BYTES }).label).toBe(
      "0 B of 256 MB used",
    );
  });
});
