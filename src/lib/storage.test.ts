import { describe, expect, test } from "vitest";
import {
  ACCOUNT_STORAGE_LIMIT_BYTES,
  USER_STORAGE_QUOTA_BYTES,
  checkQuota,
  deriveFileKey,
  formatBytes,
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
