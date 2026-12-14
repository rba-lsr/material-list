import { getStore } from "@netlify/blobs";
import type { Context, Config } from "@netlify/functions";

// MTTM inventory, shared by every device (Matt 2026-12-14: "whole point is to
// not order stuff we have in inventory"). One blob per thing so two people
// saving at once never overwrite each other:
//   count~<sku>~<stain>  { feet, at, day, autoWas? }  what was counted on the shelf, and when
//   order~<id>           { id, orderedDay, note, lines: [{ sku, stain, feet }], receivedAt }
// The app works out on hand = count + orders received since - trim jobs have
// used since (the joblist's trim-need `used` list). Nothing here is deleted
// except by an explicit request for that one count or order.
//   GET                                   -> { ok, counts: { key: {...} }, orders: [...] }
//   POST { type: "count", key, feet, day } -> set a count (feet null clears it)
//   POST { type: "order", order }         -> add or replace one order
//   POST { type: "orderDelete", id }      -> remove one order
export default async (req: Request, context: Context) => {
  const store = getStore({ name: "mttm-inventory", consistency: "strong" });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const KEY = /^[\w.\-]{3,60}~[\w.\-]{1,40}$/;
  const ID = /^[\w\-]{6,40}$/;
  const DAY = /^\d{4}-\d{2}-\d{2}$/;

  if (req.method === "GET") {
    const { blobs } = await store.list();
    const all = await Promise.all(blobs.map(async (b) => [b.key, await store.get(b.key, { type: "json" })] as const));
    const counts: Record<string, unknown> = {};
    const orders: unknown[] = [];
    for (const [key, val] of all) {
      if (!val) continue;
      if (key.startsWith("count~")) counts[key.slice(6)] = val;
      else if (key.startsWith("order~")) orders.push(val);
    }
    return json({ ok: true, counts, orders });
  }

  if (req.method === "POST") {
    const body = await req.json().catch(() => null);
    if (!body) return json({ ok: false, error: "bad request" }, 400);
    if (body.type === "count") {
      if (typeof body.key !== "string" || !KEY.test(body.key)) return json({ ok: false, error: "bad key" }, 400);
      if (body.feet == null) { await store.delete("count~" + body.key); return json({ ok: true }); }
      const feet = Number(body.feet);
      if (!Number.isFinite(feet) || feet < 0 || feet > 1e6 || !DAY.test(body.day || "")) return json({ ok: false, error: "bad count" }, 400);
      // autoWas: what the automatic figure said just before this recount, kept
      // so the two can be compared (Matt 2026-12-14: run them side by side).
      const autoWas = Number(body.autoWas);
      const count = { feet, at: new Date().toISOString(), day: body.day,
        ...(body.autoWas != null && Number.isFinite(autoWas) && autoWas >= 0 ? { autoWas } : {}) };
      await store.setJSON("count~" + body.key, count);
      return json({ ok: true, count });
    }
    if (body.type === "order") {
      const o = body.order;
      if (!o || typeof o.id !== "string" || !ID.test(o.id) || !DAY.test(o.orderedDay || "") || !Array.isArray(o.lines) || !o.lines.length || o.lines.length > 300) return json({ ok: false, error: "bad order" }, 400);
      const lines = [];
      for (const l of o.lines) {
        const feet = Number(l && l.feet);
        if (!l || !KEY.test(l.sku + "~" + (l.stain || "bare").replace(/\s+/g, "_")) || !Number.isFinite(feet) || feet <= 0 || feet > 1e6) return json({ ok: false, error: "bad order line" }, 400);
        lines.push({ sku: String(l.sku), stain: String(l.stain || ""), feet });
      }
      const order = { id: o.id, orderedDay: o.orderedDay, note: String(o.note || "").slice(0, 200), lines,
        receivedAt: typeof o.receivedAt === "string" && o.receivedAt ? o.receivedAt.slice(0, 30) : null };
      await store.setJSON("order~" + o.id, order);
      return json({ ok: true, order });
    }
    if (body.type === "orderDelete") {
      if (typeof body.id !== "string" || !ID.test(body.id)) return json({ ok: false, error: "bad id" }, 400);
      await store.delete("order~" + body.id);
      return json({ ok: true });
    }
    return json({ ok: false, error: "unknown type" }, 400);
  }
  return json({ ok: false, error: "Method not allowed" }, 405);
};

export const config: Config = {
  path: "/api/mttm-inventory",
};
