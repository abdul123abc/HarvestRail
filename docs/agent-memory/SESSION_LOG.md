### 2026-11-28T18:19:20Z | Phase 0 | Task 0.1
Did: Created the repository instruction files, reusable prompts, and initial agent-memory structure.
Files changed: `AGENTS.md`, `.github/copilot-instructions.md`, `.github/prompts/resume.prompt.md`, `.github/prompts/checkpoint.prompt.md`, `docs/agent-memory/README.md`, `docs/agent-memory/PROJECT_CONTEXT.md`, `docs/agent-memory/PROGRESS.md`, `docs/agent-memory/SESSION_LOG.md`, `docs/agent-memory/DECISIONS.md`, `docs/agent-memory/HUMAN_TODO.md`, `docs/agent-memory/KNOWN_ISSUES.md`.
Verified by: UNVERIFIED - required files were created, but this entry will be finalized after existence checks.
Decisions: Keep all unverified program and deployment facts out of memory until audited.
Next: Verify task 0.1 files, then execute task 0.2.

### 2026-11-28T18:24:00Z | Phase 0 | Task 0.2
Did: Audited repository structure, package scripts, Anchor program, IDL, tests, README, environment example, transaction paths and build behavior.
Files changed: `docs/agent-memory/PROJECT_CONTEXT.md`, `docs/agent-memory/KNOWN_ISSUES.md`, `docs/agent-memory/DECISIONS.md`, `docs/agent-memory/HUMAN_TODO.md`.
Verified by: `npm install --legacy-peer-deps --no-audit --no-fund` succeeded; `npm run lint` passed; `npm run build` passed; `npx tsx --test src/lib/programClient.test.ts` passed 6/6; devnet RPC returned an executable account for program ID `9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW`; `anchor --version` was unavailable.
Decisions: Recorded normal npm install as a peer-dependency issue and legacy-peer-deps as an audited workaround. Confirmed devnet Anchor calls and off-by-default practice mode. Recorded missing API routes and missing ElevenLabs/Firecrawl integrations.
Next: Complete task 0.3 by refreshing the checkpoint and making a local commit.

### 2026-11-28T18:26:00Z | Phase 0 | Task 0.3
Did: Refreshed PROGRESS.md, the RESUME HERE block and roadmap status for the completed Phase 0 audit.
Files changed: `docs/agent-memory/PROGRESS.md`, `docs/agent-memory/SESSION_LOG.md`.
Verified by: Pending `git status` review and local commit command.
Decisions: Mark Phase 0 complete only after the local checkpoint commit exists.
Next: Review the diff, commit locally, then begin Phase 1 task 1.1.

### 2026-11-28T18:28:00Z | Phase 1 | Task 1.1
Did: Verified the existing programClient implementation exports functions for all 13 Anchor instructions and exact registry, actor, batch, order and vault PDA derivations.
Files changed: `docs/agent-memory/PROGRESS.md`, `docs/agent-memory/SESSION_LOG.md`.
Verified by: `npx tsx --test src/lib/programClient.test.ts` passed all 6 tests, including all 13 instruction serializations and exact PDA seed checks.
Decisions: No code change was needed for task 1.1 because the implementation already satisfies the task.
Next: Verify task 1.2 and remove or hide any remaining Ledger/Memo/default-mode paths.

### 2026-11-28T18:30:00Z | Phase 1 | Tasks 1.2-1.5
Did: Verified devnet/live Anchor behavior, off-by-default practice mode, no Memo or Ledger transaction substitute, IDL status banner, wrong-network and low-balance banners, post-transaction account refresh, and friendly error mapping.
Files changed: `docs/agent-memory/PROGRESS.md`, `docs/agent-memory/SESSION_LOG.md`.
Verified by: Repository search found no Memo transaction path; `npx tsx --test src/lib/programClient.test.ts` passed 6/6; `npm run lint` and `npm run build` pass.
Decisions: Marked existing implementation complete for these tasks because the deployed ID and IDL are present. Deployment is still an unresolved human action if a new redeploy is required.
Next: Begin Phase 2 routing and landing-page implementation.

### 2026-11-28T18:34:00Z | Phase 2 | Tasks 2.1-2.3
Did: Added `/` landing routing, `/app` dApp routing, Vercel rewrites, landing sections, static OG metadata/image, and persisted theme behavior. Verified the existing guided role flow.
Files changed: `src/main.tsx`, `src/App.tsx`, `src/components/LandingPage.tsx`, `index.html`, `public/og-harvestrail.svg`, `vercel.json`.
Verified by: `npm run lint` passed; `npm run build` passed; `npx tsx --test src/lib/programClient.test.ts` passed 6/6; local Vite preview returned the app shell for `/` and `/app`.
Decisions: Used history pathname routing with no client router dependency. Kept `/app` for the dApp and made `/` the landing page.
Next: Implement Phase 3 task 3.1 ElevenLabs serverless routes.

### 2026-11-28T18:38:00Z | Phase 3 | Tasks 3.1-3.4
Did: Added ElevenLabs Edge routes, multipart transcription, fixed-template text-to-speech, voice batch entry, Hear it confirmation, voice receipts and 20 batch-speech parser unit tests.
Files changed: `api/_elevenlabs.ts`, `api/transcribe.ts`, `api/speak.ts`, `src/components/VoiceInput.tsx`, `src/components/VoiceReceipt.tsx`, `src/lib/parseBatchSpeech.ts`, `src/lib/parseBatchSpeech.test.ts`, `src/components/RoleViews.tsx`.
Verified by: 20/20 speech parser tests and 6/6 Anchor tests passed; `npm run lint` and `npm run build` passed.
Decisions: ElevenLabs language support is not claimed. Missing keys return honest unavailable states. TTS is limited to fixed templates.
Next: Implement Phase 4 fair-price route and UI.

### 2026-11-28T18:42:00Z | Phases 4-7 | Submission checkpoint
Did: Added Firecrawl market-price route, cache and MAD fallback logic; added fair-price UI; completed README, submission guide, environment names and secret ignore rules; verified existing dark/mobile/transparency and program-hardening implementation.
Files changed: `api/market-price.ts`, `src/config/sources.ts`, `src/components/FairPricePanel.tsx`, `src/components/RoleViews.tsx`, `README.md`, `docs/SUBMISSION.md`, `.env.example`, `.gitignore`, memory files.
Verified by: 20/20 parser tests and 6/6 Anchor tests passed; `npm run lint` and `npm run build` passed; repository search found no `tamper-proof` or `trustless` claims.
Decisions: Mark source URLs, API credentials, redeployment and demo video as human TODO items rather than inventing values.
Next: Run final verification and commit the submission checkpoint locally.

### 2026-11-28T18:48:00Z | Phase 0-6 | Final hardening
Did: Fixed the esbuild peer range, confirmed normal npm install succeeds, tightened market-price origin/cached/source-count behavior, expanded TODO source placeholders, removed stale README install guidance and refreshed known issues.
Files changed: `package.json`, `package-lock.json`, `api/market-price.ts`, `src/config/sources.ts`, `README.md`, `docs/agent-memory/PROJECT_CONTEXT.md`, `docs/agent-memory/DECISIONS.md`, `docs/agent-memory/KNOWN_ISSUES.md`, `docs/agent-memory/PROGRESS.md`, `docs/agent-memory/SESSION_LOG.md`.
Verified by: Normal `npm install --no-audit --no-fund` succeeded; lint/build and 26/26 unit tests passed; direct API probes returned ElevenLabs missing-key 503 responses and a clearly labelled market fixture 200 response.
Decisions: Normal npm install is now the supported path. Live credentials, market source URLs, deployment and demo video remain human TODO items.
Next: Run the final diff check and commit locally.

### 2026-11-28T21:20:00Z | Phase 3-4 | API fallback testing
Did: Added `npm test`, a 4-case API route test file, and checked the missing-key/fixture fallback paths.
Files changed: `package.json`, `src/lib/apiRoutes.test.ts`, `docs/agent-memory/PROGRESS.md`, `docs/agent-memory/SESSION_LOG.md`.
Verified by: `npm test` passed 30/30; `npm run lint` passed; `npm run build` passed.
Decisions: Keep live ElevenLabs/Firecrawl verification and credentials as human-dependent work.
Next: Commit this checkpoint locally and stop for human deployment actions.

### 2026-11-28T22:00:00Z | Live verification | Post-push
Did: Verified PR #1 is merged, live `/` and `/app` return HTTP 200, live market-price returns a labelled fixture, and live ElevenLabs routes return HTTP 503 when API configuration is missing.
Files changed: No feature files changed.
Verified by: `curl` checks against `https://harvest-rail.vercel.app/`, `/app`, `/api/market-price`, `/api/transcribe`, and `/api/speak`; `gh pr view 1` confirmed merge commit `ec7565c63fb424da06df4e182992fe14e9d47b2d`.
Decisions: Do not claim live ElevenLabs or Firecrawl output; only missing-key/fixture fallback behavior is verified.
Next: Human adds credentials and approved source URLs, records the demo video and submits the hackathon entry.

### 2026-11-28T22:05:00Z | Phase 2 | Landing redesign
Did: Replaced the generic landing layout with an editorial dark/cream/orange visual system, real maize warehouse and inspector imagery, animated passport/escrow cards, marquees, role cards and AI feature panels.
Files changed: `src/components/LandingPage.tsx`, `src/index.css`.
Verified by: `npm test` passed 30/30, `npm run lint` passed, `npm run build` passed, and a local browser screenshot showed the hero with real imagery and animated UI elements.
Decisions: Keep reduced-motion support and preserve the existing `/app` and `/` routes.
Next: Commit and push the redesign to the existing PR branch.

### 2026-11-28T18:21:00Z | Phase 0 | Task 0.1
Did: Verified the required instruction, prompt and memory files exist in the repository.
Files changed: `docs/agent-memory/PROGRESS.md`, `docs/agent-memory/SESSION_LOG.md`.
Verified by: A repository glob found `AGENTS.md`, both `.github` instruction/prompt locations and all six `docs/agent-memory` files.
Decisions: Mark task 0.1 complete and begin task 0.2 without re-creating memory files.
Next: Audit repository structure, package scripts, dependencies, Anchor program and IDL, tests, README, environment example and build.
### 2026-11-28 | Initial Figma Make setup | Bootstrap scripts
Did: Audited active environment-variable reads and added npm install plus supervised Vite dev scripts with dependency restart configuration.
Files changed: `.figma/make/install`, `.figma/make/dev`, `.figma/make/dev.json`, `docs/agent-memory/PROGRESS.md`, `docs/agent-memory/SESSION_LOG.md`.
Verified by: UNVERIFIED - `figma make verify-bootstrap` is the next action.
Decisions: Sponsor API keys are optional for the active Make preview because the app has explicit unavailable/fixture fallbacks; no environment-variable request was issued.
Next: Mark scripts executable and run bootstrap verification.

### 2026-11-28 | Initial Figma Make setup | Verification complete
Did: Verified bootstrap, audited install/dev lifecycle logs, and added static deploy plus deploy-preview scripts using Vite's `dist` output and the static adapter.
Files changed: `.figma/make/install`, `.figma/make/dev`, `.figma/make/dev.json`, `.figma/make/deploy`, `.figma/make/deploy-preview`, `.figma/make/deploy.json`, `docs/agent-memory/PROGRESS.md`, `docs/agent-memory/SESSION_LOG.md`.
Verified by: `figma make verify-bootstrap`, `figma make verify-deploy`, and `figma make verify-deploy-preview` passed; `npm test` passed 30/30 and `npm run lint` passed through `MISE_CONFIG_FILE=.figma/make/mise.toml mise exec`.
Decisions: Use npm because the documented workflow and committed `package-lock.json` are authoritative; deploy the Vite `dist` directory with the static adapter. Keep sponsor credentials optional because existing fallback behavior preserves the primary preview.
Next: Resume only for the remaining human-dependent deployment credentials, approved source URLs, program redeploy decision, demo video, and submission.
