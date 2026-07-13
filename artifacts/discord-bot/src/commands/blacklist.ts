import {
  SlashCommandBuilder,
  EmbedBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { db, blacklistedUsersTable, licenseKeysTable } from "@workspace/db";
import { and, eq } from "drizzle-orm";
import { isKeyAdmin } from "../lib/permissions";
import { logEvent, LOG_CHANNELS } from "../lib/logChannels";

export const data = new SlashCommandBuilder()
  .setName("blacklist")
  .setDescription("Blacklist a customer: revokes all of their keys and blocks future keys")
  .addUserOption((option) =>
    option
      .setName("customer")
      .setDescription("The Discord user to blacklist")
      .setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName("reason")
      .setDescription("Why this customer is being blacklisted")
      .setRequired(false),
  )
  .setDMPermission(false);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!(await isKeyAdmin(interaction))) {
    await interaction.reply({
      content: "You don't have access to blacklist customers. Ask an admin to grant you access with /admin.",
      ephemeral: true,
    });
    return;
  }

  const customer = interaction.options.getUser("customer", true);
  const reason = interaction.options.getString("reason") ?? undefined;

  const [existing] = await db
    .select()
    .from(blacklistedUsersTable)
    .where(eq(blacklistedUsersTable.discordUserId, customer.id))
    .limit(1);

  if (existing) {
    await db
      .update(blacklistedUsersTable)
      .set({ reason, blacklistedBy: interaction.user.id })
      .where(eq(blacklistedUsersTable.discordUserId, customer.id));
  } else {
    await db.insert(blacklistedUsersTable).values({
      discordUserId: customer.id,
      reason,
      blacklistedBy: interaction.user.id,
    });
  }

  const revoked = await db
    .update(licenseKeysTable)
    .set({ revoked: true, revokedAt: new Date() })
    .where(
      and(
        eq(licenseKeysTable.customerDiscordId, customer.id),
        eq(licenseKeysTable.revoked, false),
      ),
    )
    .returning({ key: licenseKeysTable.key });

  const summary =
    revoked.length > 0
      ? `Revoked ${revoked.length} key${revoked.length === 1 ? "" : "s"}: ${revoked
          .map((row) => `\`${row.key}\``)
          .join(", ")}.`
      : "They had no active keys to revoke.";

  await interaction.reply({
    content: `Blacklisted <@${customer.id}>${reason ? ` (reason: ${reason})` : ""}. ${summary} They can no longer be issued new keys.`,
    ephemeral: true,
  });

  await logEvent(
    interaction.client,
    LOG_CHANNELS.blacklist,
    new EmbedBuilder()
      .setTitle("Customer Blacklisted")
      .setColor(0xed4245)
      .addFields(
        { name: "Customer", value: `<@${customer.id}>` },
        { name: "Blacklisted By", value: `<@${interaction.user.id}>` },
        { name: "Reason", value: reason ?? "No reason given" },
        { name: "Keys Revoked", value: String(revoked.length) },
      )
      .setTimestamp(),
  );
}
