# HarvestRail Known Issues

## K1 - Phase 0 repository facts are unverified
- Status: Verified or documented
- Evidence: Repository audit confirmed executable devnet program ID, matching Anchor configuration and frontend IDL.
- What remains: Full live wallet transaction walkthrough and redeployment decision remain human verification.
- Next: Use HUMAN_TODO.md for live deployment verification.

## K2 - Deployment and API configuration are unavailable to the agent
- Status: Awaiting human
- Evidence: No verified runtime credentials or live deployment state are recorded.
- What to try next: Continue repository-only implementation and document exact human steps.

## K3 - Normal npm install has an existing peer-dependency conflict
- Status: Fixed
- Evidence: esbuild was raised from `^0.25.0` to `^0.28.0` to satisfy Vite 8 peers.
- What to verify: Run normal `npm install --no-audit --no-fund` and the build.
- What to try next: Re-run normal install and remove lockfile workaround if it succeeds.

## K4 - Anchor CLI is unavailable
- Status: Verified
- Evidence: `anchor --version` returned command not found; Solana CLI 4.5.0-beta.0 is available.
- What to try next: Document exact Anchor installation/deployment steps in HUMAN_TODO.md and continue implementation that can run without it.

## K5 - Vercel API routing and sponsor integrations are absent
- Status: Resolved in implementation
- Evidence: `api/` routes and `vercel.json` now exist.
- What remains: Vercel deployment and live API keys are unverified.
- Next: Test missing-key fallbacks locally and deploy after human credentials are configured.
