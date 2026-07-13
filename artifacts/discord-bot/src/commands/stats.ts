import {
  SlashCommandBuilder,
  EmbedBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import {
  db,
  licenseKeysTable,
  discordAdminsTable,
  blacklistedUsersTable,
} from "@workspace/db";
import { and, eq, gt, isNull, lte, or, sql } from "drizzle-orm";
import { isKeyAdmin } from "../lib/permissions";

export const data = new SlashCommandBuilder()
  .setName("stats")
  .setDescription("Show license key stats")
  .setDMPermission(false);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!(await isKeyAdmin(interaction))) {
    await interaction.reply({
      content: "You don't have access to view stats. Ask an admin to grant you access with /admin.",
      ephemeral: true,
    });
    return;
  }

  const now = new Date();
  const soon = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [[totalRow], [activeRow], [revokedRow], [expiringRow], [adminsRow], [blacklistRow]] =
    await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(licenseKeysTable),
      db
        .select({ count: sql<number>`count(*)` })
        .from(licenseKeysTable)
        .where(
          and(
            eq(licenseKeysTable.revoked, false),
            or(isNull(licenseKeysTable.expiresAt), gt(licenseKeysTable.expiresAt, now)),
          ),
        ),
      db
        .select({ count: sql<number>`count(*)` })
        .from(licenseKeysTable)
        .where(eq(licenseKeysTable.revoked, true)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(licenseKeysTable)
        .where(
          and(
            eq(licenseKeysTable.revoked, false),
            gt(licenseKeysTable.expiresAt, now),
            lte(licenseKeysTable.expiresAt, soon),
          ),
        ),
      db.select({ count: sql<number>`count(*)` }).from(discordAdminsTable),
      db.select({ count: sql<number>`count(*)` }).from(blacklistedUsersTable),
    ]);

  const embed = new EmbedBuilder()
    .setTitle("Repent Hub Stats")
    .setColor(0x5865f2)
    .addFields(
      { name: "Total Keys Issued", value: String(totalRow?.count ?? 0), inline: true },
      { name: "Active Keys", value: String(activeRow?.count ?? 0), inline: true },
      { name: "Revoked Keys", value: String(revokedRow?.count ?? 0), inline: true },
      { name: "Expiring in 7 Days", value: String(expiringRow?.count ?? 0), inline: true },
      { name: "Key Admins", value: String(adminsRow?.count ?? 0), inline: true },
      { name: "Blacklisted Customers", value: String(blacklistRow?.count ?? 0), inline: true },
    )
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });
}
