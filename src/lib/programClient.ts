import { Buffer } from 'buffer';
import BN from 'bn.js';
import { AnchorProvider, type Idl, Program } from '@coral-xyz/anchor';
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
} from '@solana/web3.js';
import idlRaw from '../idl/harvestrail.json';
import { bytesToHex } from './crypto';
import {
  ADMIN_PUBKEY,
  DEFAULT_DEVNET_RPC,
  DEFAULT_PROGRAM_ID,
  explorerTxUrl,
} from './solanaRpc';
import type { AnchorCompatibleWallet } from './walletAdapter';

const g = globalThis as Record<string, unknown>;
if (typeof g.Buffer === 'undefined') {
  g.Buffer = Buffer;
}
if (typeof g.global === 'undefined') {
  g.global = globalThis;
}

export const CROP_TYPES = ['Maize', 'Rice', 'Cassava', 'Tomato', 'Other'] as const;
export type CropTypeOption = (typeof CROP_TYPES)[number];

export type ActorRole = 'Farmer' | 'Buyer' | 'Verifier';
export type EvidenceType = 'Photo' | 'Pdf';
export type BatchStage =
  | 'Created'
  | 'Verified'
  | 'EscrowFunded'
  | 'DeliveryAttested'
  | 'Paid';

export interface IdlStatus {
  valid: boolean;
  reason?: string;
  programName?: string;
}

export function validateIdl(candidate: unknown): IdlStatus {
  if (!candidate || typeof candidate !== 'object') {
    return {
      valid: false,
      reason: 'Program description file (src/idl/harvestrail.json) is missing or empty.',
    };
  }
  const obj = candidate as Record<string, unknown>;
  if (!Array.isArray(obj.instructions) || obj.instructions.length === 0) {
    return {
      valid: false,
      reason: 'Program description file (src/idl/harvestrail.json) is invalid or incomplete.',
    };
  }
  return {
    valid: true,
    programName: typeof obj.name === 'string' ? obj.name : 'harvestrail',
  };
}

export const IDL_STATUS: IdlStatus = validateIdl(idlRaw);

export const PROGRAM_ID = new PublicKey(DEFAULT_PROGRAM_ID);
export const ADMIN_PUBLIC_KEY = new PublicKey(ADMIN_PUBKEY);

export function u64ToLeBytes(val: number | bigint | BN): Uint8Array {
  const big = typeof val === 'bigint' ? val : BigInt(val.toString());
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setBigUint64(0, big, true);
  return new Uint8Array(buf);
}

export function deriveRegistryPda(programId = PROGRAM_ID): PublicKey {
  const [pda] = PublicKey.findProgramAddressSync([Buffer.from('registry', 'utf8')], programId);
  return pda;
}

export function deriveActorPda(wallet: PublicKey | string, programId = PROGRAM_ID): PublicKey {
  const pk = typeof wallet === 'string' ? new PublicKey(wallet) : wallet;
  const [pda] = PublicKey.findProgramAddressSync(
    [Buffer.from('actor', 'utf8'), pk.toBuffer()],
    programId
  );
  return pda;
}

export function deriveBatchPda(
  farmer: PublicKey | string,
  batchId: number | bigint | BN,
  programId = PROGRAM_ID
): PublicKey {
  const pk = typeof farmer === 'string' ? new PublicKey(farmer) : farmer;
  const [pda] = PublicKey.findProgramAddressSync(
    [Buffer.from('batch', 'utf8'), pk.toBuffer(), Buffer.from(u64ToLeBytes(batchId))],
    programId
  );
  return pda;
}

export function deriveOrderPda(batch: PublicKey | string, programId = PROGRAM_ID): PublicKey {
  const pk = typeof batch === 'string' ? new PublicKey(batch) : batch;
  const [pda] = PublicKey.findProgramAddressSync(
    [Buffer.from('order', 'utf8'), pk.toBuffer()],
    programId
  );
  return pda;
}

export function deriveVaultPda(order: PublicKey | string, programId = PROGRAM_ID): PublicKey {
  const pk = typeof order === 'string' ? new PublicKey(order) : order;
  const [pda] = PublicKey.findProgramAddressSync(
    [Buffer.from('vault', 'utf8'), pk.toBuffer()],
    programId
  );
  return pda;
}

export function solToLamports(sol: number): number {
  if (!Number.isFinite(sol) || sol <= 0) return 0;
  return Math.round(sol * LAMPORTS_PER_SOL);
}

export function lamportsToSol(lamports: number | bigint | BN): number {
  const val = typeof lamports === 'number' ? lamports : Number(lamports.toString());
  return val / LAMPORTS_PER_SOL;
}

export function hexTo32Bytes(hex: string): number[] {
  const clean = hex.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(clean)) {
    throw new Error('Please choose a valid file first to generate a 32-byte file fingerprint.');
  }
  const out: number[] = [];
  for (let i = 0; i < 64; i += 2) {
    out.push(parseInt(clean.slice(i, i + 2), 16));
  }
  return out;
}

const FRIENDLY_ERROR_BY_CODE: Record<number, string> = {
  6000: 'Only the designated HarvestRail admin wallet can initialize the registry.',
  6001: 'Inspectors cannot self-register. Ask the admin to approve your wallet first.',
  6002: 'That wallet is not registered as an inspector.',
  6003: 'This wallet is already registered as a cooperative or buyer and cannot be converted into an inspector.',
  6004: 'Your wallet must be registered as an active cooperative or farmer before creating a batch.',
  6005: 'Your wallet is not an active approved inspector. Ask the admin to approve your wallet first.',
  6006: 'Your wallet must be registered as an active buyer before locking funds.',
  6007: 'Bag count and weight per bag must both be greater than zero.',
  6008: 'One of the text fields is empty or exceeds the character limit. Please shorten it and try again.',
  6009: 'One of the numeric values is too large to calculate safely.',
  6010: 'This batch is not at the right step for that action yet.',
  6011: 'You cannot fund an order for your own batch with the same wallet. Switch to a different buyer wallet.',
  6012: 'The amount must be at least 0.001 SOL.',
  6013: 'Payment must be at least the cooperative’s asking price in SOL.',
  6014: 'The waiting period must be between 30 seconds and 30 days.',
  6015: 'The delivery deadline must be in the future and within 90 days.',
  6016: 'Delivery cannot be confirmed because this order is already paid or under dispute.',
  6017: 'An independent inspector cannot use the same wallet as the cooperative or buyer on this order.',
  6018: 'Delivery has already been confirmed for this order.',
  6019: 'This order has already been settled or marked as disputed.',
  6020: 'An inspector must confirm physical delivery before payment can be released.',
  6021: 'The buyer waiting period has not finished yet. Please wait for the countdown to reach zero.',
  6022: 'The waiting period has ended, so a dispute can no longer be opened.',
  6023: 'The delivery deadline has not passed yet, so a refund is not available yet.',
  6024: 'This order is not currently under dispute.',
  6025: 'Payment can only be sent to the cooperative wallet recorded when the batch was created.',
};

const FRIENDLY_ERROR_BY_NAME: Record<string, string> = {
  UnauthorizedAdmin: FRIENDLY_ERROR_BY_CODE[6000],
  VerifierRequiresAdminApproval: FRIENDLY_ERROR_BY_CODE[6001],
  NotAVerifier: FRIENDLY_ERROR_BY_CODE[6002],
  CannotConvertActorRole: FRIENDLY_ERROR_BY_CODE[6003],
  UnauthorizedFarmer: FRIENDLY_ERROR_BY_CODE[6004],
  UnauthorizedVerifier: FRIENDLY_ERROR_BY_CODE[6005],
  UnauthorizedBuyer: FRIENDLY_ERROR_BY_CODE[6006],
  InvalidQuantity: FRIENDLY_ERROR_BY_CODE[6007],
  InvalidStringField: FRIENDLY_ERROR_BY_CODE[6008],
  MathOverflow: FRIENDLY_ERROR_BY_CODE[6009],
  InvalidBatchStage: FRIENDLY_ERROR_BY_CODE[6010],
  BuyerCannotBeFarmer: FRIENDLY_ERROR_BY_CODE[6011],
  EscrowAmountTooSmall: FRIENDLY_ERROR_BY_CODE[6012],
  PriceBelowAsking: FRIENDLY_ERROR_BY_CODE[6013],
  InvalidAcceptanceWindow: FRIENDLY_ERROR_BY_CODE[6014],
  InvalidDeadline: FRIENDLY_ERROR_BY_CODE[6015],
  OrderCannotBeAttested: FRIENDLY_ERROR_BY_CODE[6016],
  VerifierCannotBeParty: FRIENDLY_ERROR_BY_CODE[6017],
  DeliveryAlreadyAttested: FRIENDLY_ERROR_BY_CODE[6018],
  AlreadySettledOrDisputed: FRIENDLY_ERROR_BY_CODE[6019],
  DeliveryNotAttested: FRIENDLY_ERROR_BY_CODE[6020],
  AcceptanceWindowActive: FRIENDLY_ERROR_BY_CODE[6021],
  AcceptanceWindowElapsed: FRIENDLY_ERROR_BY_CODE[6022],
  DeadlineNotReached: FRIENDLY_ERROR_BY_CODE[6023],
  OrderNotDisputed: FRIENDLY_ERROR_BY_CODE[6024],
  InvalidFarmerPayout: FRIENDLY_ERROR_BY_CODE[6025],
};

export function mapAnchorErrorToFriendlyMessage(err: unknown): string {
  const errObj = err as {
    error?: { errorCode?: { number?: number; code?: string }; errorMessage?: string };
    code?: number | string;
    message?: string;
    logs?: string[];
  };

  const anchorNum = errObj?.error?.errorCode?.number;
  if (typeof anchorNum === 'number' && FRIENDLY_ERROR_BY_CODE[anchorNum]) {
    return FRIENDLY_ERROR_BY_CODE[anchorNum];
  }

  const anchorName = errObj?.error?.errorCode?.code;
  if (anchorName && FRIENDLY_ERROR_BY_NAME[anchorName]) {
    return FRIENDLY_ERROR_BY_NAME[anchorName];
  }

  const msg = err instanceof Error ? err.message : String(err ?? 'Transaction failed.');
  const logsText = Array.isArray(errObj?.logs) ? errObj.logs.join(' ') : '';
  const combined = `${msg} ${logsText}`;

  for (const [name, friendly] of Object.entries(FRIENDLY_ERROR_BY_NAME)) {
    if (combined.includes(name)) {
      return friendly;
    }
  }

  const codeMatch = combined.match(/Error Number:\s*(\d{4})/i) || combined.match(/custom program error:\s*0x([0-9a-f]+)/i);
  if (codeMatch) {
    const parsed = codeMatch[0].includes('0x') ? parseInt(codeMatch[1], 16) : parseInt(codeMatch[1], 10);
    if (FRIENDLY_ERROR_BY_CODE[parsed]) {
      return FRIENDLY_ERROR_BY_CODE[parsed];
    }
  }

  if (/user rejected|rejected the request|cancelled/i.test(combined)) {
    return 'You cancelled the wallet approval prompt. No transaction was sent.';
  }
  if (/no record of a prior credit|insufficient funds|insufficient lamports/i.test(combined)) {
    return 'Your connected wallet does not have enough Devnet SOL for this action and network fees. Request free Devnet SOL from the faucet first.';
  }
  if (/already in use/i.test(combined)) {
    return 'This record already exists on Solana Devnet (for example, your wallet or batch ID is already registered).';
  }
  if (/Account does not exist|could not find account/i.test(combined)) {
    return 'A required account has not been created on Devnet yet (for example, the admin registry or your profile).';
  }
  if (/429|rate limit|failed to fetch/i.test(combined)) {
    return 'Solana Devnet RPC is temporarily busy. Please wait a moment and try again.';
  }

  return msg;
}

export function createReadonlyProgram(rpcUrl = DEFAULT_DEVNET_RPC): {
  program: Program;
  connection: Connection;
} {
  if (!IDL_STATUS.valid) {
    throw new Error(IDL_STATUS.reason || 'Program IDL is missing or invalid.');
  }
  const connection = new Connection(rpcUrl, 'confirmed');
  const dummyKeypair = Keypair.generate();
  const readonlyWallet = {
    publicKey: dummyKeypair.publicKey,
    signTransaction: async <T,>(tx: T) => tx,
    signAllTransactions: async <T,>(txs: T[]) => txs,
  };
  const provider = new AnchorProvider(connection, readonlyWallet as never, {
    commitment: 'confirmed',
    preflightCommitment: 'confirmed',
  });
  const program = new Program(idlRaw as Idl, PROGRAM_ID, provider);
  return { program, connection };
}

export function createSignedProgram(
  wallet: AnchorCompatibleWallet,
  rpcUrl = DEFAULT_DEVNET_RPC
): { program: Program; connection: Connection } {
  if (!IDL_STATUS.valid) {
    throw new Error(IDL_STATUS.reason || 'Program IDL is missing or invalid.');
  }
  const connection = new Connection(rpcUrl, 'confirmed');
  const provider = new AnchorProvider(connection, wallet as never, {
    commitment: 'confirmed',
    preflightCommitment: 'confirmed',
  });
  const program = new Program(idlRaw as Idl, PROGRAM_ID, provider);
  return { program, connection };
}

export interface TxResult {
  signature: string;
  explorerUrl: string;
}

export interface ChainRegistry {
  pda: string;
  initialized: boolean;
  authority: string | null;
}

export interface ChainActorProfile {
  pda: string;
  wallet: string;
  role: ActorRole;
  active: boolean;
  approver: string;
  registeredAt: number;
}

export interface ChainCropBatch {
  pda: string;
  batchId: number;
  farmer: string;
  cropType: string;
  priceLamports: number;
  priceSol: number;
  bagCount: number;
  bagWeightKg: number;
  totalWeightKg: number;
  harvestDate: number;
  location: string;
  grade: string;
  moistureNote: string;
  farmerEvidenceHash: string;
  farmerEvidenceType: EvidenceType;
  farmerEvidenceAt: number;
  verifier: string | null;
  attestedGrade: string;
  attestedMoistureNote: string;
  verifierEvidenceHash: string;
  verifierEvidenceType: EvidenceType;
  verifierAttestedAt: number | null;
  stage: BatchStage;
  createdAt: number;
}

export interface ChainEscrowOrder {
  pda: string;
  vaultPda: string;
  batchPda: string;
  farmer: string;
  buyer: string;
  amountLamports: number;
  amountSol: number;
  vaultLamports: number;
  vaultSol: number;
  deliveryDeadline: number;
  acceptanceWindowSecs: number;
  deliveryAttested: boolean;
  deliveryAttestedAt: number | null;
  deliveryVerifier: string | null;
  disputed: boolean;
  settled: boolean;
  settledAt: number | null;
}

export interface ChainSnapshot {
  registry: ChainRegistry;
  actors: Record<string, ChainActorProfile>;
  batches: ChainCropBatch[];
  orders: Record<string, ChainEscrowOrder>; // keyed by batchPda
}

function parseActorRole(raw: Record<string, unknown> | undefined): ActorRole {
  if (!raw) return 'Farmer';
  if ('verifier' in raw || 'Verifier' in raw) return 'Verifier';
  if ('buyer' in raw || 'Buyer' in raw) return 'Buyer';
  return 'Farmer';
}

function parseEvidenceType(raw: Record<string, unknown> | undefined): EvidenceType {
  if (!raw) return 'Photo';
  if ('pdf' in raw || 'Pdf' in raw) return 'Pdf';
  return 'Photo';
}

function parseBatchStage(raw: Record<string, unknown> | undefined): BatchStage {
  if (!raw) return 'Created';
  if ('paid' in raw || 'Paid' in raw) return 'Paid';
  if ('deliveryAttested' in raw || 'DeliveryAttested' in raw) return 'DeliveryAttested';
  if ('escrowFunded' in raw || 'EscrowFunded' in raw) return 'EscrowFunded';
  if ('verified' in raw || 'Verified' in raw) return 'Verified';
  return 'Created';
}

function toNum(v: unknown): number {
  if (typeof v === 'number') return v;
  if (v && typeof (v as { toString(): string }).toString === 'function') {
    return Number((v as { toString(): string }).toString());
  }
  return 0;
}

function mapActorAccount(pda: PublicKey, acc: Record<string, unknown>): ChainActorProfile {
  return {
    pda: pda.toBase58(),
    wallet: (acc.wallet as PublicKey).toBase58(),
    role: parseActorRole(acc.role as Record<string, unknown>),
    active: Boolean(acc.active),
    approver: (acc.approver as PublicKey).toBase58(),
    registeredAt: toNum(acc.registeredAt),
  };
}

function mapBatchAccount(pda: PublicKey, acc: Record<string, unknown>): ChainCropBatch {
  const priceLamports = toNum(acc.priceLamports);
  return {
    pda: pda.toBase58(),
    batchId: toNum(acc.batchId),
    farmer: (acc.farmer as PublicKey).toBase58(),
    cropType: String(acc.cropType || 'Maize'),
    priceLamports,
    priceSol: lamportsToSol(priceLamports),
    bagCount: Number(acc.bagCount || 0),
    bagWeightKg: Number(acc.bagWeightKg || 0),
    totalWeightKg: toNum(acc.totalWeightKg),
    harvestDate: toNum(acc.harvestDate),
    location: String(acc.location || ''),
    grade: String(acc.grade || ''),
    moistureNote: String(acc.moistureNote || ''),
    farmerEvidenceHash: bytesToHex(Uint8Array.from((acc.farmerEvidenceHash as number[]) || [])),
    farmerEvidenceType: parseEvidenceType(acc.farmerEvidenceType as Record<string, unknown>),
    farmerEvidenceAt: toNum(acc.farmerEvidenceAt),
    verifier: acc.verifier ? (acc.verifier as PublicKey).toBase58() : null,
    attestedGrade: String(acc.attestedGrade || ''),
    attestedMoistureNote: String(acc.attestedMoistureNote || ''),
    verifierEvidenceHash: bytesToHex(Uint8Array.from((acc.verifierEvidenceHash as number[]) || [])),
    verifierEvidenceType: parseEvidenceType(acc.verifierEvidenceType as Record<string, unknown>),
    verifierAttestedAt: acc.verifierAttestedAt ? toNum(acc.verifierAttestedAt) : null,
    stage: parseBatchStage(acc.stage as Record<string, unknown>),
    createdAt: toNum(acc.createdAt),
  };
}

export async function fetchChainSnapshot(
  connectedWallet?: PublicKey | null,
  rpcUrl = DEFAULT_DEVNET_RPC
): Promise<ChainSnapshot> {
  const { program, connection } = createReadonlyProgram(rpcUrl);
  const registryPda = deriveRegistryPda();

  const [registryAcc, actorAccounts, batchAccounts, orderAccounts] = await Promise.all([
    program.account.registryConfig.fetchNullable(registryPda),
    program.account.actorProfile.all(),
    program.account.cropBatch.all(),
    program.account.escrowOrder.all(),
  ]);

  const registry: ChainRegistry = {
    pda: registryPda.toBase58(),
    initialized: Boolean(registryAcc),
    authority: registryAcc ? ((registryAcc as Record<string, unknown>).authority as PublicKey).toBase58() : null,
  };

  const actors: Record<string, ChainActorProfile> = {};
  for (const item of actorAccounts) {
    const mapped = mapActorAccount(item.publicKey, item.account as Record<string, unknown>);
    actors[mapped.wallet] = mapped;
  }

  if (connectedWallet && !actors[connectedWallet.toBase58()]) {
    const ownPda = deriveActorPda(connectedWallet);
    const ownAcc = await program.account.actorProfile.fetchNullable(ownPda);
    if (ownAcc) {
      const mapped = mapActorAccount(ownPda, ownAcc as Record<string, unknown>);
      actors[mapped.wallet] = mapped;
    }
  }

  const batches = batchAccounts
    .map((item) => mapBatchAccount(item.publicKey, item.account as Record<string, unknown>))
    .sort((a, b) => b.createdAt - a.createdAt || b.batchId - a.batchId);

  const vaultKeys = orderAccounts.map((o) => deriveVaultPda(o.publicKey));
  const vaultInfos = vaultKeys.length > 0 ? await connection.getMultipleAccountsInfo(vaultKeys, 'confirmed') : [];

  const orders: Record<string, ChainEscrowOrder> = {};
  orderAccounts.forEach((item, idx) => {
    const acc = item.account as Record<string, unknown>;
    const batchPda = (acc.batch as PublicKey).toBase58();
    const vaultPda = vaultKeys[idx].toBase58();
    const vaultLamports = vaultInfos[idx]?.lamports ?? 0;
    const amountLamports = toNum(acc.amountLamports);

    orders[batchPda] = {
      pda: item.publicKey.toBase58(),
      vaultPda,
      batchPda,
      farmer: (acc.farmer as PublicKey).toBase58(),
      buyer: (acc.buyer as PublicKey).toBase58(),
      amountLamports,
      amountSol: lamportsToSol(amountLamports),
      vaultLamports,
      vaultSol: lamportsToSol(vaultLamports),
      deliveryDeadline: toNum(acc.deliveryDeadline),
      acceptanceWindowSecs: toNum(acc.acceptanceWindowSecs),
      deliveryAttested: Boolean(acc.deliveryAttested),
      deliveryAttestedAt: acc.deliveryAttestedAt ? toNum(acc.deliveryAttestedAt) : null,
      deliveryVerifier: acc.deliveryVerifier ? (acc.deliveryVerifier as PublicKey).toBase58() : null,
      disputed: Boolean(acc.disputed),
      settled: Boolean(acc.settled),
      settledAt: acc.settledAt ? toNum(acc.settledAt) : null,
    };
  });

  return { registry, actors, batches, orders };
}

function wrapTxResult(signature: string, rpcUrl: string): TxResult {
  return {
    signature,
    explorerUrl: explorerTxUrl(signature, rpcUrl),
  };
}

export type TxProgressPhase = 'signing' | 'confirming';

export interface TxExecutionOptions {
  onPhase?: (phase: TxProgressPhase, signature?: string) => void;
  signal?: AbortSignal;
  pollIntervalMs?: number;
  timeoutMs?: number;
}

function throwIfAborted(signal: AbortSignal | undefined, message: string): void {
  if (signal?.aborted) {
    throw new Error(message);
  }
}

function raceWithAbort<T>(
  promise: Promise<T>,
  signal: AbortSignal | undefined,
  abortMessage: string
): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new Error(abortMessage));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new Error(abortMessage));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (val) => {
        signal.removeEventListener('abort', onAbort);
        resolve(val);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new Error('Stopped waiting for Devnet confirmation.'));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Stopped waiting for Devnet confirmation.'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function extractErrorLogs(err: unknown, connection: Connection): Promise<string[] | undefined> {
  const errObj = err as { logs?: string[]; getLogs?: (c: Connection) => Promise<string[]> } | null;
  if (Array.isArray(errObj?.logs)) return errObj.logs;
  if (typeof errObj?.getLogs === 'function') {
    try {
      return await errObj.getLogs(connection);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export async function sendAndConfirmTransactionFast(
  connection: Connection,
  wallet: Pick<AnchorCompatibleWallet, 'publicKey' | 'signTransaction'>,
  tx: Transaction,
  rpcUrl = DEFAULT_DEVNET_RPC,
  options?: TxExecutionOptions
): Promise<TxResult> {
  const signal = options?.signal;
  const pollIntervalMs = options?.pollIntervalMs ?? 1000;
  const timeoutMs = options?.timeoutMs ?? 45_000;

  throwIfAborted(
    signal,
    'Stopped waiting for wallet approval. Check your wallet extension and try again.'
  );

  options?.onPhase?.('signing');

  const { blockhash, lastValidBlockHeight } = await raceWithAbort(
    connection.getLatestBlockhash('confirmed'),
    signal,
    'Stopped waiting while preparing the transaction. Please try again.'
  );
  tx.recentBlockhash = blockhash;
  tx.lastValidBlockHeight = lastValidBlockHeight;
  tx.feePayer = wallet.publicKey;

  const signed = await raceWithAbort(
    wallet.signTransaction(tx),
    signal,
    'Stopped waiting for wallet approval. Check your wallet extension and try again.'
  );

  options?.onPhase?.('confirming');

  let signature: string;
  try {
    signature = await raceWithAbort(
      connection.sendRawTransaction(signed.serialize(), {
        preflightCommitment: 'confirmed',
        maxRetries: 3,
      }),
      signal,
      'Stopped waiting while sending the transaction.'
    );
  } catch (err) {
    const logs = await extractErrorLogs(err, connection);
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(mapAnchorErrorToFriendlyMessage({ message: msg, logs }));
  }

  options?.onPhase?.('confirming', signature);

  const startedAt = Date.now();
  let pollCount = 0;

  while (Date.now() - startedAt < timeoutMs) {
    throwIfAborted(
      signal,
      `Stopped waiting for Devnet confirmation. Transaction ${signature.slice(0, 8)}... may still settle — check Solana Devnet Explorer.`
    );

    const elapsed = Date.now() - startedAt;
    const statusRes = await connection.getSignatureStatuses([signature], {
      searchTransactionHistory: elapsed > 5000,
    });
    const status = statusRes.value[0];

    if (status) {
      if (status.err) {
        let logs: string[] | undefined;
        try {
          const txDetails = await connection.getTransaction(signature, {
            commitment: 'confirmed',
            maxSupportedTransactionVersion: 0,
          });
          logs = txDetails?.meta?.logMessages ?? undefined;
        } catch {
          // Ignore log fetch failure
        }
        throw new Error(
          mapAnchorErrorToFriendlyMessage({
            message: typeof status.err === 'string' ? status.err : JSON.stringify(status.err),
            logs,
          })
        );
      }

      if (status.confirmationStatus === 'confirmed' || status.confirmationStatus === 'finalized') {
        return wrapTxResult(signature, rpcUrl);
      }
    }

    pollCount += 1;
    if (pollCount % 8 === 0) {
      try {
        const currentHeight = await connection.getBlockHeight('confirmed');
        if (currentHeight > lastValidBlockHeight) {
          throw new Error(
            'Transaction expired before Solana Devnet confirmation. Please try again.'
          );
        }
      } catch (heightErr) {
        if (heightErr instanceof Error && heightErr.message.includes('expired')) {
          throw heightErr;
        }
      }
    }

    await sleepAbortable(pollIntervalMs, signal);
  }

  throw new Error(
    `Solana Devnet confirmation timed out after ${Math.round(timeoutMs / 1000)}s. Check transaction ${signature.slice(0, 8)}... on Devnet Explorer.`
  );
}

export async function initializeRegistry(
  wallet: AnchorCompatibleWallet,
  rpcUrl = DEFAULT_DEVNET_RPC,
  options?: TxExecutionOptions
): Promise<TxResult> {
  const { program, connection } = createSignedProgram(wallet, rpcUrl);
  const registry = deriveRegistryPda();
  try {
    const tx = await program.methods
      .initializeRegistry()
      .accounts({
        registry,
        authority: wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .transaction();
    return await sendAndConfirmTransactionFast(connection, wallet, tx, rpcUrl, options);
  } catch (err) {
    throw new Error(mapAnchorErrorToFriendlyMessage(err));
  }
}

export async function registerSelf(
  wallet: AnchorCompatibleWallet,
  role: 'Farmer' | 'Buyer',
  rpcUrl = DEFAULT_DEVNET_RPC,
  options?: TxExecutionOptions
): Promise<TxResult> {
  const { program, connection } = createSignedProgram(wallet, rpcUrl);
  const profile = deriveActorPda(wallet.publicKey);
  const anchorRole = role === 'Farmer' ? { farmer: {} } : { buyer: {} };
  try {
    const tx = await program.methods
      .registerSelf(anchorRole)
      .accounts({
        profile,
        signer: wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .transaction();
    return await sendAndConfirmTransactionFast(connection, wallet, tx, rpcUrl, options);
  } catch (err) {
    throw new Error(mapAnchorErrorToFriendlyMessage(err));
  }
}

export async function approveVerifier(
  wallet: AnchorCompatibleWallet,
  verifierWallet: PublicKey | string,
  rpcUrl = DEFAULT_DEVNET_RPC,
  options?: TxExecutionOptions
): Promise<TxResult> {
  const { program, connection } = createSignedProgram(wallet, rpcUrl);
  const verifierPk = typeof verifierWallet === 'string' ? new PublicKey(verifierWallet.trim()) : verifierWallet;
  const registry = deriveRegistryPda();
  const verifierProfile = deriveActorPda(verifierPk);
  try {
    const tx = await program.methods
      .approveVerifier(verifierPk)
      .accounts({
        registry,
        verifierProfile,
        authority: wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .transaction();
    return await sendAndConfirmTransactionFast(connection, wallet, tx, rpcUrl, options);
  } catch (err) {
    throw new Error(mapAnchorErrorToFriendlyMessage(err));
  }
}

export async function revokeVerifier(
  wallet: AnchorCompatibleWallet,
  verifierWallet: PublicKey | string,
  rpcUrl = DEFAULT_DEVNET_RPC,
  options?: TxExecutionOptions
): Promise<TxResult> {
  const { program, connection } = createSignedProgram(wallet, rpcUrl);
  const verifierPk = typeof verifierWallet === 'string' ? new PublicKey(verifierWallet.trim()) : verifierWallet;
  const registry = deriveRegistryPda();
  const verifierProfile = deriveActorPda(verifierPk);
  try {
    const tx = await program.methods
      .revokeVerifier()
      .accounts({
        registry,
        verifierProfile,
        authority: wallet.publicKey,
      })
      .transaction();
    return await sendAndConfirmTransactionFast(connection, wallet, tx, rpcUrl, options);
  } catch (err) {
    throw new Error(mapAnchorErrorToFriendlyMessage(err));
  }
}

export interface CreateBatchParams {
  batchId: number;
  cropType: CropTypeOption | string;
  priceSol: number;
  bagCount: number;
  bagWeightKg: number;
  harvestDateSec: number;
  location: string;
  gradeClaim: string;
  moistureNote: string;
  evidenceHex: string;
  evidenceType: EvidenceType;
}

export async function createBatch(
  wallet: AnchorCompatibleWallet,
  params: CreateBatchParams,
  rpcUrl = DEFAULT_DEVNET_RPC,
  options?: TxExecutionOptions
): Promise<TxResult & { batchPda: string }> {
  const { program, connection } = createSignedProgram(wallet, rpcUrl);
  const farmerProfile = deriveActorPda(wallet.publicKey);
  const batchPda = deriveBatchPda(wallet.publicKey, params.batchId);
  const priceLamports = solToLamports(params.priceSol);
  const evidenceHash = hexTo32Bytes(params.evidenceHex);
  const anchorEvidenceType = params.evidenceType === 'Pdf' ? { pdf: {} } : { photo: {} };

  try {
    const tx = await program.methods
      .createBatch(
        new BN(params.batchId),
        params.cropType.trim(),
        new BN(priceLamports),
        params.bagCount,
        params.bagWeightKg,
        new BN(params.harvestDateSec),
        params.location.trim(),
        params.gradeClaim.trim(),
        params.moistureNote.trim(),
        evidenceHash,
        anchorEvidenceType
      )
      .accounts({
        farmerProfile,
        batch: batchPda,
        farmer: wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .transaction();
    const res = await sendAndConfirmTransactionFast(connection, wallet, tx, rpcUrl, options);
    return { ...res, batchPda: batchPda.toBase58() };
  } catch (err) {
    throw new Error(mapAnchorErrorToFriendlyMessage(err));
  }
}

export interface AttestBatchParams {
  attestedGrade: string;
  attestedMoistureNote: string;
  evidenceHex: string;
  evidenceType: EvidenceType;
}

export async function attestBatch(
  wallet: AnchorCompatibleWallet,
  batchAddress: PublicKey | string,
  params: AttestBatchParams,
  rpcUrl = DEFAULT_DEVNET_RPC,
  options?: TxExecutionOptions
): Promise<TxResult> {
  const { program, connection } = createSignedProgram(wallet, rpcUrl);
  const verifierProfile = deriveActorPda(wallet.publicKey);
  const batchPk = typeof batchAddress === 'string' ? new PublicKey(batchAddress) : batchAddress;
  const evidenceHash = hexTo32Bytes(params.evidenceHex);
  const anchorEvidenceType = params.evidenceType === 'Pdf' ? { pdf: {} } : { photo: {} };

  try {
    const tx = await program.methods
      .attestBatch(
        params.attestedGrade.trim(),
        params.attestedMoistureNote.trim(),
        evidenceHash,
        anchorEvidenceType
      )
      .accounts({
        verifierProfile,
        batch: batchPk,
        verifier: wallet.publicKey,
      })
      .transaction();
    return await sendAndConfirmTransactionFast(connection, wallet, tx, rpcUrl, options);
  } catch (err) {
    throw new Error(mapAnchorErrorToFriendlyMessage(err));
  }
}

export interface FundEscrowParams {
  amountSol: number;
  deliveryDeadlineSec: number;
  acceptanceWindowSecs: number;
}

export async function fundEscrow(
  wallet: AnchorCompatibleWallet,
  batchAddress: PublicKey | string,
  params: FundEscrowParams,
  rpcUrl = DEFAULT_DEVNET_RPC,
  options?: TxExecutionOptions
): Promise<TxResult> {
  const { program, connection } = createSignedProgram(wallet, rpcUrl);
  const buyerProfile = deriveActorPda(wallet.publicKey);
  const batchPk = typeof batchAddress === 'string' ? new PublicKey(batchAddress) : batchAddress;
  const orderPk = deriveOrderPda(batchPk);
  const vaultPk = deriveVaultPda(orderPk);
  const amountLamports = solToLamports(params.amountSol);

  try {
    const tx = await program.methods
      .fundEscrow(
        new BN(amountLamports),
        new BN(params.deliveryDeadlineSec),
        new BN(params.acceptanceWindowSecs)
      )
      .accounts({
        buyerProfile,
        batch: batchPk,
        order: orderPk,
        vault: vaultPk,
        buyer: wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .transaction();
    return await sendAndConfirmTransactionFast(connection, wallet, tx, rpcUrl, options);
  } catch (err) {
    throw new Error(mapAnchorErrorToFriendlyMessage(err));
  }
}

export async function attestDelivery(
  wallet: AnchorCompatibleWallet,
  batchAddress: PublicKey | string,
  rpcUrl = DEFAULT_DEVNET_RPC,
  options?: TxExecutionOptions
): Promise<TxResult> {
  const { program, connection } = createSignedProgram(wallet, rpcUrl);
  const verifierProfile = deriveActorPda(wallet.publicKey);
  const batchPk = typeof batchAddress === 'string' ? new PublicKey(batchAddress) : batchAddress;
  const orderPk = deriveOrderPda(batchPk);

  try {
    const tx = await program.methods
      .attestDelivery()
      .accounts({
        verifierProfile,
        batch: batchPk,
        order: orderPk,
        verifier: wallet.publicKey,
      })
      .transaction();
    return await sendAndConfirmTransactionFast(connection, wallet, tx, rpcUrl, options);
  } catch (err) {
    throw new Error(mapAnchorErrorToFriendlyMessage(err));
  }
}

export async function acceptDelivery(
  wallet: AnchorCompatibleWallet,
  batchAddress: PublicKey | string,
  farmerWallet: PublicKey | string,
  rpcUrl = DEFAULT_DEVNET_RPC,
  options?: TxExecutionOptions
): Promise<TxResult> {
  const { program, connection } = createSignedProgram(wallet, rpcUrl);
  const batchPk = typeof batchAddress === 'string' ? new PublicKey(batchAddress) : batchAddress;
  const farmerPk = typeof farmerWallet === 'string' ? new PublicKey(farmerWallet) : farmerWallet;
  const orderPk = deriveOrderPda(batchPk);
  const vaultPk = deriveVaultPda(orderPk);

  try {
    const tx = await program.methods
      .acceptDelivery()
      .accounts({
        batch: batchPk,
        order: orderPk,
        vault: vaultPk,
        farmer: farmerPk,
        buyer: wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .transaction();
    return await sendAndConfirmTransactionFast(connection, wallet, tx, rpcUrl, options);
  } catch (err) {
    throw new Error(mapAnchorErrorToFriendlyMessage(err));
  }
}

export async function settleOrder(
  wallet: AnchorCompatibleWallet,
  batchAddress: PublicKey | string,
  farmerWallet: PublicKey | string,
  rpcUrl = DEFAULT_DEVNET_RPC,
  options?: TxExecutionOptions
): Promise<TxResult> {
  const { program, connection } = createSignedProgram(wallet, rpcUrl);
  const batchPk = typeof batchAddress === 'string' ? new PublicKey(batchAddress) : batchAddress;
  const farmerPk = typeof farmerWallet === 'string' ? new PublicKey(farmerWallet) : farmerWallet;
  const orderPk = deriveOrderPda(batchPk);
  const vaultPk = deriveVaultPda(orderPk);

  try {
    const tx = await program.methods
      .settleOrder()
      .accounts({
        batch: batchPk,
        order: orderPk,
        vault: vaultPk,
        farmer: farmerPk,
        caller: wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .transaction();
    return await sendAndConfirmTransactionFast(connection, wallet, tx, rpcUrl, options);
  } catch (err) {
    throw new Error(mapAnchorErrorToFriendlyMessage(err));
  }
}

export async function refundBuyer(
  wallet: AnchorCompatibleWallet,
  batchAddress: PublicKey | string,
  rpcUrl = DEFAULT_DEVNET_RPC,
  options?: TxExecutionOptions
): Promise<TxResult> {
  const { program, connection } = createSignedProgram(wallet, rpcUrl);
  const batchPk = typeof batchAddress === 'string' ? new PublicKey(batchAddress) : batchAddress;
  const orderPk = deriveOrderPda(batchPk);
  const vaultPk = deriveVaultPda(orderPk);

  try {
    const tx = await program.methods
      .refundBuyer()
      .accounts({
        batch: batchPk,
        order: orderPk,
        vault: vaultPk,
        buyer: wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .transaction();
    return await sendAndConfirmTransactionFast(connection, wallet, tx, rpcUrl, options);
  } catch (err) {
    throw new Error(mapAnchorErrorToFriendlyMessage(err));
  }
}

export async function raiseDispute(
  wallet: AnchorCompatibleWallet,
  batchAddress: PublicKey | string,
  rpcUrl = DEFAULT_DEVNET_RPC,
  options?: TxExecutionOptions
): Promise<TxResult> {
  const { program, connection } = createSignedProgram(wallet, rpcUrl);
  const batchPk = typeof batchAddress === 'string' ? new PublicKey(batchAddress) : batchAddress;
  const orderPk = deriveOrderPda(batchPk);

  try {
    const tx = await program.methods
      .raiseDispute()
      .accounts({
        order: orderPk,
        buyer: wallet.publicKey,
      })
      .transaction();
    return await sendAndConfirmTransactionFast(connection, wallet, tx, rpcUrl, options);
  } catch (err) {
    throw new Error(mapAnchorErrorToFriendlyMessage(err));
  }
}

export async function resolveDispute(
  wallet: AnchorCompatibleWallet,
  batchAddress: PublicKey | string,
  farmerWallet: PublicKey | string,
  buyerWallet: PublicKey | string,
  payFarmer: boolean,
  rpcUrl = DEFAULT_DEVNET_RPC,
  options?: TxExecutionOptions
): Promise<TxResult> {
  const { program, connection } = createSignedProgram(wallet, rpcUrl);
  const registry = deriveRegistryPda();
  const batchPk = typeof batchAddress === 'string' ? new PublicKey(batchAddress) : batchAddress;
  const farmerPk = typeof farmerWallet === 'string' ? new PublicKey(farmerWallet) : farmerWallet;
  const buyerPk = typeof buyerWallet === 'string' ? new PublicKey(buyerWallet) : buyerWallet;
  const orderPk = deriveOrderPda(batchPk);
  const vaultPk = deriveVaultPda(orderPk);

  try {
    const tx = await program.methods
      .resolveDispute(payFarmer)
      .accounts({
        registry,
        batch: batchPk,
        order: orderPk,
        vault: vaultPk,
        farmer: farmerPk,
        buyer: buyerPk,
        authority: wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .transaction();
    return await sendAndConfirmTransactionFast(connection, wallet, tx, rpcUrl, options);
  } catch (err) {
    throw new Error(mapAnchorErrorToFriendlyMessage(err));
  }
}
