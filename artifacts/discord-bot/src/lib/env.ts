function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} environment variable is required but was not set.`);
  }
  return value;
}

export const BOT_TOKEN = requireEnv("DISCORD_BOT_TOKEN");
export const CLIENT_ID = requireEnv("DISCORD_CLIENT_ID");
export const GUILD_ID = requireEnv("DISCORD_GUILD_ID");
