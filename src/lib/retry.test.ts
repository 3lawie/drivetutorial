import { describe, expect, test, vi } from "vitest";
import { retry } from "~/lib/retry";

/** A sleep that records its delays without spending them. */
const fakeSleep = () => vi.fn(async (_ms: number) => undefined);

describe("retry", () => {
  test("returns the value on first success without sleeping", async () => {
    const operation = vi.fn(async () => "ok");
    const sleep = fakeSleep();

    await expect(retry(operation, { sleep })).resolves.toBe("ok");
    expect(operation).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  test("retries after a failure and returns the eventual value", async () => {
    const operation = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("transient"))
      .mockResolvedValueOnce("recovered");
    const sleep = fakeSleep();

    await expect(retry(operation, { sleep })).resolves.toBe("recovered");
    expect(operation).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenNthCalledWith(1, 200);
  });

  test("backs off exponentially between attempts", async () => {
    const operation = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("one"))
      .mockRejectedValueOnce(new Error("two"))
      .mockResolvedValueOnce("three");
    const sleep = fakeSleep();

    await expect(retry(operation, { sleep })).resolves.toBe("three");
    expect(sleep).toHaveBeenNthCalledWith(1, 200);
    expect(sleep).toHaveBeenNthCalledWith(2, 400);
  });

  test("honours a custom base delay", async () => {
    const operation = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("one"))
      .mockRejectedValueOnce(new Error("two"))
      .mockResolvedValueOnce("three");
    const sleep = fakeSleep();

    await retry(operation, { sleep, baseDelayMs: 50 });
    expect(sleep).toHaveBeenNthCalledWith(1, 50);
    expect(sleep).toHaveBeenNthCalledWith(2, 100);
  });

  test("rethrows the last error, not the first, once exhausted", async () => {
    const first = new Error("first");
    const last = new Error("last");
    const operation = vi
      .fn<() => Promise<never>>()
      .mockRejectedValueOnce(first)
      .mockRejectedValueOnce(new Error("middle"))
      .mockRejectedValueOnce(last);
    const sleep = fakeSleep();

    await expect(retry(operation, { sleep })).rejects.toBe(last);
    expect(operation).toHaveBeenCalledTimes(3);
  });

  test("never sleeps after the final attempt", async () => {
    const operation = vi.fn<() => Promise<never>>().mockRejectedValue(new Error("always"));
    const sleep = fakeSleep();

    await expect(retry(operation, { sleep })).rejects.toThrow("always");
    // Three attempts, two gaps between them.
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  test("gives up immediately when shouldRetry rejects the error", async () => {
    const fatal = new Error("not found");
    const operation = vi.fn<() => Promise<never>>().mockRejectedValue(fatal);
    const sleep = fakeSleep();

    await expect(retry(operation, { sleep, shouldRetry: () => false })).rejects.toBe(fatal);
    expect(operation).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  test("attempts of 1 means a single try", async () => {
    const operation = vi.fn<() => Promise<never>>().mockRejectedValue(new Error("once"));
    const sleep = fakeSleep();

    await expect(retry(operation, { attempts: 1, sleep })).rejects.toThrow("once");
    expect(operation).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  test("attempts of 0 still runs the operation once", async () => {
    const operation = vi.fn(async () => "ran");
    const sleep = fakeSleep();

    await expect(retry(operation, { attempts: 0, sleep })).resolves.toBe("ran");
    expect(operation).toHaveBeenCalledTimes(1);
  });
});
