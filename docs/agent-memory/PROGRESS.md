# HarvestRail Progress

## RESUME HERE
- **Current phase:** Phase 0 - Scaffold memory and audit
- **Last completed task:** 0.3 - Phase 0 memory and audit checkpoint prepared
- **Exact next action:** Begin Phase 1, task 1.1: inspect and, if needed, complete the Anchor program client with exact PDA seeds and instruction coverage.
- **Files currently being edited:** None after the checkpoint commit
- **How to verify the last change:** `npm run lint`, `npm run build`, and `npx tsx --test src/lib/programClient.test.ts` all pass; devnet program account check returned executable true.
- **Blockers:** Anchor CLI unavailable; use existing frontend/program client work and document deployment steps for the human.

## Roadmap

**Phase 0 - Scaffold memory and audit (P0)**
- [x] 0.1 Create all memory files from section 1.
- [x] 0.2 Audit the repo: folder structure, package/config, Anchor program, tests, README, Vercel config, install and build.
- [x] 0.3 Commit the audit and roadmap checkpoint.

**Phase 1 - Make the demo real on devnet (P0)**
- [ ] 1.1 Create the Anchor program client using the IDL and exact PDA seeds.
- [ ] 1.2 Make devnet the default and remove/hide Ledger and Memo transaction paths.
- [ ] 1.3 Add the Program not configured banner and exact deployment steps.
- [ ] 1.4 Detect network/account/balance issues and refetch accounts after transactions.
- [ ] 1.5 Add friendly mapping for program error codes.

**Phase 2 - Landing page and routing (P0)**
- [ ] 2.1 Add `/`, `/app` routing and Vercel rewrites.
- [ ] 2.2 Build the landing page, SEO, Open Graph and themes.
- [ ] 2.3 Add the guided role flow and progress UI.

**Phase 3 - ElevenLabs integration (P0)**
- [ ] 3.1 Add `/api/transcribe` and `/api/speak`.
- [ ] 3.2 Add voice batch entry with confirmation.
- [ ] 3.3 Add spoken confirmations and voice receipts.
- [ ] 3.4 Implement `parseBatchSpeech()` with 20+ unit tests.

**Phase 4 - Firecrawl integration (P0/P1)**
- [ ] 4.1 Add `/api/market-price`.
- [ ] 4.2 Add fair price panels.

**Phase 5 - Polish (P1)**
- [ ] 5.1 Add persisted dark mode and accessibility work.
- [ ] 5.2 Add mobile and loading/error/empty-state polish.
- [ ] 5.3 Add transparency language and remove unsupported trust claims.

**Phase 6 - Docs and submission (P0)**
- [ ] 6.1 Rewrite README.md.
- [ ] 6.2 Create `docs/SUBMISSION.md`.
- [ ] 6.3 Complete `.env.example` and secret ignore checks.

**Phase 7 - Program hardening (P1)**
- [ ] 7.1 Add farmer-set price and escrow minimum.
- [ ] 7.2 Add buyer refund after delivery deadline.
- [ ] 7.3 Bound acceptance and delivery windows.
- [ ] 7.4 Restrict registry initialization.
- [ ] 7.5 Prevent role conversion and invalid attestations.
- [ ] 7.6 Add Anchor tests and redeploy documentation.
