import { describe, expect, test } from "vitest";
import { createFolderInput, firstIssue, itemId, itemName, NAME_MAX_LENGTH, renameInput } from "~/lib/action-input";

// Server actions accept any payload over HTTP, so these schemas are the only
// thing between a crafted request and the database.
describe("itemName", () => {
  test("trims surrounding whitespace", () => {
    expect(itemName.parse("  report.pdf  ")).toBe("report.pdf");
  });

  test("rejects empty and whitespace-only names", () => {
    expect(itemName.safeParse("").success).toBe(false);
    expect(itemName.safeParse("   ").success).toBe(false);
  });

  test("accepts the maximum length and rejects one more", () => {
    expect(itemName.safeParse("a".repeat(NAME_MAX_LENGTH)).success).toBe(true);
    expect(itemName.safeParse("a".repeat(NAME_MAX_LENGTH + 1)).success).toBe(false);
  });

  test("rejects path separators and control characters", () => {
    for (const bad of ["a/b", "a\b", "line\nbreak", "tab\there"]) {
      expect(itemName.safeParse(bad).success).toBe(false);
    }
  });

  test("keeps unicode names", () => {
    expect(itemName.parse("تقرير ٢٠٢٦")).toBe("تقرير ٢٠٢٦");
  });
});

describe("itemId", () => {
  test("accepts positive integers only", () => {
    expect(itemId.safeParse(7).success).toBe(true);
    for (const bad of [0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1, "7"]) {
      expect(itemId.safeParse(bad).success).toBe(false);
    }
  });
});

describe("action inputs", () => {
  test("rename and create-folder parse a valid payload", () => {
    expect(renameInput.parse({ name: " notes ", id: 3 })).toEqual({ name: "notes", id: 3 });
    expect(createFolderInput.parse({ name: "Docs", parentId: 1 })).toEqual({ name: "Docs", parentId: 1 });
  });

  test("firstIssue returns a readable message", () => {
    const result = renameInput.safeParse({ name: "", id: 3 });
    expect(result.success).toBe(false);
    if (!result.success) expect(firstIssue(result.error)).toBe("Name can't be empty");
  });
});
