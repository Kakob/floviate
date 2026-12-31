import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// One opaque ID per submission. There are no foreign keys to a user or session.
export const feedback = sqliteTable("feedback", {
  id: text("id").primaryKey(),
  version: text("version").notNull(),
  category: text("category", { enum: ["idea", "issue", "love"] }).notNull(),
  message: text("message").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, table => [index("feedback_time_idx").on(table.createdAt)]);

// No meditation content, call recordings or financial details are requested.
export const sessions = sqliteTable("session_requests", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  zone: text("zone").notNull(),
  preferred: integer("preferred_ms").notNull(),
  status: text("status", {enum: ["requested", "offered", "paid", "closed"]}).notNull().default("requested"),
  paymentUrl: text("payment_url"),
  invitation: text("invitation"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, table => [
  index("session_created").on(table.createdAt),
  index("session_time").on(table.preferred),
  uniqueIndex("session_link").on(table.paymentUrl),
  uniqueIndex("session_invite").on(table.invitation),
]);
