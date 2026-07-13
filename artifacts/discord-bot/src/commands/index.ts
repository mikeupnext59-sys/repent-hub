import type { ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import * as admin from "./admin";
import * as createKey from "./createKey";
import * as deleteKey from "./deleteKey";
import * as activeKeys from "./activeKeys";
import * as blacklist from "./blacklist";

export interface Command {
  data: SlashCommandBuilder;
  execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
}

export const commands: Command[] = [
  admin,
  createKey,
  deleteKey,
  activeKeys,
  blacklist,
] as Command[];
