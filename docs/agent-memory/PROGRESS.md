# HarvestRail Progress

## RESUME HERE
- **Current phase:** Initial Figma Make import setup complete
- **Last completed task:** Added and verified bootstrap, static deploy, and static deploy-preview lifecycle scripts.
- **Exact next action:** Resume only for human-dependent sponsor credentials, approved live source URLs, program redeploy decision, demo video, and submission.
- **Files currently being edited:** None
- **How to verify the last change:** `figma make verify-bootstrap`, `figma make verify-deploy`, and `figma make verify-deploy-preview` all pass; `npm test` and `npm run lint` pass through the pinned mise toolchain.
- **Blockers:** No Figma setup blocker. Human actions remain for optional sponsor credentials, approved live source URLs, redeploy decision, video and submission.

## Roadmap

**Phase 0 - Scaffold memory and audit (P0)**
- [x] 0.1 Create all memory files from section 1.
- [x] 0.2 Audit the repo: folder structure, package/config, Anchor program, tests, README, Vercel config, install and build.
- [x] 0.3 Commit the audit and roadmap checkpoint.

**Phase 1 - Make the demo real on devnet (P0)**
- [x] 1.1 Create the Anchor program client using the IDL and exact PDA seeds.
- [x] 1.2 Make devnet the default and remove/hide Ledger and Memo transaction paths.
- [x] 1.3 Add the Program not configured banner and exact deployment steps.
- [x] 1.4 Detect network/account/balance issues and refetch accounts after transactions.
- [x] 1.5 Add friendly mapping for program error codes.

**Phase 2 - Landing page and routing (P0)**
- [x] 2.1 Add `/`, `/app` routing and Vercel rewrites.
- [x] 2.2 Build the landing page, SEO, Open Graph and themes.
- [x] 2.3 Add the guided role flow and progress UI.

**Phase 3 - ElevenLabs integration (P0)**
- [x] 3.1 Add `/api/transcribe` and `/api/speak`.
- [x] 3.2 Add voice batch entry with confirmation.
- [x] 3.3 Add spoken confirmations and voice receipts.
- [x] 3.4 Implement `parseBatchSpeech()` with 20+ unit tests.

**Phase 4 - Firecrawl integration (P0/P1)**
- [x] 4.1 Add `/api/market-price`.
- [x] 4.2 Add fair price panels.

**Phase 5 - Polish (P1)**
- [x] 5.1 Add persisted dark mode and accessibility work.
- [x] 5.2 Add mobile and loading/error/empty-state polish.
- [x] 5.3 Add transparency language and remove unsupported trust claims.

**Phase 6 - Docs and submission (P0)**
- [x] 6.1 Rewrite README.md.
- [x] 6.2 Create `docs/SUBMISSION.md`.
- [x] 6.3 Complete `.env.example` and secret ignore checks.

**Phase 7 - Program hardening (P1)**
- [x] 7.1 Add farmer-set price and escrow minimum.
- [x] 7.2 Add buyer refund after delivery deadline.
- [x] 7.3 Bound acceptance and delivery windows.
- [x] 7.4 Restrict registry initialization.
- [x] 7.5 Prevent role conversion and invalid attestations.
- [x] 7.6 Add Anchor tests and redeploy documentation.
