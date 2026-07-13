import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const blacklistedUsersTable = pgTable("blacklisted_users", {
  id: serial("id").primaryKey(),
  discordUserId: text("discord_user_id").notNull().unique(),
  reason: text("reason"),
  blacklistedBy: text("blacklisted_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertBlacklistedUserSchema = createInsertSchema(
  blacklistedUsersTable,
).omit({ id: true, createdAt: true });
export type InsertBlacklistedUser = z.infer<typeof insertBlacklistedUserSchema>;
export type BlacklistedUser = typeof blacklistedUsersTable.$inferSelect;
