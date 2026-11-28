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
  const [
    photo101Hex,
    pdf101Hex,
    photo102Hex,
    photo103Hex,
    pdf103Hex,
    photo104Hex,
    pdf104Hex,
    photo105Hex,
    pdf105Hex,
  ] = await Promise.all([
    sha256Hex(SAMPLE_COOP_PHOTO_TEXT),
    sha256Hex(SAMPLE_INSPECTION_PDF_TEXT),
    sha256Hex('HARVESTRAIL_DEMO_KANO_RICE_60_BAG_PHOTO_V1'),
    sha256Hex('HARVESTRAIL_DEMO_OGUN_CASSAVA_50_BAG_PHOTO_V1'),
    sha256Hex('HARVESTRAIL_DEMO_OGUN_CASSAVA_INSPECTION_V1'),
    sha256Hex('HARVESTRAIL_DEMO_JOS_TOMATO_80_CRATE_PHOTO_V1'),
    sha256Hex('HARVESTRAIL_DEMO_JOS_TOMATO_INSPECTION_V1'),
    sha256Hex('HARVESTRAIL_DEMO_BENUE_SESAME_30_BAG_PHOTO_V1'),
    sha256Hex('HARVESTRAIL_DEMO_BENUE_SESAME_INSPECTION_V1'),
  ]);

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
  const batch102Pda = deriveBatchPda(PRACTICE_WALLETS.COOP, 102).toBase58();
  const batch103Pda = deriveBatchPda(PRACTICE_WALLETS.COOP, 103).toBase58();
  const batch104Pda = deriveBatchPda(PRACTICE_WALLETS.COOP, 104).toBase58();
  const batch105Pda = deriveBatchPda(PRACTICE_WALLETS.COOP, 105).toBase58();

  const order103Pda = deriveOrderPda(batch103Pda).toBase58();
  const vault103Pda = deriveVaultPda(order103Pda).toBase58();
  const order104Pda = deriveOrderPda(batch104Pda).toBase58();
  const vault104Pda = deriveVaultPda(order104Pda).toBase58();
  const order105Pda = deriveOrderPda(batch105Pda).toBase58();
  const vault105Pda = deriveVaultPda(order105Pda).toBase58();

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
      farmerEvidenceHash: photo101Hex,
      farmerEvidenceType: 'Photo',
      farmerEvidenceAt: nowSec - 86400,
      verifier: PRACTICE_WALLETS.INSPECTOR,
      attestedGrade: 'Grade A Confirmed',
      attestedMoistureNote: '12.2% digital meter',
      verifierEvidenceHash: pdf101Hex,
      verifierEvidenceType: 'Pdf',
      verifierAttestedAt: nowSec - 43200,
      stage: 'Verified',
      createdAt: nowSec - 86400,
    },
    {
      pda: batch102Pda,
      batchId: 102,
      farmer: PRACTICE_WALLETS.COOP,
      cropType: 'Rice',
      priceLamports: solToLamports(0.12),
      priceSol: 0.12,
      bagCount: 60,
      bagWeightKg: 50,
      totalWeightKg: 3000,
      harvestDate: nowSec - 3600 * 14,
      location: 'Kura Basin Plot 12 (Demo)',
      grade: 'Parboiled Long Grain',
      moistureNote: '11.8% moisture',
      farmerEvidenceHash: photo102Hex,
      farmerEvidenceType: 'Photo',
      farmerEvidenceAt: nowSec - 3600 * 14,
      verifier: null,
      attestedGrade: '',
      attestedMoistureNote: '',
      verifierEvidenceHash: '0'.repeat(64),
      verifierEvidenceType: 'Pdf',
      verifierAttestedAt: null,
      stage: 'Created',
      createdAt: nowSec - 3600 * 14,
    },
    {
      pda: batch103Pda,
      batchId: 103,
      farmer: PRACTICE_WALLETS.COOP,
      cropType: 'Cassava',
      priceLamports: solToLamports(0.08),
      priceSol: 0.08,
      bagCount: 50,
      bagWeightKg: 40,
      totalWeightKg: 2000,
      harvestDate: nowSec - 86400 * 2,
      location: 'Abeokuta South Lot 7 (Demo)',
      grade: 'High-Starch Grade A',
      moistureNote: 'Fresh harvested',
      farmerEvidenceHash: photo103Hex,
      farmerEvidenceType: 'Photo',
      farmerEvidenceAt: nowSec - 86400 * 2,
      verifier: PRACTICE_WALLETS.INSPECTOR,
      attestedGrade: 'High-Starch Confirmed',
      attestedMoistureNote: 'Clean tubers verified',
      verifierEvidenceHash: pdf103Hex,
      verifierEvidenceType: 'Pdf',
      verifierAttestedAt: nowSec - 86400 * 1.5,
      stage: 'EscrowFunded',
      createdAt: nowSec - 86400 * 2,
    },
    {
      pda: batch104Pda,
      batchId: 104,
      farmer: PRACTICE_WALLETS.COOP,
      cropType: 'Tomato',
      priceLamports: solToLamports(0.15),
      priceSol: 0.15,
      bagCount: 80,
      bagWeightKg: 25,
      totalWeightKg: 2000,
      harvestDate: nowSec - 86400 * 3,
      location: 'Bukuru Cold-Chain Hub (Demo)',
      grade: 'Grade A Roma',
      moistureNote: 'Cool-room 8C',
      farmerEvidenceHash: photo104Hex,
      farmerEvidenceType: 'Photo',
      farmerEvidenceAt: nowSec - 86400 * 3,
      verifier: PRACTICE_WALLETS.INSPECTOR,
      attestedGrade: 'Grade A Roma Confirmed',
      attestedMoistureNote: 'Intact crates · 8C',
      verifierEvidenceHash: pdf104Hex,
      verifierEvidenceType: 'Pdf',
      verifierAttestedAt: nowSec - 86400 * 2,
      stage: 'DeliveryAttested',
      createdAt: nowSec - 86400 * 3,
    },
    {
      pda: batch105Pda,
      batchId: 105,
      farmer: PRACTICE_WALLETS.COOP,
      cropType: 'Other',
      priceLamports: solToLamports(0.2),
      priceSol: 0.2,
      bagCount: 30,
      bagWeightKg: 50,
      totalWeightKg: 1500,
      harvestDate: nowSec - 86400 * 5,
      location: 'Makurdi Store 3 (Demo)',
      grade: 'Grade A Sesame Seed',
      moistureNote: '9.5% cleaned',
      farmerEvidenceHash: photo105Hex,
      farmerEvidenceType: 'Photo',
      farmerEvidenceAt: nowSec - 86400 * 5,
      verifier: PRACTICE_WALLETS.INSPECTOR,
      attestedGrade: 'Export Grade Sesame',
      attestedMoistureNote: '9.4% digital meter',
      verifierEvidenceHash: pdf105Hex,
      verifierEvidenceType: 'Pdf',
      verifierAttestedAt: nowSec - 86400 * 4,
      stage: 'Paid',
      createdAt: nowSec - 86400 * 5,
    },
  ];

  const orders: Record<string, ChainEscrowOrder> = {
    [batch103Pda]: {
      pda: order103Pda,
      vaultPda: vault103Pda,
      batchPda: batch103Pda,
      farmer: PRACTICE_WALLETS.COOP,
      buyer: PRACTICE_WALLETS.BUYER,
      amountLamports: solToLamports(0.08),
      amountSol: 0.08,
      vaultLamports: solToLamports(0.08),
      vaultSol: 0.08,
      deliveryDeadline: nowSec + 86400 * 2,
      acceptanceWindowSecs: 3600,
      deliveryAttested: false,
      deliveryAttestedAt: null,
      deliveryVerifier: null,
      disputed: false,
      settled: false,
      settledAt: null,
    },
    [batch104Pda]: {
      pda: order104Pda,
      vaultPda: vault104Pda,
      batchPda: batch104Pda,
      farmer: PRACTICE_WALLETS.COOP,
      buyer: PRACTICE_WALLETS.BUYER,
      amountLamports: solToLamports(0.15),
      amountSol: 0.15,
      vaultLamports: solToLamports(0.15),
      vaultSol: 0.15,
      deliveryDeadline: nowSec + 86400,
      acceptanceWindowSecs: 300,
      deliveryAttested: true,
      deliveryAttestedAt: nowSec - 10,
      deliveryVerifier: PRACTICE_WALLETS.INSPECTOR,
      disputed: false,
      settled: false,
      settledAt: null,
    },
    [batch105Pda]: {
      pda: order105Pda,
      vaultPda: vault105Pda,
      batchPda: batch105Pda,
      farmer: PRACTICE_WALLETS.COOP,
      buyer: PRACTICE_WALLETS.BUYER,
      amountLamports: solToLamports(0.2),
      amountSol: 0.2,
      vaultLamports: 0,
      vaultSol: 0,
      deliveryDeadline: nowSec - 86400 * 2,
      acceptanceWindowSecs: 3600,
      deliveryAttested: true,
      deliveryAttestedAt: nowSec - 86400 * 3,
      deliveryVerifier: PRACTICE_WALLETS.INSPECTOR,
      disputed: false,
      settled: true,
      settledAt: nowSec - 86400 * 3 + 1200,
    },
  };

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
      [batch102Pda]: { farmerLabel: 'Kano River Growers (Demo)' },
      [batch103Pda]: { farmerLabel: 'Ogun Root Co-op (Demo)' },
      [batch104Pda]: { farmerLabel: 'Jos Plateau Fresh (Demo)' },
      [batch105Pda]: { farmerLabel: 'Benue Valley Co-op (Demo)' },
      [PRACTICE_WALLETS.COOP]: { farmerLabel: 'Greenfield Grain Co-op (Demo)', actorName: 'Greenfield Grain Co-op (Demo)' },
      [PRACTICE_WALLETS.INSPECTOR]: { farmerLabel: 'Inspector Zara (Demo)', actorName: 'Inspector Zara (Demo)' },
      [PRACTICE_WALLETS.BUYER]: { farmerLabel: 'Northern Harvest Buyers (Fictional)', actorName: 'Northern Harvest Buyers (Fictional)' },
    },
    nextBatchId: 106,
  };
}
