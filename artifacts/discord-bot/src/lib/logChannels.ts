import { EmbedBuilder, type Client } from "discord.js";

export const LOG_CHANNELS = {
  adminGranted: "1526099956518096916",
  adminRemoved: "1526099970116292699",
  blacklist: "1526100381996814357",
  unblacklist: "1526100629356023969",
  keyCreated: "1526100400904732794",
  keyDeleted: "1526100415882727524",
  activeKeys: "1526100362262741012",
  bugs: "1518316273065394346",
} as const;

/**
 * Posts an error to the bug-report log channel. Truncates the stack trace to
 * fit an embed field and never throws -- error logging must never crash the
 * process it's trying to report on.
 */
export async function logBug(
  client: Client,
  context: string,
  err: unknown,
): Promise<void> {
  const message = err instanceof Error ? (err.stack ?? err.message) : String(err);

  const embed = new EmbedBuilder()
    .setTitle("Bug Detected")
    .setColor(0xed4245)
    .addFields(
      { name: "Context", value: context.slice(0, 1024) },
      { name: "Error", value: `\`\`\`${message.slice(0, 1000)}\`\`\`` },
    )
    .setTimestamp();

  await logEvent(client, LOG_CHANNELS.bugs, embed);
}

/**
 * Posts a log embed to a fixed channel. Failures (missing channel, missing
 * permissions, etc.) are logged to the console but never thrown -- logging
 * must never break the command that triggered it.
 */
export async function logEvent(
  client: Client,
  channelId: string,
  embed: EmbedBuilder,
): Promise<void> {
  try {
    const channel = await client.channels.fetch(channelId);
    if (!channel || !channel.isTextBased() || !("send" in channel)) {
      console.error(`Log channel ${channelId} is missing or not text-based.`);
      return;
    }
    await channel.send({ embeds: [embed] });
  } catch (err) {
    console.error(`Failed to log to channel ${channelId}:`, err);
  }
}
