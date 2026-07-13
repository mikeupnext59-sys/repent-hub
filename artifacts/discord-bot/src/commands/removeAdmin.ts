import {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { db, discordAdminsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logEvent, LOG_CHANNELS } from "../lib/logChannels";

export const data = new SlashCommandBuilder()
  .setName("removeadmin")
  .setDescription("Revoke a user's access to create and delete license keys")
  .addUserOption((option) =>
    option
      .setName("user")
      .setDescription("The user to revoke key-management access from")
      .setRequired(true),
  )
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .setDMPermission(false);

export async function execute(interaction: ChatInputCommandInteraction) {
  const targetUser = interaction.options.getUser("user", true);

  const [existing] = await db
    .select()
    .from(discordAdminsTable)
    .where(eq(discordAdminsTable.discordUserId, targetUser.id))
    .limit(1);

  if (!existing) {
    await interaction.reply({
      content: `${targetUser.tag} doesn't have key-management access.`,
      ephemeral: true,
    });
    return;
  }

  await db
    .delete(discordAdminsTable)
    .where(eq(discordAdminsTable.discordUserId, targetUser.id));

  await interaction.reply({
    content: `Removed key-management access from ${targetUser.tag}.`,
    ephemeral: true,
  });

  await logEvent(
    interaction.client,
    LOG_CHANNELS.adminRemoved,
    new EmbedBuilder()
      .setTitle("Admin Access Removed")
      .setColor(0xed4245)
      .addFields(
        { name: "User", value: `<@${targetUser.id}>` },
        { name: "Removed By", value: `<@${interaction.user.id}>` },
      )
      .setTimestamp(),
  );
}
