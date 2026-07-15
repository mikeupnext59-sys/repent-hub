import {
  SlashCommandBuilder,
  EmbedBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { db, discordAdminsTable } from "@workspace/db";
import { asc } from "drizzle-orm";
import { isKeyAdmin } from "../lib/permissions";

export const data = new SlashCommandBuilder()
  .setName("admins")
  .setDescription("List all current key admins")
  .setDMPermission(false);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!(await isKeyAdmin(interaction))) {
    await interaction.reply({
      content: "You don't have access to view admins. Ask an admin to grant you access with /admin.",
      ephemeral: true,
    });
    return;
  }

  const rows = await db
    .select()
    .from(discordAdminsTable)
    .orderBy(asc(discordAdminsTable.createdAt));

  const embed = new EmbedBuilder()
    .setTitle(`Key Admins (${rows.length})`)
    .setColor(0x5865f2)
    .setTimestamp();

  if (rows.length === 0) {
    embed.setDescription(
      "No key admins have been added yet. Users with the native Discord **Administrator** permission always have access.",
    );
  } else {
    const lines = rows.map(
      (r) =>
        `<@${r.discordUserId}> — added by <@${r.addedBy}> <t:${Math.floor(r.createdAt.getTime() / 1000)}:R>`,
    );
    embed.setDescription(lines.join("\n"));
    embed.setFooter({ text: "Discord Administrators always have access regardless of this list." });
  }

  await interaction.reply({ embeds: [embed], ephemeral: true });
}
