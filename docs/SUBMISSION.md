# HarvestRail Submission

## Short description

HarvestRail uses Solana digital passports and escrow to connect cooperatives, approved inspectors and buyers.

## One-paragraph pitch

Each crop batch gets a public Solana passport that approved inspectors can stamp. Buyers lock SOL in a program-owned escrow vault, inspectors confirm physical delivery, and settlement pays the cooperative or refunds the buyer according to the program rules.

## Submission links

- **Live demo:** https://harvest-rail.vercel.app
- **GitHub:** https://github.com/abdul123abc/HarvestRail
- **Demo video:** TODO
- **Program ID:** `9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW`
- **Devnet Explorer:** https://explorer.solana.com/address/9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW?cluster=devnet

## Demo script (under 3 minutes)

1. Open the landing page and explain the passport, inspector and escrow roles.
2. Open `/app` and connect an Admin devnet wallet.
3. Initialize the registry and approve an Inspector wallet.
4. Switch to a Cooperative wallet, optionally demonstrate voice entry, and create a batch.
5. Switch to the approved Inspector and confirm quality.
6. Switch to a Buyer, lock escrow and show the devnet transaction link.
7. Switch back to the Inspector and confirm delivery.
8. Switch to the Buyer and accept delivery or wait for settlement.
9. Show the voice receipt and explain that the platform uses public verification without claiming to prove physical truth.

## Judge Q&A

- **Does the blockchain prove crop quality?** No. It proves signed claims and the escrow state; approved inspectors remain accountable but are not infallible.
- **Why a cooperative wallet?** It reduces wallet-management burden for farmers and keeps the demo flow simple.
- **Is it only a prototype?** The repository includes a deployed devnet program, Anchor client, escrow instructions and an optional local practice mode.
- **What sponsor technologies are used?** ElevenLabs for voice transcription and speech; Firecrawl for public market-price extraction with honest fallback.
- **What is not production-ready?** Mainnet controls, broad dispute operations, verified market sources and production governance remain future work.
