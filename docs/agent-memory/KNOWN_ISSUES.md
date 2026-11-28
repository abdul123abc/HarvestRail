# HarvestRail Known Issues

## K1 - Phase 0 repository facts are unverified
- Status: Open
- Evidence: The master prompt lists suspected weaknesses, but repository files have not yet been fully audited.
- What to verify: Transaction mode, `declare_id!`, IDL copies, deployed program ID, build status and README claims.
- Next: Execute task 0.2.

## K2 - Deployment and API configuration are unavailable to the agent
- Status: Open
- Evidence: No verified runtime credentials or live deployment state are recorded.
- What to try next: Continue repository-only implementation and document exact human steps.

## K3 - Normal npm install has an existing peer-dependency conflict
- Status: Verified
- Evidence: `npm install --no-audit --no-fund` resolved Vite 8.4.0 against esbuild 0.25.12 and rejected the peer range.
- What succeeded: `npm install --legacy-peer-deps --no-audit --no-fund`, followed by a passing lint and build.
- What to try next: Prefer fixing the manifest peer alignment in a later dependency task, but do not change dependencies without a one-line DECISIONS entry.

## K4 - Anchor CLI is unavailable
- Status: Verified
- Evidence: `anchor --version` returned command not found; Solana CLI 4.5.0-beta.0 is available.
- What to try next: Document exact Anchor installation/deployment steps in HUMAN_TODO.md and continue implementation that can run without it.

## K5 - Vercel API routing and sponsor integrations are absent
- Status: Verified
- Evidence: Repository audit found no `api/` directory and no `vercel.json`; no ElevenLabs or Firecrawl route references exist.
- What to try next: Implement Phase 3 and Phase 4 routes and routing config in later tasks.
