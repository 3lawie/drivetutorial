/**
 * Retry an async operation with exponential backoff.
 *
 * Exists for the UploadThing delete in `MUTATIONS.deleteFile`. That call is a
 * network hop to a third party, and a single transient failure there used to
 * surface to the user as a failed delete while the row stayed in the database.
 * Retrying is safe specifically because deleting a blob is idempotent — the
 * second attempt on an already-deleted key is a no-op, not an error.
 *
 * `sleep` is injectable so tests can assert the backoff schedule without
 * actually waiting; nothing in production passes it.
 */
export async function retry<T>(
  operation: () => Promise<T>,
  options?: {
    attempts?: number;
    baseDelayMs?: number;
    shouldRetry?: (error: unknown) => boolean;
    sleep?: (ms: number) => Promise<void>;
  },
): Promise<T> {
  const {
    attempts = 3,
    baseDelayMs = 200,
    shouldRetry = () => true,
    sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
  } = options ?? {};

  // Zero or negative is treated as one try rather than none — a caller asking
  // for no attempts almost certainly means "don't retry", not "don't run".
  const totalAttempts = Math.max(1, attempts);

  let lastError: unknown;

  for (let attempt = 0; attempt < totalAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      // Checked before shouldRetry: on the last attempt there is nothing left
      // to decide, and asking the predicate would be a wasted call.
      if (attempt === totalAttempts - 1) break;

      if (!shouldRetry(error)) throw error;

      await sleep(baseDelayMs * 2 ** attempt);
    }
  }

  // The last failure, not the first — it is the one describing current state.
  throw lastError;
}
