# HarvestRail Project Context

## Mission
HarvestRail gives each crop batch a Solana-based digital passport that approved inspectors can stamp. A buyer's payment is held in a program-owned escrow vault until delivery is confirmed.

## Repository
- Repo: `github.com/abdul123abc/HarvestRail`
- Live demo: `https://harvest-rail.vercel.app`
- Network target: Solana devnet

## Stack
- Frontend: React 19, Vite, Tailwind v4, `@solana/web3.js`
- Solana program: Anchor 0.30.1
- Sponsor integrations planned: ElevenLabs speech-to-text/text-to-speech and Firecrawl market-price extraction

## Repository folder map
- `src/` - React application, wallet and program client code
- `src/components/` - role screens and UI components
- `src/lib/` - Solana, wallet, local/practice and utility logic
- `src/idl/harvestrail.json` - frontend Anchor IDL copy
- `public/assets/aistudio/idl_ad824a7b.json` - additional IDL copy
- `programs/harvestrail/src/lib.rs` - Anchor program
- `tests/harvestrail.ts` - Anchor TypeScript tests
- `docs/agent-memory/` - durable agent memory

## Unverified facts
- Live transaction behavior on the devnet program still requires a full wallet walkthrough.
- Sponsor routes and environment variables are not yet implemented.

## Verified Phase 0 facts
- The devnet program account for `9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW` exists and is executable.
- `declare_id!` uses that deployed program ID and is not a placeholder.
- `Anchor.toml` targets the same ID on localnet and devnet.
- `src/idl/harvestrail.json` and `public/assets/aistudio/idl_ad824a7b.json` are present. The frontend IDL validates and loads 13 instructions.
- The normal frontend flow uses `@coral-xyz/anchor` program methods on devnet, not SPL Memo instructions.
- Practice mode is off by default and explicitly simulates state locally.
- There is currently no `api/` directory and no `vercel.json`.
- ElevenLabs and Firecrawl routes/integrations are not implemented.
- Normal `npm install` fails on an existing Vite/esbuild peer conflict. `npm install --legacy-peer-deps --no-audit --no-fund` succeeded.
- `npm run lint` passes.
- `npm run build` passes.
- `npx tsx --test src/lib/programClient.test.ts` passes all 6 tests.
- Anchor CLI is not available in the current shell. Solana CLI is available.

## Sponsor environment variable names
- `ELEVENLABS_API_KEY`
- `ELEVENLABS_VOICE_ID`
- `FIRECRAWL_API_KEY`
- `VITE_PROGRAM_ID`

Never store values in repository files or memory logs.

## Hackathon requirements
- Solana program deployed to devnet or mainnet
- Public GitHub repository and complete README
- Live demo link
- Demo video under 3 minutes
- Project description and submission materials
- Consistent, visible use of Solana SDKs

## Conventions
- Work in small tasks.
- Update memory after every task.
- Never fabricate prices, metrics, testimonials, explorer links or program IDs.
- Use TODO or "Demo data" for unverified values.
- Primary UI language must be plain and simple.

## Commands
- Install: `npm install`
- Install fallback audited in Phase 0: `npm install --legacy-peer-deps --no-audit --no-fund`
- Dev: `npm run dev`
- Build: `npm run build`
- Lint/typecheck: `npm run lint`
- Program test: `npx tsx --test src/lib/programClient.test.ts`
