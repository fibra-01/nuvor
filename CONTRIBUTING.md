# Contributing to NUVOR

Thanks for helping improve NUVOR. Contributions should make the product more accurate, understandable, private and reliable.

## Before changing code

1. Read the product boundaries and limitations in [README.md](README.md).
2. Check existing pages, components, API clients and tests before creating replacements.
3. Preserve OpenApps integration files and required policy metadata.
4. Never commit secrets, real user messages, private URLs or report ownership tokens.

## Local setup

```sh
npm install --no-audit --no-fund
cp .env.example .env
npm run dev
```

Use Node.js 22.14 or newer.

## Validation

Run all checks before opening a pull request:

```sh
npm run typecheck
npm test
npm run build
```

Add or update tests when changing API validation, scan logic, privacy behavior, data storage, rate limits or user-facing error states.

## Product and security requirements

- Clearly distinguish heuristic evidence from confirmed threat intelligence.
- Never describe a URL as safe solely because its heuristic score is low.
- Never open user-submitted links as part of a scan.
- Keep user history local unless a feature clearly explains and obtains consent for a server-side transfer.
- Do not store full message text in history.
- Keep provider keys on the server and keep paid AI features opt-in.
- Show honest unavailable states instead of fabricated live data.
- Validate and bound all untrusted input.
- Maintain keyboard accessibility, responsive layouts and reduced-motion support.

## Pull request checklist

- [ ] The change solves a clear user problem.
- [ ] Existing project and OpenApps behavior is preserved.
- [ ] Tests cover relevant behavior.
- [ ] Typecheck, tests and production build pass.
- [ ] Documentation and configuration examples are updated.
- [ ] No secrets or personal data are included.
- [ ] Security claims match the implementation.
