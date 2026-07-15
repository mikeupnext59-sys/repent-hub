import {
  SlashCommandBuilder,
  EmbedBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { db, licenseKeysTable, type KeyDuration } from "@workspace/db";
import { eq } from "drizzle-orm";
import { computeExpiresAt, DURATION_CHOICES, DURATION_LABELS } from "../lib/duration";
import { isKeyAdmin } from "../lib/permissions";
import { logEvent, LOG_CHANNELS } from "../lib/logChannels";

export const data = new SlashCommandBuilder()
  .setName("renew-key")
  .setDescription("Extend a license key's expiry by an additional duration")
  .addStringOption((opt) =>
    opt.setName("key").setDescription("The license key to renew").setRequired(true),
  )
  .addStringOption((opt) =>
    opt
      .setName("duration")
      .setDescription("How much time to add")
      .setRequired(true)
      .addChoices(...DURATION_CHOICES),
  )
  .setDMPermission(false);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!(await isKeyAdmin(interaction))) {
    await interaction.reply({
      content: "You don't have access to renew keys. Ask an admin to grant you access with /admin.",
      ephemeral: true,
    });
    return;
  }

  const key = interaction.options.getString("key", true).trim();
  const duration = interaction.options.getString("duration", true) as KeyDuration;

  const [row] = await db
    .select()
    .from(licenseKeysTable)
    .where(eq(licenseKeysTable.key, key))
    .limit(1);

  if (!row) {
    await interaction.reply({ content: `No key found matching \`${key}\`.`, ephemeral: true });
    return;
  }

  if (row.revoked) {
    await interaction.reply({
      content: `\`${key}\` has been revoked and cannot be renewed. Create a new key instead.`,
      ephemeral: true,
    });
    return;
  }

  if (duration === "lifetime") {
    // Renewing to lifetime: just clear the expiry
    await db
      .update(licenseKeysTable)
      .set({ expiresAt: null, duration: "lifetime" })
      .where(eq(licenseKeysTable.key, key));

    const embed = new EmbedBuilder()
      .setTitle("Key Renewed — Lifetime")
      .setColor(0x57f287)
      .addFields(
        { name: "Key", value: `\`${key}\`` },
        { name: "Customer", value: `<@${row.customerDiscordId}>` },
        { name: "New Expiry", value: "Never (Lifetime)" },
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed], ephemeral: true });

    await logEvent(
      interaction.client,
      LOG_CHANNELS.keyCreated,
      new EmbedBuilder()
        .setTitle("Key Renewed — Lifetime")
        .setColor(0x57f287)
        .addFields(
          { name: "Key", value: `\`${key}\`` },
          { name: "Customer", value: `<@${row.customerDiscordId}>` },
          { name: "Renewed By", value: `<@${interaction.user.id}>` },
          { name: "New Expiry", value: "Never (Lifetime)" },
        )
        .setTimestamp(),
    );
    return;
  }

  // For timed renewals, extend from whichever is later: now or current expiry
  const now = new Date();
  const base = row.expiresAt && row.expiresAt > now ? row.expiresAt : now;
  const added = computeExpiresAt(duration)!;
  const extension = added.getTime() - now.getTime();
  const newExpiry = new Date(base.getTime() + extension);

  await db
    .update(licenseKeysTable)
    .set({ expiresAt: newExpiry, duration })
    .where(eq(licenseKeysTable.key, key));

  const embed = new EmbedBuilder()
    .setTitle("Key Renewed")
    .setColor(0x57f287)
    .addFields(
      { name: "Key", value: `\`${key}\`` },
      { name: "Customer", value: `<@${row.customerDiscordId}>` },
      { name: "Added", value: DURATION_LABELS[duration], inline: true },
      {
        name: "New Expiry",
        value: `<t:${Math.floor(newExpiry.getTime() / 1000)}:F>`,
        inline: true,
      },
    )
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });

  await logEvent(
    interaction.client,
    LOG_CHANNELS.keyCreated,
    new EmbedBuilder()
      .setTitle("Key Renewed")
      .setColor(0x57f287)
      .addFields(
        { name: "Key", value: `\`${key}\`` },
        { name: "Customer", value: `<@${row.customerDiscordId}>` },
        { name: "Renewed By", value: `<@${interaction.user.id}>` },
        { name: "Added", value: DURATION_LABELS[duration] },
        { name: "New Expiry", value: `<t:${Math.floor(newExpiry.getTime() / 1000)}:F>` },
      )
      .setTimestamp(),
  );
}
