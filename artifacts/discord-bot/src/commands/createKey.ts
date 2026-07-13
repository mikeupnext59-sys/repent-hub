import {
  SlashCommandBuilder,
  EmbedBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { db, licenseKeysTable, blacklistedUsersTable, type KeyDuration } from "@workspace/db";
import { eq } from "drizzle-orm";
import { generateLicenseKey } from "../lib/keygen";
import { computeExpiresAt, DURATION_CHOICES, DURATION_LABELS } from "../lib/duration";
import { isKeyAdmin } from "../lib/permissions";
import { logEvent, LOG_CHANNELS } from "../lib/logChannels";

export const data = new SlashCommandBuilder()
  .setName("create-key")
  .setDescription("Create a new license key for a customer")
  .addStringOption((option) =>
    option
      .setName("duration")
      .setDescription("How long the key should be valid for")
      .setRequired(true)
      .addChoices(...DURATION_CHOICES),
  )
  .addUserOption((option) =>
    option
      .setName("customer")
      .setDescription("The Discord user this key is for")
      .setRequired(true),
  )
  .setDMPermission(false);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!(await isKeyAdmin(interaction))) {
    await interaction.reply({
      content: "You don't have access to create keys. Ask an admin to grant you access with /admin.",
      ephemeral: true,
    });
    return;
  }

  const duration = interaction.options.getString("duration", true) as KeyDuration;
  const customer = interaction.options.getUser("customer", true);

  const [blacklisted] = await db
    .select()
    .from(blacklistedUsersTable)
    .where(eq(blacklistedUsersTable.discordUserId, customer.id))
    .limit(1);

  if (blacklisted) {
    await interaction.reply({
      content: `<@${customer.id}> is blacklisted and cannot be issued new keys.`,
      ephemeral: true,
    });
    return;
  }

  const key = generateLicenseKey();
  const expiresAt = computeExpiresAt(duration);

  await db.insert(licenseKeysTable).values({
    key,
    customerDiscordId: customer.id,
    duration,
    createdBy: interaction.user.id,
    expiresAt,
  });

  const embed = new EmbedBuilder()
    .setTitle("License Key Created")
    .setColor(0x5865f2)
    .addFields(
      { name: "Key", value: `\`${key}\`` },
      { name: "Customer", value: `<@${customer.id}>` },
      { name: "Duration", value: DURATION_LABELS[duration] },
      {
        name: "Expires",
        value: expiresAt ? `<t:${Math.floor(expiresAt.getTime() / 1000)}:F>` : "Never",
      },
    )
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });

  await logEvent(
    interaction.client,
    LOG_CHANNELS.keyCreated,
    new EmbedBuilder()
      .setTitle("License Key Created")
      .setColor(0x5865f2)
      .addFields(
        { name: "Key", value: `\`${key}\`` },
        { name: "Customer", value: `<@${customer.id}>` },
        { name: "Duration", value: DURATION_LABELS[duration] },
        { name: "Created By", value: `<@${interaction.user.id}>` },
        {
          name: "Expires",
          value: expiresAt ? `<t:${Math.floor(expiresAt.getTime() / 1000)}:F>` : "Never",
        },
      )
      .setTimestamp(),
  );
}
