import {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  Events,
  ActivityType,
} from "discord.js";
import { commands } from "./commands/index";
import { BOT_TOKEN, CLIENT_ID, GUILD_ID } from "./lib/env";
import { logBug } from "./lib/logChannels";

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const commandsByName = new Map(commands.map((c) => [c.data.name, c]));

async function registerCommands() {
  const rest = new REST().setToken(BOT_TOKEN);
  const body = commands.map((c) => c.data.toJSON());

  // Global commands: work in every server the bot is added to (can take up
  // to ~1 hour to propagate on first registration/changes).
  await rest.put(Routes.applicationCommands(CLIENT_ID), { body });
  console.log(`Registered ${commands.length} slash commands globally.`);

  // Clean up the old guild-scoped commands from the previous setup so they
  // don't show up as duplicates alongside the new global ones.
  try {
    await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: [] });
  } catch {
    // Ignore -- the bot may no longer be in that guild, or never had
    // guild-scoped commands registered.
  }
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Repent Hub is online as ${readyClient.user.tag}.`);

  readyClient.user.setPresence({
    activities: [{ name: "/help | repent.gg", type: ActivityType.Playing }],
    status: "online",
  });
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const command = commandsByName.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (err) {
    console.error(`Error executing /${interaction.commandName}:`, err);
    await logBug(client, `Error executing /${interaction.commandName}`, err);
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({
        content: "Something went wrong running that command.",
        ephemeral: true,
      });
    } else {
      await interaction.reply({
        content: "Something went wrong running that command.",
        ephemeral: true,
      });
    }
  }
});

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
  void logBug(client, "Unhandled promise rejection", reason);
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
  void logBug(client, "Uncaught exception", err);
});

async function main() {
  await registerCommands();
  await client.login(BOT_TOKEN);
}

main().catch((err) => {
  console.error("Fatal error starting Repent Hub:", err);
  process.exit(1);
});
