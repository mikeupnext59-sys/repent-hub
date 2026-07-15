import {
  SlashCommandBuilder,
  EmbedBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { db, licenseKeysTable, blacklistedUsersTable, type KeyDuration } from "@workspace/db";
import { eq } from "drizzle-orm";
import { DURATION_LABELS } from "../lib/duration";
import { isKeyAdmin } from "../lib/permissions";
import { logEvent, LOG_CHANNELS } from "../lib/logChannels";

export const data = new SlashCommandBuilder()
  .setName("transfer-key")
  .setDescription("Move a license key from one customer to another")
  .addStringOption((opt) =>
    opt.setName("key").setDescription("The license key to transfer").setRequired(true),
  )
  .addUserOption((opt) =>
    opt.setName("to").setDescription("The customer to transfer the key to").setRequired(true),
  )
  .setDMPermission(false);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!(await isKeyAdmin(interaction))) {
    await interaction.reply({
      content: "You don't have access to transfer keys. Ask an admin to grant you access with /admin.",
      ephemeral: true,
    });
    return;
  }

  const key = interaction.options.getString("key", true).trim();
  const to = interaction.options.getUser("to", true);

  const [[row], [blacklisted]] = await Promise.all([
    db.select().from(licenseKeysTable).where(eq(licenseKeysTable.key, key)).limit(1),
    db.select().from(blacklistedUsersTable).where(eq(blacklistedUsersTable.discordUserId, to.id)).limit(1),
  ]);

  if (!row) {
    await interaction.reply({ content: `No key found matching \`${key}\`.`, ephemeral: true });
    return;
  }

  if (row.revoked) {
    await interaction.reply({ content: `\`${key}\` is already revoked and cannot be transferred.`, ephemeral: true });
    return;
  }

  const now = new Date();
  if (row.expiresAt && row.expiresAt <= now) {
    await interaction.reply({ content: `\`${key}\` has already expired and cannot be transferred.`, ephemeral: true });
    return;
  }

  if (blacklisted) {
    await interaction.reply({
      content: `<@${to.id}> is blacklisted and cannot receive keys.`,
      ephemeral: true,
    });
    return;
  }

  if (row.customerDiscordId === to.id) {
    await interaction.reply({
      content: `\`${key}\` already belongs to <@${to.id}>.`,
      ephemeral: true,
    });
    return;
  }

  const previousOwner = row.customerDiscordId;

  await db
    .update(licenseKeysTable)
    .set({ customerDiscordId: to.id })
    .where(eq(licenseKeysTable.key, key));

  const duration = DURATION_LABELS[row.duration as KeyDuration] ?? row.duration;

  const embed = new EmbedBuilder()
    .setTitle("Key Transferred")
    .setColor(0x5865f2)
    .addFields(
      { name: "Key", value: `\`${key}\`` },
      { name: "Duration", value: duration, inline: true },
      {
        name: "Expires",
        value: row.expiresAt ? `<t:${Math.floor(row.expiresAt.getTime() / 1000)}:R>` : "Never",
        inline: true,
      },
      { name: "From", value: `<@${previousOwner}>`, inline: true },
      { name: "To", value: `<@${to.id}>`, inline: true },
    )
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });

  await logEvent(
    interaction.client,
    LOG_CHANNELS.keyCreated,
    new EmbedBuilder()
      .setTitle("Key Transferred")
      .setColor(0x5865f2)
      .addFields(
        { name: "Key", value: `\`${key}\`` },
        { name: "From", value: `<@${previousOwner}>` },
        { name: "To", value: `<@${to.id}>` },
        { name: "Transferred By", value: `<@${interaction.user.id}>` },
      )
      .setTimestamp(),
  );
}
