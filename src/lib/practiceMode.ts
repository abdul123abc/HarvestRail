import { sha256Hex } from './crypto';
import {
  ChainActorProfile,
  ChainCropBatch,
  ChainEscrowOrder,
  ChainSnapshot,
  CropTypeOption,
  deriveActorPda,
  deriveBatchPda,
  deriveOrderPda,
  deriveRegistryPda,
  deriveVaultPda,
  solToLamports,
} from './programClient';
import { ADMIN_PUBKEY } from './solanaRpc';
import { Keypair } from '@solana/web3.js';

export const SAMPLE_COOP_PHOTO_TEXT = 'HARVESTRAIL_DEMO_GREENFIELD_40_BAG_PHOTO_V1';
export const SAMPLE_INSPECTION_PDF_TEXT = 'HARVESTRAIL_DEMO_INSPECTION_REPORT_V1';

// Deterministic public-only practice addresses (no SPL Memo transactions or fake signatures)
function demoAddress(tag: string): string {
  const seed = new Uint8Array(32);
  let h = 0x811c9dc5;
  for (let i = 0; i < 32; i++) {
    h ^= tag.charCodeAt(i % tag.length) + i * 17;
    h = Math.imul(h, 0x01000193);
    seed[i] = (h >>> ((i % 4) * 8)) & 0xff;
  }
  return Keypair.fromSeed(seed).publicKey.toBase58();
}

export const PRACTICE_WALLETS = {
  ADMIN: ADMIN_PUBKEY,
  COOP: demoAddress('greenfield-grain-coop-demo'),
  INSPECTOR: demoAddress('inspector-zara-demo'),
  BUYER: demoAddress('northern-harvest-buyers-demo'),
};

export const DEMO_PREFILL = {
  farmerLabel: 'Danjuma Farms (Demo)',
  coopLabel: 'Greenfield Grain Co-op (Demo)',
  cropType: 'Maize' as CropTypeOption,
  priceSol: '0.05',
  bagCount: '40',
  bagWeightKg: '50',
  location: 'Greenfield Valley Sector 4 (Demo)',
  gradeClaim: 'Grade A Yellow Maize',
  moistureNote: '12.4% sun-dried',
  attestedGrade: 'Grade A Confirmed',
  attestedMoistureNote: '12.2% digital meter',
};

export interface PracticeState {
  snapshot: ChainSnapshot;
  labels: Record<string, { farmerLabel: string; actorName?: string }>;
  nextBatchId: number;
}

export async function createPracticeState(nowSec = Math.floor(Date.now() / 1000)): Promise<PracticeState> {
  const photoHex = await sha256Hex(SAMPLE_COOP_PHOTO_TEXT);
  const pdfHex = await sha256Hex(SAMPLE_INSPECTION_PDF_TEXT);

  const registryPda = deriveRegistryPda().toBase58();
  const coopPda = deriveActorPda(PRACTICE_WALLETS.COOP).toBase58();
  const inspectorPda = deriveActorPda(PRACTICE_WALLETS.INSPECTOR).toBase58();
  const buyerPda = deriveActorPda(PRACTICE_WALLETS.BUYER).toBase58();

  const actors: Record<string, ChainActorProfile> = {
    [PRACTICE_WALLETS.COOP]: {
      pda: coopPda,
      wallet: PRACTICE_WALLETS.COOP,
      role: 'Farmer',
      active: true,
      approver: PRACTICE_WALLETS.COOP,
      registeredAt: nowSec - 86400 * 5,
    },
    [PRACTICE_WALLETS.INSPECTOR]: {
      pda: inspectorPda,
      wallet: PRACTICE_WALLETS.INSPECTOR,
      role: 'Verifier',
      active: true,
      approver: PRACTICE_WALLETS.ADMIN,
      registeredAt: nowSec - 86400 * 4,
    },
    [PRACTICE_WALLETS.BUYER]: {
      pda: buyerPda,
      wallet: PRACTICE_WALLETS.BUYER,
      role: 'Buyer',
      active: true,
      approver: PRACTICE_WALLETS.BUYER,
      registeredAt: nowSec - 86400 * 3,
    },
  };

  const batch101Pda = deriveBatchPda(PRACTICE_WALLETS.COOP, 101).toBase58();
  const order101Pda = deriveOrderPda(batch101Pda).toBase58();
  const vault101Pda = deriveVaultPda(order101Pda).toBase58();

  const batches: ChainCropBatch[] = [
    {
      pda: batch101Pda,
      batchId: 101,
      farmer: PRACTICE_WALLETS.COOP,
      cropType: 'Maize',
      priceLamports: solToLamports(0.05),
      priceSol: 0.05,
      bagCount: 40,
      bagWeightKg: 50,
      totalWeightKg: 2000,
      harvestDate: nowSec - 86400,
      location: 'Greenfield Valley Sector 4 (Demo)',
      grade: 'Grade A Yellow Maize',
      moistureNote: '12.4% sun-dried',
      farmerEvidenceHash: photoHex,
      farmerEvidenceType: 'Photo',
      farmerEvidenceAt: nowSec - 86400,
      verifier: PRACTICE_WALLETS.INSPECTOR,
      attestedGrade: 'Grade A Confirmed',
      attestedMoistureNote: '12.2% digital meter',
      verifierEvidenceHash: pdfHex,
      verifierEvidenceType: 'Pdf',
      verifierAttestedAt: nowSec - 43200,
      stage: 'Verified',
      createdAt: nowSec - 86400,
    },
  ];

  const orders: Record<string, ChainEscrowOrder> = {};
  void order101Pda;
  void vault101Pda;

  return {
    snapshot: {
      registry: {
        pda: registryPda,
        initialized: true,
        authority: PRACTICE_WALLETS.ADMIN,
      },
      actors,
      batches,
      orders,
    },
    labels: {
      [batch101Pda]: { farmerLabel: 'Danjuma Farms (Demo)' },
      [PRACTICE_WALLETS.COOP]: { farmerLabel: 'Greenfield Grain Co-op (Demo)', actorName: 'Greenfield Grain Co-op (Demo)' },
      [PRACTICE_WALLETS.INSPECTOR]: { farmerLabel: 'Inspector Zara (Demo)', actorName: 'Inspector Zara (Demo)' },
      [PRACTICE_WALLETS.BUYER]: { farmerLabel: 'Northern Harvest Buyers (Fictional)', actorName: 'Northern Harvest Buyers (Fictional)' },
    },
    nextBatchId: 102,
  };
}
