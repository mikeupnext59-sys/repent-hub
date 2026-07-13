import {
  SlashCommandBuilder,
  EmbedBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { db, licenseKeysTable } from "@workspace/db";
import { and, eq } from "drizzle-orm";
import { isKeyAdmin } from "../lib/permissions";
import { logEvent, LOG_CHANNELS } from "../lib/logChannels";

export const data = new SlashCommandBuilder()
  .setName("delete-key")
  .setDescription("Revoke a license key (use when blacklisting a customer)")
  .addStringOption((option) =>
    option
      .setName("key")
      .setDescription("The exact license key to revoke")
      .setRequired(true),
  )
  .setDMPermission(false);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!(await isKeyAdmin(interaction))) {
    await interaction.reply({
      content: "You don't have access to delete keys. Ask an admin to grant you access with /admin.",
      ephemeral: true,
    });
    return;
  }

  const key = interaction.options.getString("key", true).trim();

  const [existing] = await db
    .select()
    .from(licenseKeysTable)
    .where(eq(licenseKeysTable.key, key))
    .limit(1);

  if (!existing) {
    await interaction.reply({
      content: `No key found matching \`${key}\`.`,
      ephemeral: true,
    });
    return;
  }

  if (existing.revoked) {
    await interaction.reply({
      content: `\`${key}\` is already revoked.`,
      ephemeral: true,
    });
    return;
  }

  await db
    .update(licenseKeysTable)
    .set({ revoked: true, revokedAt: new Date() })
    .where(and(eq(licenseKeysTable.key, key)));

  await interaction.reply({
    content: `Revoked key \`${key}\` (customer <@${existing.customerDiscordId}>).`,
    ephemeral: true,
  });

  await logEvent(
    interaction.client,
    LOG_CHANNELS.keyDeleted,
    new EmbedBuilder()
      .setTitle("License Key Revoked")
      .setColor(0xed4245)
      .addFields(
        { name: "Key", value: `\`${key}\`` },
        { name: "Customer", value: `<@${existing.customerDiscordId}>` },
        { name: "Revoked By", value: `<@${interaction.user.id}>` },
      )
      .setTimestamp(),
  );
}
