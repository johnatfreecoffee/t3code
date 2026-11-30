# Custom Fork Add-ons (`johnatfreecoffee/t3code`)

This fork layers intentional local add-ons cleanly on top of upstream `pingdotgg/t3code` (branched from `82b10d546c` and merged forward to upstream `48a383ca6f` via `adbb2fb178`).

---

## 1. Pinned Selections (`feat/pinned-selections`, tip `b87cc5cd89`)

Allows highlighting and pinning text spans inside a thread so important snippets stay accessible across long threads and thread settlement.

### First-parent Commits on `origin/feat/pinned-selections`

1. `80ee49fd7c` — `feat(web): pin highlighted text in a thread`
2. `781eaf1073` — `fix(web): give thread-action tests a pin store`
3. `2fa8fceee4` — `feat(desktop): pin selected thread text from the menu`
4. `2254e28032` — `fix(web): list pins in thread details`
5. `da2ef1fd7c` — `fix(web): jump to a pin from thread details`
6. `adbb2fb178` — `merge: bring main into pinned selections` (upstream `48a383ca6f`)
7. `52fed9baf5` — `fix(web): preserve pin highlights and ui preferences`
8. `55291979c7` — `fix(web): reveal folded and hidden pinned text`
9. `b87cc5cd89` — `fix(web): preserve and reveal pinned selections`

### Key Capabilities & Files

- **Pinned selections state, reveal & selection restoration:**
  - `apps/web/src/pinnedSelections.ts`, `apps/web/src/pinnedSelections.test.ts`
  - `apps/web/src/pinnedSelectionReveal.ts`
  - `apps/web/src/lib/assistantTextSelection.ts`
  - `apps/web/src/uiStateStore.ts`, `apps/web/src/uiStateStore.test.ts`
  - `apps/web/src/rightPanelStore.ts`
  - `apps/web/src/commandPaletteStore.ts`
- **Thread timeline, details panel & command palette integration:**
  - `apps/web/src/components/chat/PinnedSelectionsSection.tsx`
  - `apps/web/src/components/chat/ThreadDetailsPanel.tsx`
  - `apps/web/src/components/chat/MessagesTimeline.tsx`, `apps/web/src/components/chat/MessagesTimeline.logic.test.ts`
  - `apps/web/src/components/chat/threadFindHighlights.ts`
  - `apps/web/src/components/chat/usePinnedSelectionTimeline.ts`, `apps/web/src/components/chat/usePinnedSelectionTimeline.test.ts`
  - `apps/web/src/components/chat/useThreadLifecycle.tsx`
  - `apps/web/src/components/ChatView.tsx`
  - `apps/web/src/components/CommandPalette.tsx`, `apps/web/src/components/CommandPaletteResults.tsx`
  - `apps/web/src/components/sidebar/SidebarThreadRow.tsx`
  - `apps/web/src/hooks/useThreadActions.ts`, `apps/web/src/hooks/useThreadActions.permissions.test.ts`, `apps/web/src/hooks/useThreadActions.undo.test.ts`
  - `apps/web/src/index.css`
- **Keybindings & Desktop Context Menu (`Cmd+P` while text is selected + right-click Pin):**
  - `packages/contracts/src/keybindings.ts`
  - `packages/shared/src/keybindings.ts`
  - `apps/server/src/keybindings.ts`, `apps/server/src/keybindings.test.ts`
  - `apps/web/src/keybindings.ts`
  - `apps/web/src/components/settings/KeybindingsSettings.logic.ts`
  - `apps/desktop/src/window/DesktopWindow.ts`, `apps/desktop/src/window/DesktopWindow.test.ts`

---

## 2. Telemetry Removal + Settings Toggle (`feat/telemetry-off-toggle`)

Layered on top of `origin/feat/pinned-selections` (`b87cc5cd89`):

- **Server & Shared Product Telemetry Removed:**
  - Deleted `apps/server/src/telemetry/` (`AnalyticsService.ts`, `Identify.ts`, `ProviderDimensions.ts`, `ProviderUsageAnalytics.ts`, `DelegatedTaskAnalytics.ts`, `FeatureUsage.ts`, and all `.test.ts` files).
  - Deleted `packages/shared/src/telemetryId.ts` and `telemetryId.test.ts`; removed `./telemetryId` export from `packages/shared/package.json`.
  - Removed all auth-file identity reads (`~/.codex/auth.json` for `Identify`, `~/.claude.json` for `Identify`, `~/.t3/userdata/anonymous-id`, `CLOUD_LINKED_USER_ID`, `openAiUserId`), `ingest.t3.codes/batch/` PostHog batching, and callers across `apps/server/src/server.ts`, `serverRuntimeStartup.ts`, `ws.ts`, `config.ts`, `GuestShareService.ts`, `McpHttpServer.ts`, `CodexChatGptAuth.ts`, `CodexChatGptHandoff.ts`, `ProviderEventIngestor.ts`, `ProviderTurnStartService.ts`, and `RunExecutionService.ts`.
- **Client Owner/Device Tracking Removed:**
  - Removed `AnalyticsDevice` capability (`packages/client-runtime/src/platform/capabilities.ts`), `ClientOwnerParams` / `readClientOwnerParams` / `clientOwner` & `clientDevice` query parameters (`packages/client-runtime/src/authorization/remote.ts`, `connection/resolver.ts`), `t3code:analytics-device-id` localStorage tracking (`apps/web/src/connection/platform.ts`), and `AnalyticsDevice` wiring in `apps/mobile/src/connection/platform.ts`.
- **Relay / Axiom OTLP Product Telemetry & `expo-observe` Neutralized:**
  - Neutralized `RelayTracing.layer` (`packages/shared/src/relayTracing.ts`) to remove `OtlpTracer` / `X-Axiom-Dataset` network export while preserving `withRelayClientTracing` / `withLocalTracing` span boundaries.
  - Neutralized `resolveRelayClientTracingConfig` / `resolveRelayTracingConfig` / `resolveTracingConfig`, `getRelayTelemetryEnabled` (`apps/desktop/src/ipc/methods/window.ts`), Vite env defines (`apps/server/vite.config.ts`, `apps/web/vite.config.ts`, `scripts/lib/public-config.ts`), `apps/mobile/app.config.ts` (`observeEndpointUrl: "https://observe.invalid"`, removed `api.axiom.co/v1/traces` default), `apps/mobile/src/features/observability/observe.ts`, `apps/mobile/src/features/observability/tracing.ts`, `apps/mobile/src/features/cloud/publicConfig.ts`, and `apps/mobile/src/components/RenderErrorBoundary.tsx`.
  - Preserved local diagnostics/resource monitoring (`DesktopTelemetryPublisher`, `apps/server/src/resourceTelemetry/*`, `ResourceTelemetryDiagnostics`) and user-configured local OTLP export (`TelemetryExportSettings`, `Observability.ts` local NDJSON trace files).
- **Settings "Telemetry" Toggle (Default OFF, Permanent No-op) & Onboarding Notice:**
  - Added `telemetryEnabled` (default `false`) to `ClientSettingsSchema` and `ClientSettingsPatch` (`packages/contracts/src/settings.ts`).
  - Added a `"Telemetry"` `Switch` under General → Privacy (`apps/web/src/components/settings/SettingsPanels.tsx`) and search entry (`apps/web/src/components/settings/settingsSearch.ts`). Defaults to OFF, persists across restarts, and performs no collection or network requests even if turned ON.
  - Updated onboarding `TelemetryNotice` (`apps/web/src/components/onboarding/WelcomePage.tsx`) to accurately reflect that product telemetry is removed in this build.
  - Defaulted mobile Diagnostics `"Send crash reports"` switch (`apps/mobile/src/features/diagnostics/SettingsDiagnosticsRouteScreen.tsx`) to OFF and made it a permanent no-op.

---

## 3. Rebasing onto Future Upstream

Keep `origin/feat/pinned-selections` and `feat/telemetry-off-toggle` cleanly stacked on top of `upstream/main`:

```bash
git fetch upstream
# 1. Rebase the Pin feature branch onto upstream/main
git checkout feat/pinned-selections
git rebase upstream/main

# 2. Rebase the Telemetry Removal + Toggle layer onto the rebased Pin branch
git checkout feat/telemetry-off-toggle
git rebase --onto feat/pinned-selections <old-pinned-selections-tip> feat/telemetry-off-toggle
```

### Rebase Conflict Hotspots to Check

- `apps/server/src/server.ts`, `apps/server/src/ws.ts`, `apps/server/src/serverRuntimeStartup.ts`, `apps/server/src/orchestration-v2/ProviderEventIngestor.ts`, `apps/server/src/orchestration-v2/ProviderTurnStartService.ts`, `apps/server/src/orchestration-v2/RunExecutionService.ts`, `apps/server/src/mcp/McpHttpServer.ts`, `apps/server/src/guest/GuestShareService.ts`, `apps/server/src/provider/CodexChatGptAuth.ts`: if upstream adds new `AnalyticsService` / `telemetry` call sites, drop them cleanly.
- `packages/contracts/src/settings.ts` & `apps/web/src/components/settings/SettingsPanels.tsx`: keep `telemetryEnabled: false` default and ensure it remains wired to zero collection/network calls.
- `apps/desktop/src/window/DesktopWindow.ts`, `apps/web/src/keybindings.ts`, `apps/web/src/components/chat/ThreadDetailsPanel.tsx`: Pin feature touchpoints.
- Verify after rebasing:
  - Run tests (including Pin tests & settings tests)
  - Grep source & built bundle to verify zero `ingest.t3.codes`, `posthog`, `openAiUserId`, `accountUuid` telemetry, or T3 Axiom endpoints remain.
