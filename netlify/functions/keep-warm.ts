/**
 * Netlify scheduled function: pings /api/health every 5 minutes so the
 * SingleStore free-tier workspace never idles into its ~6s cold resume, and
 * the Next.js server function stays warm. See src/app/api/health/route.ts.
 */
export default async function keepWarm(): Promise<Response> {
  // URL is the site's primary address, injected by Netlify at runtime.
  const base = process.env.URL;
  if (!base) return new Response("URL not set", { status: 500 });

  const res = await fetch(`${base}/api/health`, { cache: "no-store" });
  console.log(`keep-warm: /api/health -> ${res.status}`);
  return new Response(null, { status: 204 });
}

export const config = { schedule: "*/5 * * * *" };
