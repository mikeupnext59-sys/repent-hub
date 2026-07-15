import {
  SlashCommandBuilder,
  EmbedBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { db, licenseKeysTable, blacklistedUsersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { DURATION_LABELS } from "../lib/duration";
import { isKeyAdmin } from "../lib/permissions";
import type { KeyDuration } from "@workspace/db";

export const data = new SlashCommandBuilder()
  .setName("customer")
  .setDescription("View a customer's full profile: keys, status, and blacklist history")
  .addUserOption((opt) =>
    opt.setName("customer").setDescription("The customer to look up").setRequired(true),
  )
  .setDMPermission(false);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!(await isKeyAdmin(interaction))) {
    await interaction.reply({
      content: "You don't have access to view customer profiles. Ask an admin to grant you access with /admin.",
      ephemeral: true,
    });
    return;
  }

  const customer = interaction.options.getUser("customer", true);

  const [keys, blacklistRow] = await Promise.all([
    db
      .select()
      .from(licenseKeysTable)
      .where(eq(licenseKeysTable.customerDiscordId, customer.id))
      .orderBy(desc(licenseKeysTable.createdAt)),
    db
      .select()
      .from(blacklistedUsersTable)
      .where(eq(blacklistedUsersTable.discordUserId, customer.id))
      .then((rows) => rows[0] ?? null),
  ]);

  const now = new Date();
  const activeKeys = keys.filter(
    (k) => !k.revoked && (!k.expiresAt || k.expiresAt > now),
  );
  const revokedKeys = keys.filter((k) => k.revoked);
  const expiredKeys = keys.filter(
    (k) => !k.revoked && k.expiresAt && k.expiresAt <= now,
  );

  const isBlacklisted = blacklistRow !== null;

  // ── Summary embed ──────────────────────────────────────────────
  const summaryEmbed = new EmbedBuilder()
    .setTitle(`Customer Profile — ${customer.username}`)
    .setColor(isBlacklisted ? 0xed4245 : 0x5865f2)
    .setThumbnail(customer.displayAvatarURL())
    .addFields(
      { name: "User", value: `<@${customer.id}>`, inline: true },
      { name: "Status", value: isBlacklisted ? "🚫 Blacklisted" : "✅ Active", inline: true },
      { name: "\u200b", value: "\u200b", inline: true },
      { name: "Total Keys", value: String(keys.length), inline: true },
      { name: "Active", value: String(activeKeys.length), inline: true },
      { name: "Revoked / Expired", value: `${revokedKeys.length} / ${expiredKeys.length}`, inline: true },
    )
    .setTimestamp();

  if (isBlacklisted) {
    summaryEmbed.addFields(
      {
        name: "Blacklisted On",
        value: `<t:${Math.floor(blacklistRow!.createdAt.getTime() / 1000)}:F>`,
        inline: true,
      },
      {
        name: "Blacklisted By",
        value: `<@${blacklistRow!.blacklistedBy}>`,
        inline: true,
      },
      {
        name: "Reason",
        value: blacklistRow!.reason ?? "No reason provided",
        inline: false,
      },
    );
  }

  if (keys.length === 0) {
    await interaction.reply({ embeds: [summaryEmbed], ephemeral: true });
    return;
  }

  // ── Keys embed ─────────────────────────────────────────────────
  const keyLines = keys.map((k) => {
    const duration = DURATION_LABELS[k.duration as KeyDuration] ?? k.duration;
    let statusIcon = "✅";
    let expiryText = "";

    if (k.revoked) {
      statusIcon = "❌";
      expiryText = k.revokedAt
        ? ` — revoked <t:${Math.floor(k.revokedAt.getTime() / 1000)}:R>`
        : " — revoked";
    } else if (k.expiresAt && k.expiresAt <= now) {
      statusIcon = "⏰";
      expiryText = ` — expired <t:${Math.floor(k.expiresAt.getTime() / 1000)}:R>`;
    } else if (k.expiresAt) {
      expiryText = ` — expires <t:${Math.floor(k.expiresAt.getTime() / 1000)}:R>`;
    } else {
      expiryText = " — lifetime";
    }

    return `${statusIcon} \`${k.key}\` (${duration})${expiryText}`;
  });

  const MAX_LENGTH = 4000;
  const embeds: EmbedBuilder[] = [summaryEmbed];
  let current = "";

  for (const line of keyLines) {
    if (current.length + line.length + 1 > MAX_LENGTH) {
      embeds.push(new EmbedBuilder().setColor(0x5865f2).setDescription(current));
      current = "";
    }
    current += (current ? "\n" : "") + line;
  }
  if (current) {
    embeds.push(
      new EmbedBuilder()
        .setTitle("Key History")
        .setColor(0x5865f2)
        .setDescription(current),
    );
  }

  await interaction.reply({ embeds: embeds.slice(0, 10), ephemeral: true });
}
