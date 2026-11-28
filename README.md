# HarvestRail — Provenance & Escrow Rail for Agricultural Supply Chains

**HarvestRail** is an on-chain agricultural batch provenance and SOL escrow application running on **Solana Devnet**.

> **What this records:** who claimed what, when, and that payment is locked until delivery.  
> **What it does not prove:** the physical quality of the crop.

---

## Live Solana Devnet Deployment

- **Program ID:** `9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW`
- **Devnet Explorer:** [Inspect Program on Solana Devnet Explorer](https://explorer.solana.com/address/9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW?cluster=devnet)
- **Registry Admin Wallet:** `5KqCHB6oBEnvjzNmwbjqYELxyKQ69ddFVpNiaHhHYFnv`

---

## How the 5-Step Guided Flow Works

1. **Batch Logged (Cooperative or field agent):** Registers a farmer batch with crop type (`Maize`, `Rice`, `Cassava`, `Tomato`, or `Other`), asking price in SOL, canonical weight (`bag_count × bag_weight_kg = total_weight_kg`), location, grade claim, and a local SHA-256 **file fingerprint** of the crop photo.
2. **Quality Confirmed (Approved Inspector):** An admin-approved inspector checks the batch, records confirmed grade and moisture notes, and attaches a local SHA-256 file fingerprint of the inspection report.
3. **Payment Locked (Buyer):** Locks at least the cooperative's asking price in SOL inside a program-controlled escrow vault account tied permanently to that cooperative's wallet.
4. **Delivery Confirmed (Approved Inspector):** An independent approved inspector (not the cooperative or buyer on the order) confirms physical delivery arrived, starting the buyer's waiting period.
5. **Farmer Paid (Buyer / Permissionless Settlement):** The buyer can release payment immediately, or anyone can settle the payment once the waiting period ends without a dispute. If the delivery deadline passes without delivery confirmation, the buyer can claim a full refund. If the buyer raises a dispute during the waiting period, the Admin resolves it either to the cooperative or back to the buyer.

---

## Devnet Setup & Running Locally

### 1. Environment Configuration

Set `VITE_PROGRAM_ID` in `.env` (or copy `.env.example`):

```bash
VITE_PROGRAM_ID="9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW"
```

### 2. Install & Run

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### 3. Wallet & First-Time Registry Initialization

1. Open Phantom, Solflare, or another Wallet Standard Solana wallet and switch its network to **Solana Devnet**.
2. Fund your Devnet test wallets with Devnet SOL at [faucet.solana.com](https://faucet.solana.com).
3. **One-time setup:** Connect as the designated Admin wallet (`5KqCHB6oBEnvjzNmwbjqYELxyKQ69ddFVpNiaHhHYFnv`), open the **Admin** role screen, and click **Initialize Registry** (if not already initialized on Devnet).
4. From **Admin**, approve one or more Inspector wallet addresses (`approve_verifier`).
5. Use different Devnet wallets for **Cooperative or field agent**, **Inspector**, and **Buyer** to walk through the complete 5-step flow.
   *(An optional **Practice mode** toggle is also available in the top bar—off by default—for rehearsing the UI locally without Devnet SOL.)*

---

## Verification, Tests & Production Build

```bash
npm run lint
npx tsx --test src/lib/programClient.test.ts
npm run build
```

---

## Known Limitations

- **On-chain vs. physical truth:** A blockchain record proves wallet signatures, timestamps, file fingerprints, and locked SOL balances; it cannot physically verify crop moisture or bag contents inside a warehouse.
- **Role separation:** To avoid conflicts of interest, the program prevents the same wallet from acting as both cooperative and buyer on an order, and prevents the order's cooperative or buyer from confirming physical delivery as an inspector.
- **Single-crop-type-per-batch:** Each `CropBatch` logs one crop type string (up to 16 characters) and one cooperative payout address on-chain; local farmer reference labels are stored in browser `localStorage` on the cooperative's device.
- **Devnet only:** This deployment uses Solana Devnet test SOL and demo-friendly waiting-period presets (starting at 30 seconds). Production use should enforce longer acceptance windows and real-world inspection workflows.

---

## Repository Layout

```text
harvestrail/
├── programs/harvestrail/src/lib.rs   # Anchor smart contract (registry, roles, crop batches, escrow vault)
├── Anchor.toml                       # Anchor config targeting 9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW
├── tests/harvestrail.ts              # Anchor test suite
├── src/
│   ├── idl/harvestrail.json          # Deployed Anchor IDL
│   ├── lib/
│   │   ├── programClient.ts          # Anchor Program calls, PDA seeds, account fetchers, error mapping
│   │   ├── programClient.test.ts     # Unit tests for PDAs, all 13 instructions, and error mapping
│   │   ├── walletAdapter.ts          # Phantom, Solflare, and Wallet Standard connector
│   │   ├── practiceMode.ts           # Optional off-by-default local rehearsal state
│   │   ├── localLabels.ts            # Local farmer reference labels
│   │   ├── solanaRpc.ts              # Devnet RPC balance & Explorer URL helpers
│   │   └── crypto.ts                 # Browser WebCrypto SHA-256 file fingerprinting
│   ├── components/
│   │   ├── RoleLanding.tsx           # Guided "I am a:" role picker
│   │   ├── RoleViews.tsx             # Role-specific single-next-action guided screens
│   │   ├── BatchProgressBar.tsx      # 5-step progress indicator
│   │   ├── BatchDetailsDrawer.tsx    # Collapsible Details view
│   │   └── FileFingerprintTool.tsx   # Local SHA-256 file fingerprint creator & verifier
│   └── App.tsx                       # Main HarvestRail application
└── package.json
```
