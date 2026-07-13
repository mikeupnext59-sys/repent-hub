import {
  SlashCommandBuilder,
  EmbedBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { db, blacklistedUsersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { isKeyAdmin } from "../lib/permissions";
import { logEvent, LOG_CHANNELS } from "../lib/logChannels";

export const data = new SlashCommandBuilder()
  .setName("unblacklist")
  .setDescription("Remove a customer from the blacklist (does not restore revoked keys)")
  .addUserOption((option) =>
    option
      .setName("customer")
      .setDescription("The Discord user to unblacklist")
      .setRequired(true),
  )
  .setDMPermission(false);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!(await isKeyAdmin(interaction))) {
    await interaction.reply({
      content: "You don't have access to unblacklist customers. Ask an admin to grant you access with /admin.",
      ephemeral: true,
    });
    return;
  }

  const customer = interaction.options.getUser("customer", true);

  const [existing] = await db
    .select()
    .from(blacklistedUsersTable)
    .where(eq(blacklistedUsersTable.discordUserId, customer.id))
    .limit(1);

  if (!existing) {
    await interaction.reply({
      content: `<@${customer.id}> isn't blacklisted.`,
      ephemeral: true,
    });
    return;
  }

  await db
    .delete(blacklistedUsersTable)
    .where(eq(blacklistedUsersTable.discordUserId, customer.id));

  await interaction.reply({
    content: `Removed <@${customer.id}> from the blacklist. They can be issued new keys again. Note: any previously revoked keys stay revoked -- use /create-key to issue a new one if needed.`,
    ephemeral: true,
  });

  await logEvent(
    interaction.client,
    LOG_CHANNELS.unblacklist,
    new EmbedBuilder()
      .setTitle("Customer Unblacklisted")
      .setColor(0x57f287)
      .addFields(
        { name: "Customer", value: `<@${customer.id}>` },
        { name: "Unblacklisted By", value: `<@${interaction.user.id}>` },
      )
      .setTimestamp(),
  );
}
