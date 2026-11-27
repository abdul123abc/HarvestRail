# HarvestRail — Maize Provenance & SOL Escrow Rail on Solana

> **Why should a farmer who grew 2,000 kg of clean, sun-dried maize have to wait weeks to get paid—or sell below value to a middleman just to get cash today?**

---

## The Story: A Harvest Worth Two Million Naira, Stuck in a Trust Gap

Every November across northern Nigeria, harvest season brings the same quiet standoff.

**Musa Ibrahim** has just bagged **40 sacks (2,000 kg)** of Grade A yellow maize at **12.4% moisture** in Kaduna. Two hundred kilometers away in Kano, **Kano Grain Mills** urgently needs dry, verified yellow maize for its milling line.

On paper, they are a perfect match. In reality, trade stalls over two simple questions:

1. **The Buyer's Fear:** *"How do I know those 40 bags aren't 35 bags of damp, mold-prone maize once the truck arrives?"*
2. **The Farmer's Fear:** *"If I load my harvest onto a truck and send it to Kano, what stops the buyer from stalling payment, disputing the weight, or paying me half what we agreed?"*

Without a neutral, verifiable record between them:
- Smallholder farmers sell early at steep discounts to local aggregators for instant cash.
- Buyers absorb hidden spoilage risk or pay extra brokerage fees.
- Paper receipts and WhatsApp photos are easy to edit, easy to lose, and impossible to audit.

**HarvestRail** exists to replace that fragile paper trail with a **tamper-proof digital crop passport and automated escrow rail on Solana**.

---

## The Solution, Simply Explained

HarvestRail separates **what happened in the field** from **who gets paid**, and locks both rules into a deterministic state machine:

### 1. Canonical Crop Passports (No Weight Confusion)
Instead of vague descriptions like *"40 big bags"*, every batch records canonical integer math on-chain:
`bag_count × bag_weight_kg = total_weight_kg` (for example, `40 × 50 kg = 2,000 kg Yellow Maize`).

### 2. Local SHA-256 Fingerprinting (Zero Cloud Uploads Required)
Farmers in rural areas shouldn't have to upload heavy photos or private PDFs to expensive storage just to prove authenticity.
- HarvestRail hashes the crop photo or inspection PDF **locally in the browser** using WebCrypto (`SHA-256`).
- Only the **32-byte SHA-256 fingerprint** goes onto the ledger—meaning any buyer or auditor holding the original photo later can drop it into the **Verify Original Crop Photo** tool and confirm in milliseconds whether it matches the exact file hashed at harvest.

### 3. Admin-Gated Quality & Delivery Verifiers
Anyone can register as a **Farmer** or **Buyer**, but **Verifiers cannot self-register**. Only the **Registry Authority** can approve or revoke accredited inspectors (such as **Dr. Amina Bello at NAERLS**).
- If a verifier is revoked later, their historical attestations stay intact for auditability, while new attestations are blocked on-chain.

### 4. Locked-Payout SOL Escrow & Permissionless Settlement
When a buyer funds an escrow order for a verified batch:
- SOL is moved into a program-controlled **Vault PDA** (`["vault", order.pubkey]`).
- The payout destination is **permanently locked** to the `farmer` wallet recorded on that `CropBatch`—it cannot be redirected to a third party.
- Once the verifier attests that physical delivery occurred, a **Buyer Acceptance Window** begins:
  - The buyer can accept immediately (`accept_delivery`) to release funds to the farmer right away.
  - If the buyer stays silent after the acceptance window expires, **anyone** (including the farmer) can call `settle_order` to release the locked SOL to the farmer automatically—preventing stalled payouts.

---

## The 5-Stage Batch Lifecycle

```text
  [1. Created] ──(Verifier attests grade + PDF hash)──▶ [2. Verified]
                                                              │
                                            (Buyer locks SOL in Vault PDA)
                                                              ▼
  [5. Paid] ◀──(Buyer accepts OR window expires)── [4. DeliveryAttested] ◀──(Verifier confirms delivery)── [3. EscrowFunded]
```

| Stage | Who Acts | What Happens |
| :--- | :--- | :--- |
| **1. Created** | Farmer | Creates a maize passport with bag count, weight per bag (kg), harvest date, broad location, grade claim, and local photo SHA-256 hash. |
| **2. Verified** | Approved Verifier | Independently inspects the batch, records verified grade & moisture measurement, and attaches the inspection report PDF SHA-256 hash. |
| **3. EscrowFunded** | Buyer | Locks SOL into a deterministic Vault PDA tied to the batch's farmer wallet and defines the delivery deadline + acceptance window. |
| **4. DeliveryAttested** | Approved Verifier | Confirms physical delivery occurred and starts the countdown timer for the buyer acceptance window. |
| **5. Paid** | Buyer / Anyone | Buyer triggers immediate payout via `accept_delivery`, or anyone calls `settle_order` once the acceptance window elapses. |

---

## Real Cryptography & Live Solana Devnet Support

- **Real Ed25519 Keys & Curve-Checked PDAs:** Every actor wallet, `Keypair`, and Program Derived Address (`PublicKey.findProgramAddressSync`) is generated using `@solana/web3.js`.
- **Two Execution Modes (Selectable in the App):**
  1. **Real Ed25519 (Local Ledger)** *(Default)* — Every instruction builds a real Solana `Transaction` with an SPL Memo payload, signs it with the actor's Ed25519 `Keypair`, verifies `tx.verifySignatures() === true`, and clearly marks local-only rows as `Local Only (Not on Explorer)`.
  2. **Live Solana Devnet Broadcast** — Fund any actor public key (or connect Phantom/Solflare via **Register / Connect Wallet**) with free test SOL from [`faucet.solana.com`](https://faucet.solana.com), toggle **Live Solana Devnet Broadcast** in **Anchor Program**, and submit instructions directly to Solana Devnet (`https://api.devnet.solana.com`) with clickable **Devnet Explorer** links.

---

## Architecture & Repository Layout

```text
harvestrail/
├── programs/harvestrail/src/lib.rs   # Anchor 0.30.1 Rust program (accounts, PDA seeds, escrow CPI, events)
├── Anchor.toml                       # Anchor workspace & Devnet cluster config
├── tests/harvestrail.ts              # Anchor Mocha/Chai test suite (positive + adversarial tests)
├── src/
│   ├── lib/
│   │   ├── protocol.ts               # Deterministic state machine mirroring Anchor instruction rules
│   │   ├── protocol.test.ts          # Node unit tests verifying Ed25519 signatures, PDAs & escrow rules
│   │   ├── solanaKeys.ts             # Ed25519 Keypair, curve-checked PDA & Devnet broadcast helpers
│   │   ├── solanaRpc.ts              # Solana Devnet RPC balance lookup, Explorer URLs & wallet detection
│   │   └── crypto.ts                 # Browser WebCrypto SHA-256 hashing & Base58 utilities
│   ├── components/
│   │   ├── Sidebar.tsx               # Role switcher & workspace navigation
│   │   ├── TopBar.tsx                # Active wallet status & Local/Devnet broadcast toggle shortcut
│   │   ├── PassportDetail.tsx        # 5-stage stepper, evidence comparison, vault status & hash verifier
│   │   ├── EvidenceHasher.tsx        # Local file SHA-256 producer & verifier (no file upload)
│   │   ├── RoleDesks.tsx             # Farmer, Verifier, Buyer, Admin & Anchor Program desks
│   │   └── WalletModal.tsx           # Real Ed25519 Keypair generator + Phantom/Solflare connector
│   └── App.tsx                       # Main HarvestRail dashboard & ledger
└── package.json                      # React 19, Vite, Tailwind CSS v4, @solana/web3.js
```

### On-Chain PDA Seed Derivation (`programs/harvestrail/src/lib.rs`)

| Account | PDA Seeds | Purpose |
| :--- | :--- | :--- |
| `RegistryConfig` | `["registry"]` | Stores the registry admin authority allowed to approve/revoke verifiers |
| `ActorProfile` | `["actor", wallet.pubkey]` | Stores role (`Farmer`, `Buyer`, `Verifier`), active status, and approver |
| `CropBatch` | `["batch", farmer.pubkey, batch_id.to_le_bytes()]` | Maize passport: canonical kg math, SHA-256 hashes, stage, and verifier record |
| `EscrowOrder` | `["order", batch.pubkey]` | Locks buyer, farmer payout target, SOL amount, deadline, and acceptance window |
| `Vault` (`SystemAccount`) | `["vault", order.pubkey]` | 0-byte system PDA holding escrowed lamports until `accept_delivery` or `settle_order` |

---

## Getting Started

### 1. Run the Web Application Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### 2. Run Type Checks & Unit Tests

```bash
npm run lint
npx tsx --test src/lib/protocol.test.ts
```

### 3. Build for Production / Deploy to Vercel

```bash
npm run build
```

HarvestRail builds to a pure static bundle in `dist/` with no server secrets required:
- Push this repository to GitHub and import it in **Vercel** (`Framework Preset: Vite`, `Build Command: npm run build`, `Output Directory: dist`).

### 4. Build & Deploy the Anchor Program to Solana Devnet (Optional CLI)

```bash
anchor keys sync
anchor build
anchor test
solana config set --url devnet
anchor deploy --provider.cluster devnet
```
