import { z } from "zod";

/**
 * Input rules for the server actions in `src/server/actions/action.ts`.
 *
 * Server actions are public HTTP endpoints: anyone can call them with any
 * payload, whatever the TypeScript signature says. These schemas are the
 * boundary check. They live outside the "use server" file so they can be
 * unit-tested without a database or Clerk.
 */

export const NAME_MAX_LENGTH = 255;

// Control characters (incl. newlines) and path separators have no place in
// a display name and break the breadcrumb and row layouts.
function hasForbiddenChar(value: string): boolean {
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    if (code < 0x20 || code === 0x7f || ch === "/" || ch === "\\") return true;
  }
  return false;
}

export const itemName = z
  .string()
  .trim()
  .min(1, "Name can't be empty")
  .max(NAME_MAX_LENGTH, `Name must be ${NAME_MAX_LENGTH} characters or fewer`)
  .refine((v) => !hasForbiddenChar(v), "Name can't contain / or \ or control characters");

export const itemId = z.number().int().positive().safe();

export const renameInput = z.object({ name: itemName, id: itemId });
export const createFolderInput = z.object({ name: itemName, parentId: itemId });

/** What every action returns: never throws for expected failures. */
export type ActionResult = { ok: true } | { ok: false; error: string };

/** First readable message from a failed parse. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid input";
}
