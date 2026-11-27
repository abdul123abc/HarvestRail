import { Keypair, PublicKey } from '@solana/web3.js';
import { sha256Hex } from './crypto';
import {
  deserializeKeypair,
  findRealPda,
  keypairFromLabelSeed,
  RealSignedTxResult,
  serializeKeypair,
  signAndOptionallyBroadcastTx,
  u64ToLeBytes,
} from './solanaKeys';
import { DEFAULT_DEVNET_RPC, DEFAULT_PROGRAM_ID, LAMPORTS_PER_SOL } from './solanaRpc';

export type ActorRole = 'Farmer' | 'Buyer' | 'Verifier';
export type EvidenceType = 'Photo' | 'Pdf';
export type BatchStage =
  | 'Created'
  | 'Verified'
  | 'EscrowFunded'
  | 'DeliveryAttested'
  | 'Paid';

export interface RegistryConfig {
  pda: string;
  authority: string;
}

export interface ActorProfile {
  pda: string;
  wallet: string;
  displayName: string;
  role: ActorRole;
  active: boolean;
  approver: string;
  registeredAt: number;
  balanceLamports: number;
  secretKeyJson?: string;
  avatarUrl?: string;
}

export interface EscrowOrder {
  pda: string;
  vaultPda: string;
  vaultWallet: string;
  vaultSecretKeyJson?: string;
  batchPda: string;
  farmer: string;
  buyer: string;
  amountLamports: number;
  vaultLamports: number;
  deliveryDeadline: number;
  acceptanceWindowSecs: number;
  deliveryAttested: boolean;
  deliveryAttestedAt: number | null;
  deliveryVerifier: string | null;
  disputed: boolean;
  settled: boolean;
  settledAt: number | null;
  settledBy: string | null;
}

export interface CropBatch {
  pda: string;
  batchId: number;
  farmer: string;
  farmerName: string;
  cropType: 'Maize';
  bagCount: number;
  bagWeightKg: number;
  totalWeightKg: number;
  harvestDate: number;
  location: string;
  grade: string;
  moistureNote: string;
  farmerEvidenceHash: string;
  farmerEvidenceType: EvidenceType;
  farmerEvidenceLabel: string;
  farmerEvidenceAt: number;
  sampleImageUrl?: string;
  verifier: string | null;
  verifierName: string | null;
  attestedGrade: string;
  attestedMoistureNote: string;
  verifierEvidenceHash: string;
  verifierEvidenceType: EvidenceType;
  verifierEvidenceLabel: string;
  verifierAttestedAt: number | null;
  stage: BatchStage;
  createdAt: number;
}

export interface TxRecord {
  id: string;
  instruction: string;
  summary: string;
  signer: string;
  signature: string;
  verifiedEd25519: boolean;
  onChainDevnet: boolean;
  timestamp: number;
  batchPda?: string;
}

export interface ExecutionOptions {
  broadcastToDevnet?: boolean;
  rpcUrl?: string;
  skipNetworkFetch?: boolean;
}

export interface ProtocolState {
  programId: string;
  registry: RegistryConfig;
  adminSecretKeyJson?: string;
  adminBalanceLamports: number;
  actors: Record<string, ActorProfile>;
  batches: CropBatch[];
  orders: Record<string, EscrowOrder>; // keyed by batchPda
  transactions: TxRecord[];
  nextBatchId: number;
}

export const MIN_ESCROW_LAMPORTS = 1_000_000; // 0.001 SOL

export class HarvestError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = 'HarvestError';
  }
}

export const SAMPLE_KADUNA_PHOTO_BYTES = 'HARVESTRAIL_SAMPLE_KADUNA_BATCH_1041_V1';
export const SAMPLE_ZARIA_PHOTO_BYTES = 'HARVESTRAIL_SAMPLE_ZARIA_BATCH_1040_V1';
export const SAMPLE_INSPECTION_PDF_BYTES = 'HARVESTRAIL_NAERLS_INSPECTION_PDF_V1';

const KP_ADMIN = keypairFromLabelSeed('harvestrail-admin-authority-v1');
const KP_FARMER_MUSA = keypairFromLabelSeed('harvestrail-farmer-musa-v1');
const KP_VERIFIER_AMINA = keypairFromLabelSeed('harvestrail-verifier-amina-v1');
const KP_BUYER_KANO = keypairFromLabelSeed('harvestrail-buyer-kano-v1');
const KP_BUYER_LAGOS = keypairFromLabelSeed('harvestrail-buyer-lagos-v1');

export const SEEDED_WALLETS = {
  ADMIN: KP_ADMIN.publicKey.toBase58(),
  FARMER_MUSA: KP_FARMER_MUSA.publicKey.toBase58(),
  VERIFIER_AMINA: KP_VERIFIER_AMINA.publicKey.toBase58(),
  BUYER_KANO: KP_BUYER_KANO.publicKey.toBase58(),
  BUYER_LAGOS: KP_BUYER_LAGOS.publicKey.toBase58(),
};

function resolveActorKeypair(state: ProtocolState, wallet: string): Keypair | undefined {
  if (wallet === state.registry.authority && state.adminSecretKeyJson) {
    return deserializeKeypair(state.adminSecretKeyJson);
  }
  const actor = state.actors[wallet];
  if (actor?.secretKeyJson) {
    return deserializeKeypair(actor.secretKeyJson);
  }
  return undefined;
}

async function signInstruction(
  state: ProtocolState,
  wallet: string,
  instructionName: string,
  memoPayload: Record<string, unknown>,
  options?: ExecutionOptions,
  transfer?: {
    fromPubkey: string;
    toPubkey: string;
    lamports: number;
    fromKeypair?: Keypair;
  }
): Promise<RealSignedTxResult> {
  const signerKeypair = resolveActorKeypair(state, wallet);

  if (options?.skipNetworkFetch) {
    // Fast offline Ed25519 signature path for unit tests
    return signAndOptionallyBroadcastTx({
      signerKeypair,
      signerPubkeyStr: wallet,
      instructionName,
      memoPayload,
      transfer,
      broadcastToDevnet: false,
      rpcUrl: 'http://127.0.0.1:0',
    });
  }

  return signAndOptionallyBroadcastTx({
    signerKeypair,
    signerPubkeyStr: wallet,
    instructionName,
    memoPayload,
    transfer,
    broadcastToDevnet: Boolean(options?.broadcastToDevnet),
    rpcUrl: options?.rpcUrl || DEFAULT_DEVNET_RPC,
  });
}

export async function createInitialState(
  nowSec = Math.floor(Date.now() / 1000)
): Promise<ProtocolState> {
  const programId = DEFAULT_PROGRAM_ID;
  const registryPda = findRealPda(programId, ['registry']);

  const musaPda = findRealPda(programId, ['actor', KP_FARMER_MUSA.publicKey]);
  const aminaPda = findRealPda(programId, ['actor', KP_VERIFIER_AMINA.publicKey]);
  const kanoPda = findRealPda(programId, ['actor', KP_BUYER_KANO.publicKey]);
  const lagosPda = findRealPda(programId, ['actor', KP_BUYER_LAGOS.publicKey]);

  const kadunaHash = await sha256Hex(SAMPLE_KADUNA_PHOTO_BYTES);
  const zariaHash = await sha256Hex(SAMPLE_ZARIA_PHOTO_BYTES);
  const gusauHash = await sha256Hex('HARVESTRAIL_SAMPLE_GUSAU_BATCH_1039_V1');
  const pdfHash = await sha256Hex(SAMPLE_INSPECTION_PDF_BYTES);

  const batch1041Pda = findRealPda(programId, [
    'batch',
    KP_FARMER_MUSA.publicKey,
    u64ToLeBytes(1041),
  ]);
  const batch1040Pda = findRealPda(programId, [
    'batch',
    KP_FARMER_MUSA.publicKey,
    u64ToLeBytes(1040),
  ]);
  const batch1039Pda = findRealPda(programId, [
    'batch',
    KP_FARMER_MUSA.publicKey,
    u64ToLeBytes(1039),
  ]);

  const order1040Pda = findRealPda(programId, ['order', new PublicKey(batch1040Pda)]);
  const vault1040Pda = findRealPda(programId, ['vault', new PublicKey(order1040Pda)]);
  const vault1040Kp = keypairFromLabelSeed('harvestrail-vault-1040');

  const order1039Pda = findRealPda(programId, ['order', new PublicKey(batch1039Pda)]);
  const vault1039Pda = findRealPda(programId, ['vault', new PublicKey(order1039Pda)]);
  const vault1039Kp = keypairFromLabelSeed('harvestrail-vault-1039');

  const actors: Record<string, ActorProfile> = {
    [SEEDED_WALLETS.FARMER_MUSA]: {
      pda: musaPda,
      wallet: SEEDED_WALLETS.FARMER_MUSA,
      displayName: 'Musa Ibrahim (Kaduna Coop)',
      role: 'Farmer',
      active: true,
      approver: SEEDED_WALLETS.FARMER_MUSA,
      registeredAt: nowSec - 86400 * 14,
      balanceLamports: 4.25 * LAMPORTS_PER_SOL,
      secretKeyJson: serializeKeypair(KP_FARMER_MUSA),
      avatarUrl: '/src/assets/images/avatar_farmer_musa_1795811533004.jpg',
    },
    [SEEDED_WALLETS.VERIFIER_AMINA]: {
      pda: aminaPda,
      wallet: SEEDED_WALLETS.VERIFIER_AMINA,
      displayName: 'Dr. Amina Bello (NAERLS)',
      role: 'Verifier',
      active: true,
      approver: SEEDED_WALLETS.ADMIN,
      registeredAt: nowSec - 86400 * 12,
      balanceLamports: 2.1 * LAMPORTS_PER_SOL,
      secretKeyJson: serializeKeypair(KP_VERIFIER_AMINA),
      avatarUrl: '/src/assets/images/avatar_verifier_amina_1795811532823.jpg',
    },
    [SEEDED_WALLETS.BUYER_KANO]: {
      pda: kanoPda,
      wallet: SEEDED_WALLETS.BUYER_KANO,
      displayName: 'Kano Grain Mills Ltd',
      role: 'Buyer',
      active: true,
      approver: SEEDED_WALLETS.BUYER_KANO,
      registeredAt: nowSec - 86400 * 10,
      balanceLamports: 11.65 * LAMPORTS_PER_SOL,
      secretKeyJson: serializeKeypair(KP_BUYER_KANO),
    },
    [SEEDED_WALLETS.BUYER_LAGOS]: {
      pda: lagosPda,
      wallet: SEEDED_WALLETS.BUYER_LAGOS,
      displayName: 'Lagos Agro Processors',
      role: 'Buyer',
      active: true,
      approver: SEEDED_WALLETS.BUYER_LAGOS,
      registeredAt: nowSec - 86400 * 9,
      balanceLamports: 8.4 * LAMPORTS_PER_SOL,
      secretKeyJson: serializeKeypair(KP_BUYER_LAGOS),
    },
  };

  const batches: CropBatch[] = [
    {
      pda: batch1041Pda,
      batchId: 1041,
      farmer: SEEDED_WALLETS.FARMER_MUSA,
      farmerName: 'Musa Ibrahim (Kaduna Coop)',
      cropType: 'Maize',
      bagCount: 40,
      bagWeightKg: 50,
      totalWeightKg: 2000,
      harvestDate: nowSec - 86400 * 2,
      location: 'Kaduna, Nigeria',
      grade: 'Grade A Yellow Maize',
      moistureNote: '12.4% sun-dried',
      farmerEvidenceHash: kadunaHash,
      farmerEvidenceType: 'Photo',
      farmerEvidenceLabel: 'kaduna_harvest_lot_1041.jpg',
      farmerEvidenceAt: nowSec - 86400 * 2,
      sampleImageUrl: '/src/assets/images/maize_batch_kaduna_1795811531891.jpg',
      verifier: SEEDED_WALLETS.VERIFIER_AMINA,
      verifierName: 'Dr. Amina Bello (NAERLS)',
      attestedGrade: 'Grade A Verified',
      attestedMoistureNote: '12.2% digital moisture meter',
      verifierEvidenceHash: pdfHash,
      verifierEvidenceType: 'Pdf',
      verifierEvidenceLabel: 'naerls_inspection_1041.pdf',
      verifierAttestedAt: nowSec - 86400,
      stage: 'Verified',
      createdAt: nowSec - 86400 * 2,
    },
    {
      pda: batch1040Pda,
      batchId: 1040,
      farmer: SEEDED_WALLETS.FARMER_MUSA,
      farmerName: 'Musa Ibrahim (Kaduna Coop)',
      cropType: 'Maize',
      bagCount: 25,
      bagWeightKg: 50,
      totalWeightKg: 1250,
      harvestDate: nowSec - 86400 * 4,
      location: 'Zaria, Nigeria',
      grade: 'Grade A Yellow Maize',
      moistureNote: '12.1% crib-cured',
      farmerEvidenceHash: zariaHash,
      farmerEvidenceType: 'Photo',
      farmerEvidenceLabel: 'zaria_grading_lot_1040.jpg',
      farmerEvidenceAt: nowSec - 86400 * 4,
      sampleImageUrl: '/src/assets/images/maize_batch_zaria_1795811532813.jpg',
      verifier: SEEDED_WALLETS.VERIFIER_AMINA,
      verifierName: 'Dr. Amina Bello (NAERLS)',
      attestedGrade: 'Grade A Verified',
      attestedMoistureNote: '12.0% calibrated probe',
      verifierEvidenceHash: pdfHash,
      verifierEvidenceType: 'Pdf',
      verifierEvidenceLabel: 'naerls_inspection_1040.pdf',
      verifierAttestedAt: nowSec - 86400 * 3,
      stage: 'EscrowFunded',
      createdAt: nowSec - 86400 * 4,
    },
    {
      pda: batch1039Pda,
      batchId: 1039,
      farmer: SEEDED_WALLETS.FARMER_MUSA,
      farmerName: 'Musa Ibrahim (Kaduna Coop)',
      cropType: 'Maize',
      bagCount: 30,
      bagWeightKg: 50,
      totalWeightKg: 1500,
      harvestDate: nowSec - 86400 * 8,
      location: 'Gusau, Nigeria',
      grade: 'Grade A Yellow Maize',
      moistureNote: '11.9% kiln-finished',
      farmerEvidenceHash: gusauHash,
      farmerEvidenceType: 'Photo',
      farmerEvidenceLabel: 'gusau_lot_1039.jpg',
      farmerEvidenceAt: nowSec - 86400 * 8,
      verifier: SEEDED_WALLETS.VERIFIER_AMINA,
      verifierName: 'Dr. Amina Bello (NAERLS)',
      attestedGrade: 'Grade A Verified',
      attestedMoistureNote: '11.8% moisture probe',
      verifierEvidenceHash: pdfHash,
      verifierEvidenceType: 'Pdf',
      verifierEvidenceLabel: 'naerls_inspection_1039.pdf',
      verifierAttestedAt: nowSec - 86400 * 7,
      stage: 'Paid',
      createdAt: nowSec - 86400 * 8,
    },
  ];

  const orders: Record<string, EscrowOrder> = {
    [batch1040Pda]: {
      pda: order1040Pda,
      vaultPda: vault1040Pda,
      vaultWallet: vault1040Kp.publicKey.toBase58(),
      vaultSecretKeyJson: serializeKeypair(vault1040Kp),
      batchPda: batch1040Pda,
      farmer: SEEDED_WALLETS.FARMER_MUSA,
      buyer: SEEDED_WALLETS.BUYER_KANO,
      amountLamports: 0.85 * LAMPORTS_PER_SOL,
      vaultLamports: 0.85 * LAMPORTS_PER_SOL,
      deliveryDeadline: nowSec + 86400 * 2,
      acceptanceWindowSecs: 300,
      deliveryAttested: false,
      deliveryAttestedAt: null,
      deliveryVerifier: null,
      disputed: false,
      settled: false,
      settledAt: null,
      settledBy: null,
    },
    [batch1039Pda]: {
      pda: order1039Pda,
      vaultPda: vault1039Pda,
      vaultWallet: vault1039Kp.publicKey.toBase58(),
      vaultSecretKeyJson: serializeKeypair(vault1039Kp),
      batchPda: batch1039Pda,
      farmer: SEEDED_WALLETS.FARMER_MUSA,
      buyer: SEEDED_WALLETS.BUYER_KANO,
      amountLamports: 1.1 * LAMPORTS_PER_SOL,
      vaultLamports: 0,
      deliveryDeadline: nowSec - 86400 * 4,
      acceptanceWindowSecs: 300,
      deliveryAttested: true,
      deliveryAttestedAt: nowSec - 86400 * 6,
      deliveryVerifier: SEEDED_WALLETS.VERIFIER_AMINA,
      disputed: false,
      settled: true,
      settledAt: nowSec - 86400 * 6 + 120,
      settledBy: SEEDED_WALLETS.BUYER_KANO,
    },
  };

  // Sign seeded records with real Ed25519 Keypairs (offline, marked onChainDevnet: false)
  const [signed1, signed2, signed3] = await Promise.all([
    signAndOptionallyBroadcastTx({
      signerKeypair: KP_VERIFIER_AMINA,
      signerPubkeyStr: SEEDED_WALLETS.VERIFIER_AMINA,
      instructionName: 'attest_batch',
      memoPayload: { batchId: 1041, grade: 'Grade A Verified', pdfHash },
      broadcastToDevnet: false,
      rpcUrl: 'http://127.0.0.1:0',
    }),
    signAndOptionallyBroadcastTx({
      signerKeypair: KP_BUYER_KANO,
      signerPubkeyStr: SEEDED_WALLETS.BUYER_KANO,
      instructionName: 'fund_escrow',
      memoPayload: { batchId: 1040, lamports: 0.85 * LAMPORTS_PER_SOL },
      broadcastToDevnet: false,
      rpcUrl: 'http://127.0.0.1:0',
    }),
    signAndOptionallyBroadcastTx({
      signerKeypair: KP_BUYER_KANO,
      signerPubkeyStr: SEEDED_WALLETS.BUYER_KANO,
      instructionName: 'accept_delivery',
      memoPayload: { batchId: 1039, lamports: 1.1 * LAMPORTS_PER_SOL },
      broadcastToDevnet: false,
      rpcUrl: 'http://127.0.0.1:0',
    }),
  ]);

  const transactions: TxRecord[] = [
    {
      id: 'tx-seed-1',
      instruction: 'attest_batch',
      summary: 'Verified Batch #1041 (2,000 kg Maize, Grade A Verified)',
      signer: SEEDED_WALLETS.VERIFIER_AMINA,
      signature: signed1.signature,
      verifiedEd25519: signed1.verifiedEd25519,
      onChainDevnet: false,
      timestamp: nowSec - 86400,
      batchPda: batch1041Pda,
    },
    {
      id: 'tx-seed-2',
      instruction: 'fund_escrow',
      summary: 'Locked 0.8500 SOL into Vault PDA for Batch #1040',
      signer: SEEDED_WALLETS.BUYER_KANO,
      signature: signed2.signature,
      verifiedEd25519: signed2.verifiedEd25519,
      onChainDevnet: false,
      timestamp: nowSec - 86400 * 2,
      batchPda: batch1040Pda,
    },
    {
      id: 'tx-seed-3',
      instruction: 'accept_delivery',
      summary: 'Released 1.1000 SOL from Vault PDA to Musa Ibrahim for Batch #1039',
      signer: SEEDED_WALLETS.BUYER_KANO,
      signature: signed3.signature,
      verifiedEd25519: signed3.verifiedEd25519,
      onChainDevnet: false,
      timestamp: nowSec - 86400 * 6 + 120,
      batchPda: batch1039Pda,
    },
  ];

  return {
    programId,
    registry: {
      pda: registryPda,
      authority: SEEDED_WALLETS.ADMIN,
    },
    adminSecretKeyJson: serializeKeypair(KP_ADMIN),
    adminBalanceLamports: 5.0 * LAMPORTS_PER_SOL,
    actors,
    batches,
    orders,
    transactions,
    nextBatchId: 1042,
  };
}

export async function registerSelf(
  state: ProtocolState,
  wallet: string,
  displayName: string,
  role: ActorRole,
  nowSec = Math.floor(Date.now() / 1000),
  secretKeyJson?: string,
  options?: ExecutionOptions
): Promise<ProtocolState> {
  if (role === 'Verifier') {
    throw new HarvestError(
      'VerifierRequiresAdminApproval',
      'Verifiers cannot self-register; registry admin approval is required.'
    );
  }
  const cleanName = displayName.trim();
  if (!cleanName || cleanName.length > 48) {
    throw new HarvestError('InvalidStringField', 'Display name must be 1–48 characters.');
  }
  let walletPk: PublicKey;
  try {
    walletPk = new PublicKey(wallet.trim());
  } catch {
    throw new HarvestError('InvalidWallet', 'Valid Base58 Solana public key is required.');
  }
  const walletStr = walletPk.toBase58();
  if (walletStr === state.registry.authority) {
    throw new HarvestError(
      'AuthorityConflict',
      'Registry authority wallet cannot register as a Farmer or Buyer.'
    );
  }
  if (state.actors[walletStr]) {
    throw new HarvestError('AlreadyRegistered', 'Wallet is already registered.');
  }

  const pda = findRealPda(state.programId, ['actor', walletPk]);
  if (secretKeyJson) {
    const parsedKp = deserializeKeypair(secretKeyJson);
    if (parsedKp.publicKey.toBase58() !== walletStr) {
      throw new HarvestError('InvalidWallet', 'Secret key does not match the provided public key.');
    }
  }

  const tempState: ProtocolState = {
    ...state,
    actors: {
      ...state.actors,
      [walletStr]: {
        pda,
        wallet: walletStr,
        displayName: cleanName,
        role,
        active: true,
        approver: walletStr,
        registeredAt: nowSec,
        balanceLamports: 5.0 * LAMPORTS_PER_SOL,
        secretKeyJson,
      },
    },
  };

  const txRes = await signInstruction(
    tempState,
    walletStr,
    'register_self',
    { role, name: cleanName, pda },
    options
  );

  return {
    ...tempState,
    transactions: [
      {
        id: `tx-${nowSec}-${Math.random().toString(36).slice(2, 7)}`,
        instruction: 'register_self',
        summary: `Registered ${cleanName} as ${role}`,
        signer: walletStr,
        signature: txRes.signature,
        verifiedEd25519: txRes.verifiedEd25519,
        onChainDevnet: txRes.onChainDevnet,
        timestamp: nowSec,
      },
      ...state.transactions,
    ],
  };
}

export async function approveVerifier(
  state: ProtocolState,
  adminWallet: string,
  verifierWallet: string,
  displayName: string,
  nowSec = Math.floor(Date.now() / 1000),
  options?: ExecutionOptions
): Promise<ProtocolState> {
  if (adminWallet !== state.registry.authority) {
    throw new HarvestError(
      'UnauthorizedAdmin',
      'Only the Registry Authority can approve verifiers.'
    );
  }
  let targetPk: PublicKey;
  try {
    targetPk = new PublicKey(verifierWallet.trim());
  } catch {
    throw new HarvestError('InvalidWallet', 'Valid Base58 verifier public key is required.');
  }
  const targetStr = targetPk.toBase58();
  const existing = state.actors[targetStr];
  if (existing && existing.role !== 'Verifier') {
    throw new HarvestError(
      'RoleConflict',
      'Wallet is already registered with a non-Verifier role.'
    );
  }

  const pda = existing?.pda ?? findRealPda(state.programId, ['actor', targetPk]);
  const updated: ActorProfile = {
    pda,
    wallet: targetStr,
    displayName: displayName.trim() || existing?.displayName || 'Approved Verifier',
    role: 'Verifier',
    active: true,
    approver: adminWallet,
    registeredAt: existing?.registeredAt ?? nowSec,
    balanceLamports: existing?.balanceLamports ?? 2.0 * LAMPORTS_PER_SOL,
    secretKeyJson: existing?.secretKeyJson,
    avatarUrl: existing?.avatarUrl,
  };

  const txRes = await signInstruction(
    state,
    adminWallet,
    'approve_verifier',
    { verifier: targetStr, pda },
    options
  );

  return {
    ...state,
    actors: { ...state.actors, [targetStr]: updated },
    transactions: [
      {
        id: `tx-${nowSec}-${Math.random().toString(36).slice(2, 7)}`,
        instruction: 'approve_verifier',
        summary: `Approved verifier ${updated.displayName}`,
        signer: adminWallet,
        signature: txRes.signature,
        verifiedEd25519: txRes.verifiedEd25519,
        onChainDevnet: txRes.onChainDevnet,
        timestamp: nowSec,
      },
      ...state.transactions,
    ],
  };
}

export async function revokeVerifier(
  state: ProtocolState,
  adminWallet: string,
  verifierWallet: string,
  nowSec = Math.floor(Date.now() / 1000),
  options?: ExecutionOptions
): Promise<ProtocolState> {
  if (adminWallet !== state.registry.authority) {
    throw new HarvestError(
      'UnauthorizedAdmin',
      'Only the Registry Authority can revoke verifiers.'
    );
  }
  const target = state.actors[verifierWallet];
  if (!target || target.role !== 'Verifier') {
    throw new HarvestError('NotAVerifier', 'Account is not a verifier.');
  }

  const txRes = await signInstruction(
    state,
    adminWallet,
    'revoke_verifier',
    { verifier: verifierWallet, pda: target.pda },
    options
  );

  return {
    ...state,
    actors: {
      ...state.actors,
      [verifierWallet]: { ...target, active: false },
    },
    transactions: [
      {
        id: `tx-${nowSec}-${Math.random().toString(36).slice(2, 7)}`,
        instruction: 'revoke_verifier',
        summary: `Revoked verifier ${target.displayName} (historical attestations preserved)`,
        signer: adminWallet,
        signature: txRes.signature,
        verifiedEd25519: txRes.verifiedEd25519,
        onChainDevnet: txRes.onChainDevnet,
        timestamp: nowSec,
      },
      ...state.transactions,
    ],
  };
}

export interface CreateBatchInput {
  bagCount: number;
  bagWeightKg: number;
  harvestDate: number;
  location: string;
  grade: string;
  moistureNote: string;
  evidenceHash: string;
  evidenceType: EvidenceType;
  evidenceLabel: string;
  sampleImageUrl?: string;
}

export async function createBatch(
  state: ProtocolState,
  farmerWallet: string,
  input: CreateBatchInput,
  nowSec = Math.floor(Date.now() / 1000),
  options?: ExecutionOptions
): Promise<ProtocolState> {
  const profile = state.actors[farmerWallet];
  if (!profile || profile.role !== 'Farmer' || !profile.active) {
    throw new HarvestError('UnauthorizedFarmer', 'Unauthorized or inactive farmer.');
  }
  if (
    !Number.isInteger(input.bagCount) ||
    !Number.isInteger(input.bagWeightKg) ||
    input.bagCount <= 0 ||
    input.bagWeightKg <= 0
  ) {
    throw new HarvestError(
      'InvalidQuantity',
      'Bag count and bag weight (kg) must be positive integers.'
    );
  }
  const location = input.location.trim();
  const grade = input.grade.trim();
  const moistureNote = input.moistureNote.trim();
  if (!location || location.length > 64) {
    throw new HarvestError(
      'InvalidStringField',
      'Location is required and must be at most 64 characters.'
    );
  }
  if (!grade || grade.length > 32) {
    throw new HarvestError(
      'InvalidStringField',
      'Grade claim is required and must be at most 32 characters.'
    );
  }
  if (moistureNote.length > 64) {
    throw new HarvestError(
      'InvalidStringField',
      'Moisture note must be at most 64 characters.'
    );
  }
  if (!/^[0-9a-f]{64}$/i.test(input.evidenceHash)) {
    throw new HarvestError(
      'InvalidEvidenceHash',
      'A valid 64-character SHA-256 evidence hash is required.'
    );
  }

  const batchId = state.nextBatchId;
  const totalWeightKg = input.bagCount * input.bagWeightKg;
  const batchPda = findRealPda(state.programId, [
    'batch',
    new PublicKey(farmerWallet),
    u64ToLeBytes(batchId),
  ]);

  const txRes = await signInstruction(
    state,
    farmerWallet,
    'create_batch',
    {
      batchId,
      pda: batchPda,
      totalWeightKg,
      location,
      evidenceSha256: input.evidenceHash.toLowerCase(),
    },
    options
  );

  const newBatch: CropBatch = {
    pda: batchPda,
    batchId,
    farmer: farmerWallet,
    farmerName: profile.displayName,
    cropType: 'Maize',
    bagCount: input.bagCount,
    bagWeightKg: input.bagWeightKg,
    totalWeightKg,
    harvestDate: input.harvestDate,
    location,
    grade,
    moistureNote,
    farmerEvidenceHash: input.evidenceHash.toLowerCase(),
    farmerEvidenceType: input.evidenceType,
    farmerEvidenceLabel: input.evidenceLabel || 'crop_evidence.jpg',
    farmerEvidenceAt: nowSec,
    sampleImageUrl: input.sampleImageUrl,
    verifier: null,
    verifierName: null,
    attestedGrade: '',
    attestedMoistureNote: '',
    verifierEvidenceHash: '',
    verifierEvidenceType: 'Pdf',
    verifierEvidenceLabel: '',
    verifierAttestedAt: null,
    stage: 'Created',
    createdAt: nowSec,
  };

  return {
    ...state,
    nextBatchId: batchId + 1,
    batches: [newBatch, ...state.batches],
    transactions: [
      {
        id: `tx-${nowSec}-${Math.random().toString(36).slice(2, 7)}`,
        instruction: 'create_batch',
        summary: `Created Batch #${batchId} (${input.bagCount} × ${input.bagWeightKg} kg = ${totalWeightKg.toLocaleString()} kg Maize)`,
        signer: farmerWallet,
        signature: txRes.signature,
        verifiedEd25519: txRes.verifiedEd25519,
        onChainDevnet: txRes.onChainDevnet,
        timestamp: nowSec,
        batchPda,
      },
      ...state.transactions,
    ],
  };
}

export interface AttestBatchInput {
  attestedGrade: string;
  attestedMoistureNote: string;
  evidenceHash: string;
  evidenceType: EvidenceType;
  evidenceLabel: string;
}

export async function attestBatch(
  state: ProtocolState,
  verifierWallet: string,
  batchPda: string,
  input: AttestBatchInput,
  nowSec = Math.floor(Date.now() / 1000),
  options?: ExecutionOptions
): Promise<ProtocolState> {
  const profile = state.actors[verifierWallet];
  if (!profile || profile.role !== 'Verifier' || !profile.active) {
    throw new HarvestError('UnauthorizedVerifier', 'Unauthorized or inactive verifier.');
  }
  const batchIdx = state.batches.findIndex((b) => b.pda === batchPda);
  if (batchIdx === -1) {
    throw new HarvestError('BatchNotFound', 'Crop batch not found.');
  }
  const batch = state.batches[batchIdx];
  if (batch.stage !== 'Created') {
    throw new HarvestError(
      'InvalidBatchStage',
      'Batch must be in Created stage to attest quality.'
    );
  }
  const attestedGrade = input.attestedGrade.trim();
  const attestedMoistureNote = input.attestedMoistureNote.trim();
  if (!attestedGrade || attestedGrade.length > 32) {
    throw new HarvestError(
      'InvalidStringField',
      'Attested grade is required and must be at most 32 characters.'
    );
  }
  if (attestedMoistureNote.length > 64) {
    throw new HarvestError(
      'InvalidStringField',
      'Attested moisture note must be at most 64 characters.'
    );
  }
  if (!/^[0-9a-f]{64}$/i.test(input.evidenceHash)) {
    throw new HarvestError(
      'InvalidEvidenceHash',
      'A valid 64-character SHA-256 inspection hash is required.'
    );
  }

  const txRes = await signInstruction(
    state,
    verifierWallet,
    'attest_batch',
    {
      batchId: batch.batchId,
      pda: batchPda,
      attestedGrade,
      evidenceSha256: input.evidenceHash.toLowerCase(),
    },
    options
  );

  const updatedBatch: CropBatch = {
    ...batch,
    verifier: verifierWallet,
    verifierName: profile.displayName,
    attestedGrade,
    attestedMoistureNote,
    verifierEvidenceHash: input.evidenceHash.toLowerCase(),
    verifierEvidenceType: input.evidenceType,
    verifierEvidenceLabel: input.evidenceLabel || 'inspection_report.pdf',
    verifierAttestedAt: nowSec,
    stage: 'Verified',
  };

  const nextBatches = [...state.batches];
  nextBatches[batchIdx] = updatedBatch;

  return {
    ...state,
    batches: nextBatches,
    transactions: [
      {
        id: `tx-${nowSec}-${Math.random().toString(36).slice(2, 7)}`,
        instruction: 'attest_batch',
        summary: `Attested Batch #${batch.batchId} (${attestedGrade})`,
        signer: verifierWallet,
        signature: txRes.signature,
        verifiedEd25519: txRes.verifiedEd25519,
        onChainDevnet: txRes.onChainDevnet,
        timestamp: nowSec,
        batchPda,
      },
      ...state.transactions,
    ],
  };
}

export async function fundEscrow(
  state: ProtocolState,
  buyerWallet: string,
  batchPda: string,
  amountSol: number,
  deliveryDeadlineSec: number,
  acceptanceWindowSecs: number,
  nowSec = Math.floor(Date.now() / 1000),
  options?: ExecutionOptions
): Promise<ProtocolState> {
  const buyer = state.actors[buyerWallet];
  if (!buyer || buyer.role !== 'Buyer' || !buyer.active) {
    throw new HarvestError('UnauthorizedBuyer', 'Unauthorized or inactive buyer.');
  }
  const batchIdx = state.batches.findIndex((b) => b.pda === batchPda);
  if (batchIdx === -1) {
    throw new HarvestError('BatchNotFound', 'Crop batch not found.');
  }
  const batch = state.batches[batchIdx];
  if (batch.stage !== 'Verified') {
    throw new HarvestError(
      'InvalidBatchStage',
      'Batch must be Verified before funding escrow.'
    );
  }
  if (buyerWallet === batch.farmer) {
    throw new HarvestError(
      'BuyerCannotBeFarmer',
      'Buyer wallet cannot be the same as the farmer wallet.'
    );
  }
  if (state.orders[batchPda]) {
    throw new HarvestError('EscrowExists', 'An escrow order already exists for this batch.');
  }

  const amountLamports = Math.round(amountSol * LAMPORTS_PER_SOL);
  if (!Number.isFinite(amountSol) || amountLamports < MIN_ESCROW_LAMPORTS) {
    throw new HarvestError(
      'EscrowAmountTooSmall',
      'Escrow amount must be at least 0.001 SOL.'
    );
  }
  if (!Number.isFinite(acceptanceWindowSecs) || acceptanceWindowSecs <= 0) {
    throw new HarvestError(
      'InvalidAcceptanceWindow',
      'Acceptance window must be positive.'
    );
  }
  if (deliveryDeadlineSec <= nowSec) {
    throw new HarvestError(
      'InvalidDeadline',
      'Delivery deadline must be in the future.'
    );
  }
  if (buyer.balanceLamports < amountLamports) {
    throw new HarvestError('InsufficientBalance', 'Buyer wallet lacks sufficient SOL.');
  }

  const orderPda = findRealPda(state.programId, ['order', new PublicKey(batchPda)]);
  const vaultPda = findRealPda(state.programId, ['vault', new PublicKey(orderPda)]);
  const vaultKp = keypairFromLabelSeed(`vault:${orderPda}`);
  const vaultWallet = vaultKp.publicKey.toBase58();

  const txRes = await signInstruction(
    state,
    buyerWallet,
    'fund_escrow',
    {
      batchId: batch.batchId,
      orderPda,
      vaultPda,
      amountLamports,
      farmer: batch.farmer,
    },
    options,
    {
      fromPubkey: buyerWallet,
      toPubkey: vaultWallet,
      lamports: amountLamports,
      fromKeypair: resolveActorKeypair(state, buyerWallet),
    }
  );

  const order: EscrowOrder = {
    pda: orderPda,
    vaultPda,
    vaultWallet,
    vaultSecretKeyJson: serializeKeypair(vaultKp),
    batchPda,
    farmer: batch.farmer,
    buyer: buyerWallet,
    amountLamports,
    vaultLamports: amountLamports,
    deliveryDeadline: deliveryDeadlineSec,
    acceptanceWindowSecs,
    deliveryAttested: false,
    deliveryAttestedAt: null,
    deliveryVerifier: null,
    disputed: false,
    settled: false,
    settledAt: null,
    settledBy: null,
  };

  const nextBatches = [...state.batches];
  nextBatches[batchIdx] = { ...batch, stage: 'EscrowFunded' };

  return {
    ...state,
    actors: {
      ...state.actors,
      [buyerWallet]: {
        ...buyer,
        balanceLamports: buyer.balanceLamports - amountLamports,
      },
    },
    batches: nextBatches,
    orders: { ...state.orders, [batchPda]: order },
    transactions: [
      {
        id: `tx-${nowSec}-${Math.random().toString(36).slice(2, 7)}`,
        instruction: 'fund_escrow',
        summary: `Locked ${(amountLamports / LAMPORTS_PER_SOL).toFixed(4)} SOL in Vault PDA for Batch #${batch.batchId}`,
        signer: buyerWallet,
        signature: txRes.signature,
        verifiedEd25519: txRes.verifiedEd25519,
        onChainDevnet: txRes.onChainDevnet,
        timestamp: nowSec,
        batchPda,
      },
      ...state.transactions,
    ],
  };
}

export async function attestDelivery(
  state: ProtocolState,
  verifierWallet: string,
  batchPda: string,
  nowSec = Math.floor(Date.now() / 1000),
  options?: ExecutionOptions
): Promise<ProtocolState> {
  const verifier = state.actors[verifierWallet];
  if (!verifier || verifier.role !== 'Verifier' || !verifier.active) {
    throw new HarvestError('UnauthorizedVerifier', 'Unauthorized or inactive verifier.');
  }
  const batchIdx = state.batches.findIndex((b) => b.pda === batchPda);
  if (batchIdx === -1) {
    throw new HarvestError('BatchNotFound', 'Crop batch not found.');
  }
  const batch = state.batches[batchIdx];
  const order = state.orders[batchPda];
  if (!order || batch.stage !== 'EscrowFunded') {
    throw new HarvestError(
      'InvalidBatchStage',
      'Batch must be in EscrowFunded stage to attest delivery.'
    );
  }
  if (order.settled || order.disputed) {
    throw new HarvestError('OrderCannotBeAttested', 'Order is already settled or disputed.');
  }
  if (order.deliveryAttested) {
    throw new HarvestError('DeliveryAlreadyAttested', 'Delivery has already been attested.');
  }

  const txRes = await signInstruction(
    state,
    verifierWallet,
    'attest_delivery',
    { batchId: batch.batchId, orderPda: order.pda },
    options
  );

  const nextBatches = [...state.batches];
  nextBatches[batchIdx] = { ...batch, stage: 'DeliveryAttested' };

  return {
    ...state,
    batches: nextBatches,
    orders: {
      ...state.orders,
      [batchPda]: {
        ...order,
        deliveryAttested: true,
        deliveryAttestedAt: nowSec,
        deliveryVerifier: verifierWallet,
      },
    },
    transactions: [
      {
        id: `tx-${nowSec}-${Math.random().toString(36).slice(2, 7)}`,
        instruction: 'attest_delivery',
        summary: `Delivery attested for Batch #${batch.batchId}; acceptance window started`,
        signer: verifierWallet,
        signature: txRes.signature,
        verifiedEd25519: txRes.verifiedEd25519,
        onChainDevnet: txRes.onChainDevnet,
        timestamp: nowSec,
        batchPda,
      },
      ...state.transactions,
    ],
  };
}

export async function acceptDelivery(
  state: ProtocolState,
  buyerWallet: string,
  batchPda: string,
  payoutWalletOverride?: string,
  nowSec = Math.floor(Date.now() / 1000),
  options?: ExecutionOptions
): Promise<ProtocolState> {
  const batchIdx = state.batches.findIndex((b) => b.pda === batchPda);
  if (batchIdx === -1) {
    throw new HarvestError('BatchNotFound', 'Crop batch not found.');
  }
  const batch = state.batches[batchIdx];
  const order = state.orders[batchPda];
  if (!order) {
    throw new HarvestError('OrderNotFound', 'Escrow order not found.');
  }
  if (buyerWallet !== order.buyer) {
    throw new HarvestError('UnauthorizedBuyer', 'Only the escrow buyer can accept delivery.');
  }
  if (payoutWalletOverride && payoutWalletOverride !== batch.farmer) {
    throw new HarvestError(
      'InvalidFarmerPayout',
      'Payout wallet must match the farmer recorded on the batch.'
    );
  }
  if (order.settled || order.disputed) {
    throw new HarvestError('AlreadySettledOrDisputed', 'Order is already settled or disputed.');
  }
  if (batch.stage !== 'EscrowFunded' && batch.stage !== 'DeliveryAttested') {
    throw new HarvestError(
      'InvalidBatchStage',
      'Batch is not in EscrowFunded or DeliveryAttested stage.'
    );
  }

  const farmer = state.actors[batch.farmer];
  if (!farmer) {
    throw new HarvestError('InvalidFarmerPayout', 'Batch farmer account missing.');
  }

  const vaultKp = order.vaultSecretKeyJson
    ? deserializeKeypair(order.vaultSecretKeyJson)
    : undefined;

  const txRes = await signInstruction(
    state,
    buyerWallet,
    'accept_delivery',
    {
      batchId: batch.batchId,
      orderPda: order.pda,
      farmer: batch.farmer,
      amountLamports: order.vaultLamports,
    },
    options,
    vaultKp
      ? {
          fromPubkey: vaultKp.publicKey.toBase58(),
          toPubkey: batch.farmer,
          lamports: order.vaultLamports,
          fromKeypair: vaultKp,
        }
      : undefined
  );

  const nextBatches = [...state.batches];
  nextBatches[batchIdx] = { ...batch, stage: 'Paid' };

  return {
    ...state,
    actors: {
      ...state.actors,
      [batch.farmer]: {
        ...farmer,
        balanceLamports: farmer.balanceLamports + order.vaultLamports,
      },
    },
    batches: nextBatches,
    orders: {
      ...state.orders,
      [batchPda]: {
        ...order,
        vaultLamports: 0,
        settled: true,
        settledAt: nowSec,
        settledBy: buyerWallet,
      },
    },
    transactions: [
      {
        id: `tx-${nowSec}-${Math.random().toString(36).slice(2, 7)}`,
        instruction: 'accept_delivery',
        summary: `Buyer accepted Batch #${batch.batchId}; released ${(
          order.amountLamports / LAMPORTS_PER_SOL
        ).toFixed(4)} SOL to ${farmer.displayName}`,
        signer: buyerWallet,
        signature: txRes.signature,
        verifiedEd25519: txRes.verifiedEd25519,
        onChainDevnet: txRes.onChainDevnet,
        timestamp: nowSec,
        batchPda,
      },
      ...state.transactions,
    ],
  };
}

export async function settleOrder(
  state: ProtocolState,
  callerWallet: string,
  batchPda: string,
  nowSec = Math.floor(Date.now() / 1000),
  options?: ExecutionOptions
): Promise<ProtocolState> {
  const batchIdx = state.batches.findIndex((b) => b.pda === batchPda);
  if (batchIdx === -1) {
    throw new HarvestError('BatchNotFound', 'Crop batch not found.');
  }
  const batch = state.batches[batchIdx];
  const order = state.orders[batchPda];
  if (!order) {
    throw new HarvestError('OrderNotFound', 'Escrow order not found.');
  }
  if (order.settled || order.disputed) {
    throw new HarvestError('AlreadySettledOrDisputed', 'Order is already settled or disputed.');
  }
  if (!order.deliveryAttested || order.deliveryAttestedAt === null) {
    throw new HarvestError(
      'DeliveryNotAttested',
      'Delivery must be attested before permissionless settlement.'
    );
  }
  const settleAfter = order.deliveryAttestedAt + order.acceptanceWindowSecs;
  if (nowSec < settleAfter) {
    const remaining = settleAfter - nowSec;
    throw new HarvestError(
      'AcceptanceWindowActive',
      `Acceptance window has not elapsed yet (${remaining}s remaining).`
    );
  }

  const farmer = state.actors[batch.farmer];
  if (!farmer) {
    throw new HarvestError('InvalidFarmerPayout', 'Batch farmer account missing.');
  }

  const vaultKp = order.vaultSecretKeyJson
    ? deserializeKeypair(order.vaultSecretKeyJson)
    : undefined;

  const txRes = await signInstruction(
    state,
    callerWallet,
    'settle_order',
    {
      batchId: batch.batchId,
      orderPda: order.pda,
      farmer: batch.farmer,
      amountLamports: order.vaultLamports,
    },
    options,
    vaultKp
      ? {
          fromPubkey: vaultKp.publicKey.toBase58(),
          toPubkey: batch.farmer,
          lamports: order.vaultLamports,
          fromKeypair: vaultKp,
        }
      : undefined
  );

  const nextBatches = [...state.batches];
  nextBatches[batchIdx] = { ...batch, stage: 'Paid' };

  return {
    ...state,
    actors: {
      ...state.actors,
      [batch.farmer]: {
        ...farmer,
        balanceLamports: farmer.balanceLamports + order.vaultLamports,
      },
    },
    batches: nextBatches,
    orders: {
      ...state.orders,
      [batchPda]: {
        ...order,
        vaultLamports: 0,
        settled: true,
        settledAt: nowSec,
        settledBy: callerWallet,
      },
    },
    transactions: [
      {
        id: `tx-${nowSec}-${Math.random().toString(36).slice(2, 7)}`,
        instruction: 'settle_order',
        summary: `Settled Batch #${batch.batchId} after acceptance window; paid ${(
          order.amountLamports / LAMPORTS_PER_SOL
        ).toFixed(4)} SOL to ${farmer.displayName}`,
        signer: callerWallet,
        signature: txRes.signature,
        verifiedEd25519: txRes.verifiedEd25519,
        onChainDevnet: txRes.onChainDevnet,
        timestamp: nowSec,
        batchPda,
      },
      ...state.transactions,
    ],
  };
}

export interface DashboardMetrics {
  totalMaizeKg: number;
  verifiedBatches: number;
  lockedEscrowSol: number;
  settledPayoutSol: number;
}

export function computeMetrics(state: ProtocolState): DashboardMetrics {
  const totalMaizeKg = state.batches.reduce((acc, b) => acc + b.totalWeightKg, 0);
  const verifiedBatches = state.batches.filter((b) => b.stage !== 'Created').length;
  const orderList = Object.values(state.orders);
  const lockedEscrowSol =
    orderList.reduce((acc, o) => acc + (o.settled ? 0 : o.vaultLamports), 0) / LAMPORTS_PER_SOL;
  const settledPayoutSol =
    orderList.reduce((acc, o) => acc + (o.settled ? o.amountLamports : 0), 0) / LAMPORTS_PER_SOL;
  return {
    totalMaizeKg,
    verifiedBatches,
    lockedEscrowSol,
    settledPayoutSol,
  };
}

export function filterBatches(
  batches: CropBatch[],
  stageFilter: BatchStage | 'All',
  searchQuery: string
): CropBatch[] {
  const q = searchQuery.trim().toLowerCase();
  return batches.filter((b) => {
    if (stageFilter !== 'All' && b.stage !== stageFilter) return false;
    if (!q) return true;
    return (
      String(b.batchId).includes(q) ||
      b.location.toLowerCase().includes(q) ||
      b.farmerName.toLowerCase().includes(q) ||
      b.grade.toLowerCase().includes(q) ||
      b.pda.toLowerCase().includes(q)
    );
  });
}
