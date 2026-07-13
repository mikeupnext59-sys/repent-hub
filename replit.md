# Repent Hub

A Discord bot ("Repent Hub") that manages paid license keys for customers, with admin-gated slash commands.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/discord-bot run dev` — run the Discord bot (registers slash commands + connects to Discord)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required secrets for the bot: `DISCORD_BOT_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- Discord bot: discord.js v14 (guild-scoped slash commands, runs as a background workflow)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle) for the API server; the bot runs directly via `tsx`

## Where things live

- `artifacts/discord-bot/` — the Discord bot service (not a web preview; runs as a console workflow)
  - `src/commands/` — one file per slash command (`admin`, `createKey`, `deleteKey`, `activeKeys`)
  - `src/lib/keygen.ts` — license key generation (`REPENT-XXXX-XXXX-XXXX` format)
  - `src/lib/duration.ts` — duration choices/labels and expiry calculation
  - `src/lib/permissions.ts` — admin-gate check (server Administrator permission OR `discord_admins` table)
- `lib/db/src/schema/discordAdmins.ts` — users granted key-management access via `/admin`
- `lib/db/src/schema/licenseKeys.ts` — license keys (key, customer discord id, duration, expiry, revoked)

## Architecture decisions

- The bot is not a web artifact (no UI/preview) — it's a plain workspace package under `artifacts/discord-bot` with a manually configured console workflow (`artifacts/discord-bot: Repent Hub`), since none of the standard artifact types fit a background Discord gateway bot.
- Slash commands are registered guild-scoped (via `DISCORD_GUILD_ID`) rather than globally, so command changes appear instantly instead of waiting up to an hour.
- Key-management access is granted via `/admin`, stored in a `discord_admins` table; server owners/Administrators always have implicit access without needing to be added.
- "Active" keys are computed at query time (`revoked = false AND (expiresAt IS NULL OR expiresAt > now)`) rather than via a background expiry sweep — simpler and always accurate.

## Product

- `/admin {user}` — grants a user access to create/delete license keys (Administrator-only).
- `/create-key {duration} {customer}` — issues a new license key (1 Hour, 1 Day, 1 Month, or Lifetime) for a customer's Discord account.
- `/delete-key {key}` — revokes a key (used when blacklisting a customer).
- `/activekeys` — shows an embed of every active key with its customer and expiry.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- If the bot logs `DiscordAPIError[50001]: Missing Access` on startup, the bot has not been invited to the target server (or was invited without the `applications.commands` scope). Re-invite it via the OAuth2 URL Generator with `bot` + `applications.commands` scopes, then restart the workflow.
- Discord slash command names can't contain spaces — commands are `/create-key` and `/delete-key`, not `/create key` / `/delete key`.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
