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
  .setName("admin")
  .setDescription("Grant a user access to create and delete license keys")
  .addUserOption((option) =>
    option
      .setName("user")
      .setDescription("The user to grant key-management access to")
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

  if (existing) {
    await interaction.reply({
      content: `${targetUser.tag} already has key-management access.`,
      ephemeral: true,
    });
    return;
  }

  await db.insert(discordAdminsTable).values({
    discordUserId: targetUser.id,
    addedBy: interaction.user.id,
  });

  await interaction.reply({
    content: `Granted key-management access to ${targetUser.tag}. They can now use /create-key, /delete-key, and /activekeys.`,
    ephemeral: true,
  });

  await logEvent(
    interaction.client,
    LOG_CHANNELS.adminGranted,
    new EmbedBuilder()
      .setTitle("Admin Access Granted")
      .setColor(0x57f287)
      .addFields(
        { name: "User", value: `<@${targetUser.id}>` },
        { name: "Granted By", value: `<@${interaction.user.id}>` },
      )
      .setTimestamp(),
  );
}
