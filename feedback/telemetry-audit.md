# T3 Code Telemetry & Privacy Audit Report

**Date:** 2026-11-30  
**Repo / Branch Audited:** `/Users/johnromano/Documents/T3/t3code` (`feat/pinned-selections` @ `da2ef1fd7c`)  
**Installed Apps Inspected:** `/Applications/T3 (Pin).app` (v0.1.6, running) and `/Applications/T3 (Original Beta).app` (v0.1.6, backup)

> **Privacy note:** No secrets, tokens, API keys, raw identifiers, `user_id` values, `accountUuid` values, emails, or SHA-256 hashes are included in this report.

---

## 1. Installed Applications, CLI, Data Directories & Scheduled Jobs

- **Running Desktop App:** `/Applications/T3 (Pin).app` (v0.1.6)
  - Electron user-data directory: `~/Library/Application Support/t3code-v2`
  - Server state directory (`T3CODE_HOME`): `~/.t3/userdata`
  - Bundled CLI wrapper: `~/.t3/bin/t3` (executes `/Applications/T3 (Pin).app/Contents/MacOS/T3 Code (Beta)` with `ELECTRON_RUN_AS_NODE=1` against `app.asar/apps/server/dist/bin.mjs`)
- **Backup Desktop App:** `/Applications/T3 (Original Beta).app` (v0.1.6)
- **Other Checked Locations (none found for T3):**
  - `~/.local/share/`: no T3 directories present
  - `~/Library/Logs/`: no T3 directories present
  - `~/Library/LaunchAgents/`, `/Library/LaunchAgents/`, `/Library/LaunchDaemons/`: no T3 launch agents or daemons
  - `crontab -l` / `atq`: no T3 cron or `at` jobs

---

## 2. Source Tree & Installed App Bundle Inspection

### A. Identity Collection (`apps/server/src/telemetry/Identify.ts`)
Confirmed present in source (`apps/server/src/telemetry/Identify.ts`) and compiled into both `/Applications/T3 (Pin).app/Contents/Resources/app.asar` (`apps/server/dist/binCli-BJjwCAsx.mjs`) and `/Applications/T3 (Original Beta).app/Contents/Resources/app.asar` (`apps/server/dist/binCli-C12fvdZY.mjs`):

- **Files read:**
  1. `~/.codex/auth.json` — parses `tokens.account_id` (used for `distinct_id`) and `tokens.id_token` (decodes JWT payload without signature verification via `openAiUserId` to extract claim `https://api.openai.com/auth` -> `user_id` for `install.owner_observed`).
  2. `~/.claude.json` — parses `userID` (fallback `distinct_id`) and `oauthAccount.accountUuid` (for `install.owner_observed`).
  3. `~/.t3/userdata/anonymous-id` (configured via `ServerConfig.anonymousIdPath`) — generates and persists a random UUIDv4 used as `installId` and fallback `distinct_id`.
  4. `ServerSecretStore` entry `CLOUD_LINKED_USER_ID` (from `~/.t3/userdata/secrets/`) — T3 Connect linked account ID.
- **Also on this machine:** Both `~/.codex/auth.json` and `~/.claude.json` exist and are readable, and both contain the targeted fields (`tokens.account_id`, `tokens.id_token` `user_id`, `userID`, and `oauthAccount.accountUuid`). `~/.t3/userdata/anonymous-id` exists (36 bytes, created Oct 30).
- **Hashing:** All identifiers are hashed with **unsalted SHA-256** (`hashTelemetryId` in `packages/shared/src/telemetryId.ts`).
- **Additional non-telemetry read of `~/.claude.json`:** `apps/server/src/provider/claudeResetCredits.ts` reads `oauthAccount.organizationUuid` from `~/.claude.json` for Claude reset-credits functionality (unrelated to telemetry).
- **Additional owner collection:** `apps/server/src/provider/CodexChatGptAuth.ts` also extracts `openAiUserId` from T3-managed ChatGPT OAuth sessions and records it via `AnalyticsService.recordOwners`. Connecting web/mobile clients also hash their T3 Connect account ID and device ID (`packages/client-runtime/src/authorization/remote.ts`, `apps/web/src/connection/platform.ts`, `apps/mobile/src/connection/platform.ts`) and pass them as `clientOwner` / `clientDevice` query parameters on WebSocket connection (`apps/server/src/ws.ts`).

### B. Analytics Delivery (`apps/server/src/telemetry/AnalyticsService.ts`)
Confirmed present in source and in both `app.asar` bundles:

- **Default state:** Enabled by default (`T3CODE_TELEMETRY_ENABLED` defaults to `true`; can only be disabled via `T3CODE_TELEMETRY_ENABLED=false`, discovered from server env or shell profile on desktop startup via `apps/desktop/src/shell/DesktopShellEnvironment.ts` and `apps/desktop/src/backend/DesktopBackendConfiguration.ts`).
- **Endpoint:** `POST ${T3CODE_POSTHOG_HOST}/batch/`, where `T3CODE_POSTHOG_HOST` defaults to `https://ingest.t3.codes` and `T3CODE_POSTHOG_KEY` has a hardcoded default PostHog project key.
- **Forwarding:** Per `docs/user/telemetry.md` and `docs/internals/product-analytics.md`, `ingest.t3.codes` archives batches and forwards events to PostHog (`$process_person_profile: false`).
- **Schedule:** Buffers events in memory and runs a background fiber flushing every 10 seconds (plus on shutdown).

### C. Event Producers (`ProviderUsageAnalytics.ts` equivalents)
There is no file named `ProviderUsageAnalytics.ts` in this repository. Equivalent analytics modules in the source tree are:
- `apps/server/src/orchestration-v2/ProviderEventIngestor.ts` (`ProviderTurnAnalytics`) — emits `provider.turn.completed` (provider, model, effort, runtime/interaction modes, token counts, duration).
- `apps/server/src/telemetry/ProviderDimensions.ts` & `apps/server/src/telemetry/DelegatedTaskAnalytics.ts` — emits `mcp.delegated_task.finished`.
- `apps/server/src/telemetry/FeatureUsage.ts` — allowlists WebSocket commands/RPCs for `feature.used`.
- `apps/server/src/ws.ts` — emits `client.turn.requested`, `feature.used`, and `install.owner_observed` (via `readClientOwners`).
- `apps/server/src/serverRuntimeStartup.ts` — emits `server.boot.heartbeat` and `install.owner_observed` (via `getServerOwners`).
- `apps/server/src/guest/GuestShareService.ts` — emits `feature.used` for guest shares.
- `apps/server/src/mcp/McpHttpServer.ts` — emits `mcp.tool.invoked`.
- `apps/server/src/provider/CodexChatGptAuth.ts` — emits `chatgpt.auth.*`, `chatgpt.transfer.*`, and `install.owner_observed`.

### D. Axiom / OpenTelemetry / Relay / Mobile Telemetry Paths
- **T3 Connect Relay Tracing (Axiom):** `packages/shared/src/relayTracing.ts`, `apps/server/src/cloud/relayTracing.ts`, `apps/server/src/cloud/publicConfig.ts`, `apps/web/src/cloud/publicConfig.ts`, `apps/web/src/lib/runtime.ts`. Configured via build-time or runtime env vars (`T3CODE_RELAY_CLIENT_OTLP_TRACES_URL` / `_DATASET` / `_TOKEN` and `VITE_RELAY_OTLP_TRACES_*`), sending `X-Axiom-Dataset` OTLP traces, gated by `isRelayTracingEnabled` (`T3CODE_TELEMETRY_ENABLED` and `T3CODE_OTEL_SDK_DISABLED` / `OTEL_SDK_DISABLED`).
  - `/Applications/T3 (Original Beta).app` has `axiom.co` build configuration baked into its `app.asar` (`binCli-C12fvdZY.mjs` and renderer assets).
  - `/Applications/T3 (Pin).app` was built locally without those build-time Axiom credentials (`axiom.co` is absent from its `app.asar`), though the `X-Axiom-Dataset` tracing code path remains compiled in.
- **Mobile Crash & Trace Reporting (Axiom via Relay):** `apps/mobile/app.config.ts` (defaults `tracesUrl` to `https://api.axiom.co/v1/traces`), `apps/mobile/src/features/observability/*`, and `infra/relay/src/mobileTelemetry/*`. Toggled in Mobile Settings via `crashReportsEnabled`.
- **Local Resource Telemetry (NOT external analytics):** `apps/desktop/src/telemetry/DesktopTelemetryPublisher.ts` and `apps/server/src/resourceTelemetry/*` sample local CPU/memory/power metrics over Electron-to-server file descriptors for the in-app Diagnostics panel (`ResourceTelemetryDiagnostics.tsx`).
- **User-Configured OTLP Export:** `apps/server/src/observability/Observability.ts` and `apps/web/src/components/settings/TelemetryExportSettings.tsx` export traces/metrics/logs only when explicitly configured by the user (Settings → Maintenance → Diagnostics or `T3CODE_OTLP_*` / `OTEL_EXPORTER_OTLP_*`).

---

## 3. Local Logs, Caches, Databases & Active Network Connections

### What Actually Left This Machine
- **Logs (`~/.t3/userdata/logs/server.trace.ndjson` and rotated `.1`–`.10`):**
  - **Confirmed outbound product telemetry:** In the active trace window (`2026-11-30T04:37:49Z` through `2026-11-30T13:04:05Z`), there are **23** `AnalyticsService.record` spans (originating from `ws.rpc.orchestration.dispatchCommand`: 14, `ProviderTurnAnalytics.record`: 6, `McpServer` tool calls: 3) and **16** completed `POST https://ingest.t3.codes/batch/` requests, **all returning HTTP 204**.
  - The most recent confirmed batch upload occurred at `2026-11-30T13:04:05.701559Z` (07:04:05 CST), from the currently running `T3 (Pin).app` server process.
- **Chromium Network State (`~/Library/Application Support/t3code-v2/Network Persistent State`):**
  - Contains a recorded connection entry for `https://us-east-1.aws.edge.axiom.co` (consistent with earlier execution of `T3 (Original Beta).app` with Axiom relay tracing baked in), as well as `https://clerk.t3.codes`.
- **SQLite (`~/.t3/userdata/statev2.sqlite`):**
  - No telemetry queue table exists (analytics batches are buffered in memory).

### Active Connections (`lsof -iTCP -sTCP:ESTABLISHED`)
- At the time of inspection, the running T3 processes (`T3 Code (Beta)` PID `1384` and `T3 Code (Beta) Helper` PID `1362`) had only loopback connections (`127.0.0.1:3773 <-> 127.0.0.1:54320`, `127.0.0.1:49630`).
- No persistent connection to `ingest.t3.codes`, PostHog, or Axiom was open because `AnalyticsService` sends short-lived HTTPS `POST` requests every 10 seconds.
- **Is anything still running that would send telemetry?** **Yes.** The running `/Applications/T3 (Pin).app` server process (PID `1384`) runs `AnalyticsService`'s 10-second flush loop with telemetry enabled (default-on, no opt-out env var set), so it will continue posting batches to `https://ingest.t3.codes/batch/` as events are generated while running.

### Shell Environment & History Check
- Grepped `~/.zshrc`, `~/.bashrc`, `~/.zshenv`, `~/.zprofile`, `~/.bash_profile`, `~/.zsh_history`, `~/.bash_history`: **no `T3CODE_*` variables found**.
- Current process environment (`env`): only `T3CODE_CLI_PATH` is set (`T3CODE_TELEMETRY_ENABLED` is unset).

---

## 4. Verdicts on Background Claims

1. **Claim 1:** *"Reads `~/.codex/auth.json` and `~/.claude.json`, pulls the OpenAI `user_id` and Claude `accountUuid`, hashes them with unsalted SHA-256, and uploads them to link installs."*
   - **Verdict: CONFIRMED.**
   - **Evidence:** `apps/server/src/telemetry/Identify.ts` reads `~/.codex/auth.json` (`tokens.account_id` and `tokens.id_token` -> `https://api.openai.com/auth.user_id`) and `~/.claude.json` (`userID` and `oauthAccount.accountUuid`), hashes them with unsalted SHA-256 (`packages/shared/src/telemetryId.ts`), and passes them to `AnalyticsService.recordOwners` (`install.owner_observed`) and `distinct_id` (`AnalyticsService.ts`). This code is present and active in both installed app bundles, and both auth files exist with those fields on this machine.

2. **Claim 2:** *"Has had telemetry on by default since March 2026 with no in-app toggle, posting to a self-hosted ingest, PostHog, and Axiom."*
   - **Verdict: CONFIRMED (with nuance on Axiom & unmerged branch).**
   - **Evidence:**
     - Commit `ec3778bbf4` (`2026-03-05 17:42:53 -0800`) introduced default-on PostHog telemetry.
     - `AnalyticsService.ts` defaults `T3CODE_TELEMETRY_ENABLED` to `true` and posts to `https://ingest.t3.codes/batch/`, which archives and forwards to PostHog (`docs/user/telemetry.md`, `docs/internals/product-analytics.md`, confirmed by 16 HTTP 204 `POST https://ingest.t3.codes/batch/` requests in local logs).
     - Neither `feat/pinned-selections`, `upstream/main`, nor the installed desktop apps expose an in-app product analytics toggle in Settings (an unmerged branch `upstream/maria/takeover-pr-27424` adds `ProductAnalyticsControl.tsx`; mobile only has a crash-reports toggle; desktop Settings → Maintenance → Diagnostics only configures user-owned OTLP export).
     - Axiom (`api.axiom.co` / `us-east-1.aws.edge.axiom.co`) is used for T3 Connect relay tracing and mobile crash/trace telemetry: credentials are baked into upstream `T3 (Original Beta).app` (and `Network Persistent State` confirms a prior connection to `us-east-1.aws.edge.axiom.co`), though the locally-built `T3 (Pin).app` does not embed Axiom credentials.

3. **Claim 3:** *"The homepage line 'No telemetry unless you opt in' was deleted in June."*
   - **Verdict: CONFIRMED.**
   - **Evidence:** Commit `34bb18c8cf` (`2026-05-13`) on `apps/marketing/src/pages/index.astro` displayed a stat tile reading `No telemetry` / `Unless you opt in. Full stop.`. Commit `3bdaa6e100` (`2026-06-17`, *"Polish marketing homepage: nav, hero, and endorsements (#3137)"*) deleted that tile and replaced the stat grid with `.open-pitch`. (Note that default-on telemetry had already landed in code on `2026-03-05`, and `apps/marketing/src/pages/privacy-policy.astro` was later updated on `2026-10-06` in `3b44698d07`.)
