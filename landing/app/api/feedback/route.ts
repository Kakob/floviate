import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../../../db";
import { feedback } from "../../../db/schema";

// Keep previous releases when adding a new one so older open players still work.
const submission = z.object({
  id: z.string().uuid(),
  version: z.enum(["0.5.0", "0.4.0", "0.3.0", "0.2.0"]),
  category: z.enum(["idea", "issue", "love"]),
  message: z.string().trim().min(1).max(1200).refine(s => !s.includes("\u0000")),
  website: z.literal("").optional(),
}).strict();

const maxBytes = 8192;
const fail = (status: number, error: string) =>
  Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const source = request.headers.get("sec-fetch-site");
  if (source && source !== "same-origin") {
    return fail(403, "Open the feedback form on Floviate to send a note.");
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return fail(415, "Please use the feedback form.");
  }

  const reader = request.body?.getReader();
  if (!reader) return fail(400, "Write a short message before sending.");
  let input: unknown;
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let bytes = 0;
    let text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        return fail(413, "Please shorten your message.");
      }
      text += decoder.decode(value, { stream: true });
    }
    input = JSON.parse(text + decoder.decode());
  } catch {
    return fail(400, "We couldn't read your message. Please try again.");
  }

  const result = submission.safeParse(input);
  if (!result.success) return fail(400, "Check the version, category and message, then try again.");
  const { id, version, category, message } = result.data;

  try {
    const db = getDb();
    // Atomic, indexed global ceilings bound storage without tracking visitors.
    const write = await db.run(sql`
      INSERT INTO ${feedback} (id, version, category, message)
      SELECT ${id}, ${version}, ${category}, ${message}
      WHERE (SELECT COUNT(*) FROM ${feedback} WHERE created_at >= datetime('now','-1 minute')) < 60
        AND (SELECT COUNT(*) FROM ${feedback} WHERE created_at >= datetime('now','-1 day')) < 2000
      ON CONFLICT(id) DO NOTHING
    `);
    if (write.meta.changes === 0) {
      // A retried request can arrive after the server committed the first one.
      const retry = await db.get(sql`
        SELECT 1 FROM ${feedback}
        WHERE id = ${id} AND version = ${version} AND category = ${category} AND message = ${message}
      `);
      if (!retry) return fail(429, "We can't accept another message right now. Please try again later.");
    }
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail(503, "We couldn't confirm receipt. Please try again.");
  }
}
