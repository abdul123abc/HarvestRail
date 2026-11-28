# HarvestRail

HarvestRail gives each crop batch a Solana-based digital passport. Approved inspectors stamp quality or delivery attestations, and the buyer's payment stays in a program-owned escrow vault until delivery is confirmed.

![HarvestRail screenshot placeholder](public/og-harvestrail.svg)

## Demo

- **Live demo:** https://harvest-rail.vercel.app
- **Demo video:** TODO - add a public video under 3 minutes
- **Network:** Solana Devnet

## Deployed addresses (Devnet)

- **Program ID:** `9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW`
- **Explorer:** https://explorer.solana.com/address/9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW?cluster=devnet
- **Registry PDA:** TODO - derive and record after registry verification

## How it works

```mermaid
flowchart LR
  C[Cooperative creates batch] --> I1[Approved inspector confirms quality]
  I1 --> B[Buyer locks SOL in escrow]
  B --> I2[Approved inspector confirms delivery]
  I2 --> P[Payment is released]
```

The cooperative holds the wallet. Each role uses a separate wallet for a complete demo.

## Sponsor integrations

### ElevenLabs

ElevenLabs speech-to-text accepts microphone audio through `/api/transcribe`. ElevenLabs text-to-speech serves fixed templates through `/api/speak` for batch review and receipts.

Environment variable names:

- `ELEVENLABS_API_KEY`
- `ELEVENLABS_VOICE_ID`

### Firecrawl

Firecrawl extracts public market-price data through `/api/market-price`. The route caches results for 10 minutes and clearly returns `live`, `cached`, `fixture`, or `insufficient` mode. Fixture data is never presented as live.

Environment variable name:

- `FIRECRAWL_API_KEY`

## Architecture

- `src/` - React 19 application
- `src/components/` - landing, role, voice and fair-price UI
- `src/lib/programClient.ts` - Anchor program calls and PDA derivation
- `src/idl/harvestrail.json` - deployed Anchor IDL
- `programs/harvestrail/src/lib.rs` - Solana Anchor program
- `tests/harvestrail.ts` - Anchor tests
- `api/` - ElevenLabs and Firecrawl serverless routes
- `docs/agent-memory/` - durable agent memory and checkpoint protocol

## Setup

```bash
npm install --legacy-peer-deps
npm run dev
```

Open `http://localhost:3000`.

Copy `.env.example` and set variable names in the appropriate environment. Never commit `.env` files or secrets.

For Vercel:

```bash
vercel dev
```

## Wallet roles

- **Admin:** initializes the registry and approves inspectors
- **Cooperative:** creates batches and receives settlement
- **Inspector:** confirms batch quality and delivery
- **Buyer:** locks escrow and confirms receipt or raises disputes

Use different devnet wallets for each role. Fund devnet wallets at https://faucet.solana.com. Never share a recovery phrase or private key.

## Anchor

Toolchain:

- Anchor 0.30.1
- Solana devnet

When changing and redeploying the program:

```bash
anchor keys sync
anchor build
anchor test
anchor deploy --provider.cluster devnet
```

Copy the new IDL to `src/idl/harvestrail.json`, update `declare_id!`, `Anchor.toml`, `VITE_PROGRAM_ID`, and Vercel configuration only after the real deployment address is known.

## Verification

```bash
npm run lint
npx tsx --test src/lib/programClient.test.ts
npx tsx --test src/lib/parseBatchSpeech.test.ts
npm run build
```

## Known limitations

- On-chain data proves signed claims and escrow state, not physical crop quality.
- The current model uses a single admin for registry control.
- Dispute handling is limited to the implemented on-chain flow.
- The live deployment target is devnet only.
- Scraped prices may be incomplete or stale.
- Voice support depends on ElevenLabs language and account support. English and typing are the first-class experience; local Nigerian language support is not claimed.
- HarvestRail is not production financial software.

## Related work

HarvestRail is not the first project to combine agricultural records and settlement. AgriDigital (Australia) has used digital supply-chain and settlement records, GrainChain has focused on traceability and escrow-style stablecoin settlement, AgriDex is a Solana agricultural marketplace, and AgTrail by Agrolinking has explored Nigerian agricultural traceability and escrow on Stellar.

HarvestRail differs by keeping the demo minimal: an open Solana program, accountable inspector attestations, cooperative-held-wallet usage, voice batch entry, and a labelled market-price reference.

## Roadmap

- Stronger governance and dispute processes
- Broader inspector accountability
- Nigerian local-language voice support
- Wider verified market-price sources
- Mainnet production controls

## License

TODO - add a repository license before production use.
