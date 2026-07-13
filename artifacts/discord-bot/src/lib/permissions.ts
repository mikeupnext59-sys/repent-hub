import { PermissionFlagsBits, type ChatInputCommandInteraction } from "discord.js";
import { db, discordAdminsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

/**
 * True if the invoking member has server Administrator permission, or has
 * been granted key-management access via the /admin command.
 */
export async function isKeyAdmin(
  interaction: ChatInputCommandInteraction,
): Promise<boolean> {
  const member = interaction.member;
  const permissions = member?.permissions;
  if (
    permissions &&
    typeof permissions !== "string" &&
    permissions.has(PermissionFlagsBits.Administrator)
  ) {
    return true;
  }

  const [row] = await db
    .select()
    .from(discordAdminsTable)
    .where(eq(discordAdminsTable.discordUserId, interaction.user.id))
    .limit(1);

  return !!row;
}
