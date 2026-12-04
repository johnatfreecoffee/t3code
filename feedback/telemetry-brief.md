# T3 Code: Audit + Telemetry Removal + Settings Toggle (preserve custom add-ons)

Work in this repo: `/Users/johnromano/Documents/T3/t3code`
Current branch: `feat/pinned-selections` (John's T3 Pin feature branch, tracking `origin/feat/pinned-selections`).
Fork remote `origin`: `https://github.com/johnatfreecoffee/t3code.git`
Upstream remote `upstream`: `https://github.com/pingdotgg/t3code.git` — DO NOT push or open a PR against upstream.

This brief is at `feedback/telemetry-brief.md`. Do **not** commit this file, or anything under `feedback/`.

Do both jobs below, in order. Finish Job 1 (audit report) before editing any source for Job 2.

## Hard rules

- Treat the claims in the "Background claims to verify" section as **claims to verify, not facts**. Investigate and report what is actually true on this machine and in this codebase.
- Never print secrets, passwords, tokens, PINs, codes, card digits, bank numbers, or the contents of auth/credential files. That includes values such as `user_id`, `accountUuid`, emails, hashes of those values, API keys, and auth.json / .claude.json contents. Report **only paths** and **whether they were read / whether a value of that kind existed**, never the values themselves.
- Do **not** quit, restart, replace, or overwrite the running T3 Pin app. It is running now as `/Applications/T3 (Pin).app` with user data at `~/Library/Application Support/t3code-v2`. Build only. Leave installing any new build for John to approve later.
- Do **not** touch `/Users/johnromano/Documents/T3/restore-beta.sh`, `/Users/johnromano/Documents/T3/swap-in-pin-build.sh`, or the T3 Original Beta backup / restore flow.
- Do not restart the Mac. Do not settle this thread. Do not use cloud agents.
- Do not merge the PR.
- Keep the pin feature working (`feat/pinned-selections`).

## Background claims to verify (not facts)

An email alleged that T3 Code (pingdotgg/t3code):

1. Reads `~/.codex/auth.json` and `~/.claude.json`, pulls the OpenAI `user_id` and Claude `accountUuid`, hashes them with unsalted SHA-256, and uploads them to link installs.
2. Has had telemetry on by default since March 2026 with no in-app toggle, posting to a self-hosted ingest, PostHog, and Axiom.
3. The homepage line "No telemetry unless you opt in" was deleted in June.

Verify or refute each claim from the installed app, local data, live network, and this source tree. Say what you found, with file paths and evidence, but no secret values.

## Job 1 — AUDIT (read-only)

Do not edit source, config, or the installed app during this job. Read, search, and report only.

1. Find the installed T3 app and/or CLI and its data directories. Known starting points (confirm and add any others you find):
   - `/Applications/T3 (Pin).app`
   - `~/Library/Application Support/t3code-v2`
   - `~/.local/share`, `~/.t3*`, this project dir, `~/Library/Logs`, LaunchAgents/LaunchDaemons, cron/at jobs related to T3
2. Find `Identify.ts`, `AnalyticsService.ts`, and `ProviderUsageAnalytics.ts` (or their equivalents) in the source tree and, if present, in the installed app bundle. List every file path they read and every endpoint they post to. Follow imports and env-gated paths (including `T3CODE_*` env vars).
3. Check local logs, caches, and DBs (`~/Library/Application Support`, `~/.local/share`, `~/.t3*`, the project dir, and the app's user-data dir) for telemetry events. Report event names, destination hosts, and timestamps if present — never payload identifiers or secrets.
4. Run `lsof -iTCP -sTCP:ESTABLISHED` and look for connections from T3 processes to T3 ingest / PostHog / Axiom / other telemetry domains. Report process name, pid, and remote host/port only.
5. Grep shell history, `~/.zshrc`, and `~/.bashrc` for `T3CODE_` env vars. Report variable **names** only, not values.
6. Deliver a plain-language audit report covering:
   - Whether the installed app (or this source) reads the auth files named in the claims
   - Whether anything was sent, and what left the machine (hosts, event types, not secret payloads)
   - Whether anything is still running or scheduled that would send telemetry
   - A clear verdict on each of the three background claims: confirmed, refuted, or inconclusive, with evidence

Write the audit report to `feedback/telemetry-audit.md` (do not commit it) and also include the full report in your final thread reply.

## Job 2 — REMOVE + TOGGLE

Only start this after the audit report is written.

Work on a **new branch off `feat/pinned-selections`**. Suggested name: `feat/telemetry-off-toggle`. Do not commit onto `feat/pinned-selections` itself. Do not push to `upstream`.

### (1) Inventory add-ons first

Before editing anything, inventory John's custom add-ons (diff this branch against upstream `pingdotgg/t3code`, and against `origin/main` if useful) into `CUSTOM_ADDONS.md` at the repo root. List every intentional Pin / local fork change so it can be preserved.

### (2) Delete telemetry

Delete all telemetry code, including env-gated paths and PostHog, Axiom, and OTEL init that exist to send product analytics / install-linking / usage telemetry. Be careful:

- Do not rip out unrelated infrastructure. This repo contains vendor trees (e.g. `.repos/alchemy-effect`) and docs about cloud product telemetry APIs; do not gut third-party subtrees or unrelated AWS/GCP "Telemetry" type wrappers. Focus on T3 Code's own client/app/server analytics, identify/install-linking, PostHog, Axiom, and OTEL init used to export T3 product telemetry.
- If a module is only used for telemetry, delete it. If telemetry is mixed into a larger module, remove the telemetry paths and leave the rest.
- Remove or neutralize network calls, event queues, hashed-identity upload, and default-on collection.

### (3) Settings toggle

Add a Settings "Telemetry" switch, default **OFF**, persisted in config. When the switch is on, it must still **do nothing** (no network calls, no collection). The switch exists so the UI is honest and the default stays off. When off, same: no telemetry.

### (4) Rebase-friendly layer

Keep the add-ons (Pin feature and this telemetry removal + toggle) in a clearly marked layer that rebases cleanly onto future upstream. Document the rebase steps in `CUSTOM_ADDONS.md`.

### (5) Build, test, verify

- Build and test. Make sure the pin feature still works (unit/existing pin tests at minimum; do not launch or install over the running app).
- Grep the source and the built bundle for remaining telemetry network calls (PostHog, Axiom, ingest hosts, identify/hash-upload, OTEL exporters used for product telemetry). Confirm zero remain.
- Do not install the new build into `/Applications`. If a build artifact is produced, leave it in the repo's usual release/dist location and say where it is.

### (6) Push and open a PR on the fork only

- Push the new branch to `origin` (`johnatfreecoffee/t3code`).
- Open a PR **inside** `johnatfreecoffee/t3code` (base should be `feat/pinned-selections` on the fork). **NOT** against `pingdotgg/t3code`.
- Do not merge the PR.
- In the PR body: summarize the audit (no secrets), the telemetry deletion, the toggle behavior, test results, and that John must approve any install of the new build.

## Final reply

Your final message must include:

1. The audit findings in plain words, including a verdict on each background claim
2. The PR link
3. The commit hash(es)
4. Test results, including the grep confirmation of zero remaining telemetry network calls
5. A summary of `CUSTOM_ADDONS.md`
6. Anything John needs to do (especially: do not auto-install; he must approve installing the new build)

If you are blocked (auth, multiple-choice, missing tool), stop and say exactly what is needed. Do not guess at secrets or bypass checks.
