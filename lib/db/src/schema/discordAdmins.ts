import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const discordAdminsTable = pgTable("discord_admins", {
  id: serial("id").primaryKey(),
  discordUserId: text("discord_user_id").notNull().unique(),
  addedBy: text("added_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertDiscordAdminSchema = createInsertSchema(
  discordAdminsTable,
).omit({ id: true, createdAt: true });
export type InsertDiscordAdmin = z.infer<typeof insertDiscordAdminSchema>;
export type DiscordAdmin = typeof discordAdminsTable.$inferSelect;
