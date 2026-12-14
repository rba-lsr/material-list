import type { Context, Config } from "@netlify/functions";

// Trim need: proxies the joblist's trim-need feed for MTTM Ordering. Each open
// job comes back with the date its trim is needed and what that date is based
// on (schedule, then prefinish queue, then product arrival, then the contract
// goal). Same key and URL pattern as truck-report.
export default async (req: Request, context: Context) => {
  const base = process.env.JOBLIST_API_URL;
  const key = process.env.JOBLIST_API_KEY;
  if (!base || !key) {
    return new Response(JSON.stringify({ ok: false, configured: false, error: "Joblist not connected" }), { status: 503 });
  }
  const feed = base.replace(/material-list\/?$/, "trim-need");
  const q = new URL(req.url).searchParams;
  const params = new URLSearchParams();
  for (const k of ["back", "ahead"]) { const v = q.get(k); if (v && /^\d{1,3}$/.test(v)) params.set(k, v); }
  // The inventory's count date: the joblist adds the trim jobs have used since.
  const since = q.get("usedSince");
  if (since && /^\d{4}-\d{2}-\d{2}$/.test(since)) params.set("usedSince", since);
  try {
    const upstream = await fetch(feed + (params.toString() ? "?" + params : ""), {
      headers: { Authorization: `Bearer ${key}` },
    });
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || "fetch failed" }), { status: 502 });
  }
};

export const config: Config = {
  path: "/api/trim-need",
};
