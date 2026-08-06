import { describe, expect, test } from "vitest";
import { parseFolderId } from "~/lib/folder-id";

// This guards the boundary between "render a 404" and "run a database query
// with this value". Anything that slips through reaches the DB layer.
describe("parseFolderId", () => {
  test("accepts a plain id", () => {
    expect(parseFolderId("12")).toBe(12);
  });

  test("tolerates surrounding whitespace from the URL", () => {
    expect(parseFolderId(" 12 ")).toBe(12);
  });

  test("rejects non-numeric input", () => {
    expect(parseFolderId("abc")).toBeNull();
  });

  test("rejects negative ids", () => {
    expect(parseFolderId("-1")).toBeNull();
  });

  test("rejects fractional ids", () => {
    expect(parseFolderId("1.5")).toBeNull();
  });

  test("rejects empty and missing input", () => {
    expect(parseFolderId("")).toBeNull();
    expect(parseFolderId(undefined)).toBeNull();
  });

  test("rejects values that Number() would silently coerce", () => {
    // Number("") is 0 and Number(" ") is 0 — both must not become folder 0.
    expect(parseFolderId(" ")).toBeNull();
    expect(parseFolderId("Infinity")).toBeNull();
    expect(parseFolderId("0x10")).toBeNull();
  });
});
