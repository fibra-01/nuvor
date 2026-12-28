# OPENAPPS.md

How this app works, for its agent and its creator.
Whoever decides what gets built also decides how work is split between the app and its agent; when nobody has, the agent decides and writes the choice here.
This file can link other files in this repository.
The agent reads this file as it stands in the latest published release, at the start of every run.

## Purpose

NUVOR is an evidence-based cybersecurity platform. Its first working capability is LinkGuard: a URL warning-sign scanner that explains what it found and clearly states that heuristic checks are not a verified reputation verdict.

The project keeps the OpenApps-managed frontend foundation (`@bounded-sh/client`, `bounded-app-id`, `policy.json` and `openapps.json`) intact while adding a separate typed Express API for scanner and future threat-intelligence endpoints. Scan history, domain intelligence, threat monitoring and AI explanation UI are planned next; the AI explain endpoint is disabled by default until explicitly enabled with cost controls and, for production use, access control.

## Working agreement

- Keep the app maintainable by both its creator and its agent.
- Prefer OpenApps-managed capabilities for new features; preserve an imported app's existing framework, services, data, authentication and behavior unless whoever decides what gets built chooses a migration.
- An Owned app may keep creator-managed dependencies and securely configured credentials; meet the separate ownership and credential requirements before opening it.
- Keep the complete editable source synced whenever the app is deployed.
- Preserve `openapps.json`, the required top-level `policy.json` blocks and the `bounded-app-id` meta tag. Keep secrets out of frontend code and committed files.
