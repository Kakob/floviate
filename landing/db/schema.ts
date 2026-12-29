import { sql } from "drizzle-orm";
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";

// One opaque ID per submission. There are no foreign keys to a user or session.
export const feedback = sqliteTable("feedback", {
  id: text("id").primaryKey(),
  version: text("version").notNull(),
  category: text("category", { enum: ["idea", "issue", "love"] }).notNull(),
  message: text("message").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, table => [index("feedback_time_idx").on(table.createdAt)]);
