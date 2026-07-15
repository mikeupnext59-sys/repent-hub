import {
  SlashCommandBuilder,
  EmbedBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { db, licenseKeysTable, type KeyDuration } from "@workspace/db";
import { eq } from "drizzle-orm";
import { DURATION_LABELS } from "../lib/duration";
import { isKeyAdmin } from "../lib/permissions";

export const data = new SlashCommandBuilder()
  .setName("lookup-key")
  .setDescription("Look up who owns a key and its current status")
  .addStringOption((opt) =>
    opt.setName("key").setDescription("The license key to look up").setRequired(true),
  )
  .setDMPermission(false);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!(await isKeyAdmin(interaction))) {
    await interaction.reply({
      content: "You don't have access to look up keys. Ask an admin to grant you access with /admin.",
      ephemeral: true,
    });
    return;
  }

  const key = interaction.options.getString("key", true).trim();

  const [row] = await db
    .select()
    .from(licenseKeysTable)
    .where(eq(licenseKeysTable.key, key))
    .limit(1);

  if (!row) {
    await interaction.reply({
      content: `No key found matching \`${key}\`.`,
      ephemeral: true,
    });
    return;
  }

  const now = new Date();
  let statusText: string;
  if (row.revoked) {
    statusText = `❌ Revoked${row.revokedAt ? ` <t:${Math.floor(row.revokedAt.getTime() / 1000)}:R>` : ""}`;
  } else if (row.expiresAt && row.expiresAt <= now) {
    statusText = `⏰ Expired <t:${Math.floor(row.expiresAt.getTime() / 1000)}:R>`;
  } else {
    statusText = "✅ Active";
  }

  const embed = new EmbedBuilder()
    .setTitle("Key Lookup")
    .setColor(row.revoked || (row.expiresAt && row.expiresAt <= now) ? 0xed4245 : 0x57f287)
    .addFields(
      { name: "Key", value: `\`${row.key}\`` },
      { name: "Status", value: statusText, inline: true },
      { name: "Duration", value: DURATION_LABELS[row.duration as KeyDuration] ?? row.duration, inline: true },
      { name: "Customer", value: `<@${row.customerDiscordId}>`, inline: true },
      { name: "Created By", value: `<@${row.createdBy}>`, inline: true },
      {
        name: "Created",
        value: `<t:${Math.floor(row.createdAt.getTime() / 1000)}:F>`,
        inline: true,
      },
      {
        name: "Expires",
        value: row.expiresAt
          ? `<t:${Math.floor(row.expiresAt.getTime() / 1000)}:F>`
          : "Never (Lifetime)",
        inline: true,
      },
    )
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });
}
