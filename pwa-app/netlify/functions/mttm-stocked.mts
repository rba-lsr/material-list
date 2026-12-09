import { getStore } from "@netlify/blobs";
import type { Context, Config } from "@netlify/functions";

// MTTM Ordering "already stocked" ticks, shared by every device. One blob per
// tick (key = "<joblist job id>~<MTTM item>~<stain>", value = when it was
// ticked) so two people ticking at once never overwrite each other.
//   GET                    -> { ok, keys: [...] }
//   POST { key, on: bool } -> sets or clears one tick
export default async (req: Request, context: Context) => {
  const store = getStore({ name: "mttm-stocked", consistency: "strong" });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

  if (req.method === "GET") {
    const { blobs } = await store.list();
    return json({ ok: true, keys: blobs.map((b) => b.key) });
  }
  if (req.method === "POST") {
    const body = await req.json().catch(() => null);
    const key = body && typeof body.key === "string" ? body.key : "";
    if (!/^[\w.\-~]{5,160}$/.test(key)) return json({ ok: false, error: "bad key" }, 400);
    if (body.on) await store.set(key, new Date().toISOString());
    else await store.delete(key);
    return json({ ok: true });
  }
  return json({ ok: false, error: "Method not allowed" }, 405);
};

export const config: Config = {
  path: "/api/mttm-stocked",
};
