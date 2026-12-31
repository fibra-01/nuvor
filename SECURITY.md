# Security Policy

## Scope

NUVOR is a defensive cybersecurity awareness tool. This policy covers the application, API, report handling and repository.

## Reporting a vulnerability

Please do not publish exploit details, private report data, credentials or personal information in a public issue.

Use GitHub's **Report a vulnerability** feature on this repository when available. If private reporting is unavailable, open a minimal issue asking for a private contact route without including exploit steps or sensitive data.

Include:
- A concise description and affected component/version.
- Impact and realistic conditions required to reproduce the issue.
- A safe reproduction outline, avoiding access to other people's data.
- Any suggested mitigation.

Allow reasonable time for investigation and a fix before public disclosure. Do not test against systems or accounts you do not own or have permission to assess.

## Security design notes

- Never commit API keys, moderator secrets, access tokens, private report data or real user messages.
- Keep Nebius credentials server-side; do not expose them through `VITE_*` variables.
- Keep AI explanations opt-in and bounded by rate limits, timeouts and output-token caps.
- Treat heuristic scan results as warning signals, not verified reputation verdicts.
- Do not make NUVOR fetch arbitrary submitted URLs. Any future external lookup must defend against SSRF, redirects to private networks, DNS rebinding and resource exhaustion.
- Do not expose private community report details in public endpoints or logs.
- Keep dependencies and Node.js on supported, patched versions.

## Supported versions

Security fixes are expected to target the latest code on the default development branch. Older deployments may not receive fixes.
