# OPENAPPS.md

How this app works, for its agent and its creator.
Whoever decides what gets built also decides how work is split between the app and its agent; when nobody has, the agent decides and writes the choice here.
This file can link other files in this repository.
The agent reads this file as it stands in the latest published release, at the start of every run.

## Purpose

NUVOR is an evidence-based cybersecurity awareness platform with a React/TypeScript frontend and a typed Express API. Its current experience includes LinkGuard URL heuristics, MessageGuard scam-pattern analysis, DNS/domain inspection, optional AbuseIPDB public-IP reputation, community reporting, browser-local scan history, a transparent threat-coverage dashboard and optional Nebius AI explanations.

The project keeps the OpenApps-managed frontend foundation (`@bounded-sh/client`, `bounded-app-id`, `policy.json` and `openapps.json`) intact. The application does not open submitted links. Heuristic findings are not verified reputation verdicts; AbuseIPDB is optional and checks public IP addresses only; the threat dashboard is not a continuous global feed. AI explanations are disabled by default and require a server-side key and explicit configuration. Production deployment still requires environment setup, review and approval.

## Working agreement

- Keep the app maintainable by both its creator and its agent.
- Prefer OpenApps-managed capabilities for new features; preserve an imported app's existing framework, services, data, authentication and behavior unless whoever decides what gets built chooses a migration.
- An Owned app may keep creator-managed dependencies and securely configured credentials; meet the separate ownership and credential requirements before opening it.
- Keep the complete editable source synced whenever the app is deployed.
- Preserve `openapps.json`, the required top-level `policy.json` blocks and the `bounded-app-id` meta tag. Keep secrets out of frontend code and committed files.
