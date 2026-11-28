# HarvestRail Human TODO

- [ ] Deploy or verify the Anchor program on devnet
  - Why: The app needs a real deployed program ID and source-of-truth on-chain instructions.
  - Steps: Install Anchor CLI. Use the existing Solana keypair, run `anchor keys sync`, `anchor build`, `anchor test`, then `anchor deploy --provider.cluster devnet` if redeployment is needed. The current deployed program ID already exists and matches `Anchor.toml`, `declare_id!`, the frontend IDL and README.
- [ ] Add Vercel environment variables
  - Why: Sponsor APIs and the deployed program ID must be configured for the live app.
  - Steps: Add `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `FIRECRAWL_API_KEY`, and `VITE_PROGRAM_ID` in Vercel.
- [ ] Provide approved market-price scrape URLs
  - Why: Fair price extraction needs public pages that allow scraping.
  - Steps: Choose 3-5 public URLs per crop and confirm they load without login.
- [ ] Claim sponsor credits
  - Why: ElevenLabs and Firecrawl API use requires valid accounts and credits.
  - Steps: Claim available sponsor credits and keep secrets out of the repository.
- [ ] Record and publish a demo video under 3 minutes
  - Why: It is required hackathon submission material.
  - Steps: Use devnet and different named wallets; add the public video URL to README and submission docs.
- [ ] Submit the hackathon entry
  - Why: The repository and live demo alone are not sufficient.
  - Steps: Provide project name, pitch, public repo, deployed address, live demo and demo video.
