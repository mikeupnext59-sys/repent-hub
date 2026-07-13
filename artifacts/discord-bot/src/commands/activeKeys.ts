import {
  SlashCommandBuilder,
  EmbedBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { db, licenseKeysTable, type KeyDuration } from "@workspace/db";
import { and, eq, gt, isNull, or } from "drizzle-orm";
import { DURATION_LABELS } from "../lib/duration";
import { isKeyAdmin } from "../lib/permissions";
import { logEvent, LOG_CHANNELS } from "../lib/logChannels";

const MAX_DESCRIPTION_LENGTH = 4000;

export const data = new SlashCommandBuilder()
  .setName("activekeys")
  .setDescription("List every active license key and its customer")
  .setDMPermission(false);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!(await isKeyAdmin(interaction))) {
    await interaction.reply({
      content: "You don't have access to view keys. Ask an admin to grant you access with /admin.",
      ephemeral: true,
    });
    return;
  }

  const now = new Date();
  const rows = await db
    .select()
    .from(licenseKeysTable)
    .where(
      and(
        eq(licenseKeysTable.revoked, false),
        or(isNull(licenseKeysTable.expiresAt), gt(licenseKeysTable.expiresAt, now)),
      ),
    )
    .orderBy(licenseKeysTable.createdAt);

  if (rows.length === 0) {
    await interaction.reply({
      content: "There are no active license keys right now.",
      ephemeral: true,
    });
    return;
  }

  const lines = rows.map((row) => {
    const duration = DURATION_LABELS[row.duration as KeyDuration] ?? row.duration;
    const expires = row.expiresAt
      ? `<t:${Math.floor(row.expiresAt.getTime() / 1000)}:R>`
      : "Never";
    return `\`${row.key}\` — <@${row.customerDiscordId}> — ${duration} — expires ${expires}`;
  });

  const embeds: EmbedBuilder[] = [];
  let current = "";
  for (const line of lines) {
    if (current.length + line.length + 1 > MAX_DESCRIPTION_LENGTH) {
      embeds.push(new EmbedBuilder().setDescription(current));
      current = "";
    }
    current += (current ? "\n" : "") + line;
  }
  if (current) embeds.push(new EmbedBuilder().setDescription(current));

  embeds[0]!.setTitle(`Active License Keys (${rows.length})`).setColor(0x57f287);

  await interaction.reply({ embeds: embeds.slice(0, 10), ephemeral: true });

  await logEvent(
    interaction.client,
    LOG_CHANNELS.activeKeys,
    new EmbedBuilder()
      .setTitle("Active Keys Viewed")
      .setColor(0x5865f2)
      .addFields(
        { name: "Viewed By", value: `<@${interaction.user.id}>` },
        { name: "Active Key Count", value: String(rows.length) },
      )
      .setTimestamp(),
  );
}
