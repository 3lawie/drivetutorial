import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "~/server/db";
import { files_table, folders_table } from "~/server/db/schema";

/**
 * Fails the run unless a test database was named explicitly.
 *
 * This suite creates and deletes rows. Defaulting to whatever `.env` points at
 * would mean a forgotten variable runs destructive tests against production, so
 * there is no default.
 */
export function requireTestDatabase(): void {
  if (!process.env.SINGLESTORE_TEST_DB_NAME) {
    throw new Error(
      "SINGLESTORE_TEST_DB_NAME is not set.\n\n" +
        "These tests create and delete rows, so the target database must be named\n" +
        "deliberately. Add to .env:\n\n" +
        '  SINGLESTORE_TEST_DB_NAME="your_test_db"\n\n' +
        "Point it at a database you are willing to have written to. Every row this\n" +
        "suite creates is scoped to a random owner id and removed afterwards, but a\n" +
        "dedicated database is still the safer choice.",
    );
  }
}

/**
 * A namespaced, unique owner for one test file.
 *
 * Every query in `queries.ts` filters on `ownerId`, so scoping rows to a fresh
 * synthetic owner isolates a run from anything else in the database — including
 * a parallel run, and including real data if someone points this at a shared
 * cluster anyway.
 */
export function testOwnerId(): string {
  return `test:${randomUUID()}`;
}

/** Removes everything a test owner created. Files first — folders may be parents. */
export async function cleanupOwner(ownerId: string): Promise<void> {
  await db.delete(files_table).where(eq(files_table.ownerId, ownerId));
  await db.delete(folders_table).where(eq(folders_table.ownerId, ownerId));
}

/** Byte sizes that stay well clear of the real quota constants. */
export const KB = 1024;
