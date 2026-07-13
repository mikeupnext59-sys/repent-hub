import { EmbedBuilder, type Client } from "discord.js";

export const LOG_CHANNELS = {
  adminGranted: "1526099956518096916",
  adminRemoved: "1526099970116292699",
  blacklist: "1526100381996814357",
  unblacklist: "1526100629356023969",
  keyCreated: "1526100400904732794",
  keyDeleted: "1526100415882727524",
  activeKeys: "1526100362262741012",
} as const;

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
