import type { ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import * as admin from "./admin";
import * as removeAdmin from "./removeAdmin";
import * as createKey from "./createKey";
import * as deleteKey from "./deleteKey";
import * as activeKeys from "./activeKeys";
import * as blacklist from "./blacklist";
import * as unblacklist from "./unblacklist";
import * as stats from "./stats";
import * as customer from "./customer";
import * as admins from "./admins";
import * as lookupKey from "./lookupKey";
import * as transferKey from "./transferKey";
import * as renewKey from "./renewKey";

export interface Command {
  data: SlashCommandBuilder;
  execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
}

export const commands: Command[] = [
  admin,
  removeAdmin,
  createKey,
  deleteKey,
  activeKeys,
  blacklist,
  unblacklist,
  stats,
  customer,
  admins,
  lookupKey,
  transferKey,
  renewKey,
] as Command[];
