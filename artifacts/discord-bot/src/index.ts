import {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  Events,
} from "discord.js";
import { commands } from "./commands/index";
import { BOT_TOKEN, CLIENT_ID, GUILD_ID } from "./lib/env";

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const commandsByName = new Map(commands.map((c) => [c.data.name, c]));

async function registerCommands() {
  const rest = new REST().setToken(BOT_TOKEN);
  const body = commands.map((c) => c.data.toJSON());
  await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body });
  console.log(`Registered ${commands.length} slash commands for guild ${GUILD_ID}.`);
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Repent Hub is online as ${readyClient.user.tag}.`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const command = commandsByName.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (err) {
    console.error(`Error executing /${interaction.commandName}:`, err);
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

async function main() {
  await registerCommands();
  await client.login(BOT_TOKEN);
}

main().catch((err) => {
  console.error("Fatal error starting Repent Hub:", err);
  process.exit(1);
});
