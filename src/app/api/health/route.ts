import { sql } from "drizzle-orm";
import { db } from "~/server/db";

// Never prerender: the point is to touch the database on every call.
export const dynamic = "force-dynamic";

/**
 * Liveness + keep-warm endpoint, pinged by netlify/functions/keep-warm.ts.
 *
 * The SingleStore free shared tier suspends when idle, and the first
 * connection after that takes ~6s to resume — which was the whole "slow
 * first load". A trivial query every few minutes keeps both the database and
 * this Next.js function warm. Returns no data, so it is safe to leave public.
 */
export async function GET() {
  const started = Date.now();
  try {
    await db.execute(sql`SELECT 1`);
    return Response.json({ ok: true, dbMs: Date.now() - started });
  } catch (error) {
    console.error("health check failed:", error);
    return Response.json({ ok: false }, { status: 503 });
  }
}
