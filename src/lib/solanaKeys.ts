import { Buffer } from 'buffer';
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import { base58Encode } from './crypto';
import { DEFAULT_DEVNET_RPC, DEFAULT_PROGRAM_ID, detectBrowserWallet } from './solanaRpc';

if (typeof globalThis.Buffer === 'undefined') {
  (globalThis as unknown as { Buffer: typeof Buffer }).Buffer = Buffer;
}

export const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');

export interface RealSignedTxResult {
  signature: string;
  verifiedEd25519: boolean;
  onChainDevnet: boolean;
  blockhash: string;
  errorIfBroadcastSkipped?: string;
}

/**
 * Derives a real curve-checked Solana Program Derived Address (PDA)
 * matching the seeds in programs/harvestrail/src/lib.rs.
 */
export function findRealPda(
  programIdStr: string,
  seeds: (string | PublicKey | Uint8Array)[]
): string {
  const programId = new PublicKey(programIdStr || DEFAULT_PROGRAM_ID);
  const buffers = seeds.map((s) => {
    if (typeof s === 'string') return Buffer.from(s, 'utf8');
    if (s instanceof PublicKey) return s.toBuffer();
    return Buffer.from(s);
  });
  const [pda] = PublicKey.findProgramAddressSync(buffers, programId);
  return pda.toBase58();
}

export function u64ToLeBytes(val: number): Uint8Array {
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setBigUint64(0, BigInt(val), true);
  return new Uint8Array(buf);
}

/**
 * Builds deterministic-yet-real Ed25519 Keypairs for demo roles (or random for new wallets)
 * so every public key and transaction signature is a valid Ed25519 cryptographic keypair.
 */
export function keypairFromLabelSeed(label: string): Keypair {
  // 32-byte deterministic seed via simple FNV/SHA-like expansion for synchronous init,
  // or stored random secret keys in localStorage.
  const seed = new Uint8Array(32);
  let h1 = 0x811c9dc5;
  for (let i = 0; i < 32; i++) {
    const ch = label.charCodeAt(i % label.length);
    h1 ^= ch + i * 31;
    h1 = Math.imul(h1, 0x01000193);
    seed[i] = (h1 >>> ((i % 4) * 8)) & 0xff;
  }
  return Keypair.fromSeed(seed);
}

export function serializeKeypair(kp: Keypair): string {
  return JSON.stringify(Array.from(kp.secretKey));
}

export function deserializeKeypair(json: string): Keypair {
  const arr = JSON.parse(json) as number[];
  return Keypair.fromSecretKey(Uint8Array.from(arr));
}

/**
 * Builds a real Solana Transaction (with SPL Memo + optional SystemProgram.transfer),
 * signs it with a real Ed25519 Keypair (or connected Phantom/Solflare wallet),
 * verifies the Ed25519 signature, and optionally broadcasts to Solana Devnet.
 */
export async function signAndOptionallyBroadcastTx(params: {
  signerKeypair?: Keypair;
  signerPubkeyStr: string;
  instructionName: string;
  memoPayload: Record<string, unknown>;
  transfer?: {
    fromPubkey: string;
    toPubkey: string;
    lamports: number;
    fromKeypair?: Keypair;
  };
  broadcastToDevnet: boolean;
  rpcUrl?: string;
}): Promise<RealSignedTxResult> {
  const rpcUrl = params.rpcUrl || DEFAULT_DEVNET_RPC;
  const payer = new PublicKey(params.signerPubkeyStr);

  const tx = new Transaction();
  const memoText = JSON.stringify({
    app: 'HarvestRail',
    ix: params.instructionName,
    ...params.memoPayload,
  });

  tx.add(
    new TransactionInstruction({
      keys: [{ pubkey: payer, isSigner: true, isWritable: false }],
      programId: MEMO_PROGRAM_ID,
      data: Buffer.from(memoText, 'utf8'),
    })
  );

  if (params.transfer && params.transfer.lamports > 0) {
    tx.add(
      SystemProgram.transfer({
        fromPubkey: new PublicKey(params.transfer.fromPubkey),
        toPubkey: new PublicKey(params.transfer.toPubkey),
        lamports: params.transfer.lamports,
      })
    );
  }

  tx.feePayer = payer;

  // Only connect to RPC and fetch a live blockhash when broadcasting to Devnet
  let blockhash = '11111111111111111111111111111111';
  let lastValidBlockHeight: number | undefined;
  let conn: Connection | null = null;
  if (params.broadcastToDevnet) {
    conn = new Connection(rpcUrl, 'confirmed');
    try {
      const latest = await conn.getLatestBlockhash('confirmed');
      blockhash = latest.blockhash;
      lastValidBlockHeight = latest.lastValidBlockHeight;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(
        `Could not fetch recent blockhash from ${rpcUrl} (${msg}). Switch to Local Ed25519 mode or verify your RPC endpoint.`
      );
    }
  }
  tx.recentBlockhash = blockhash;

  // Path A: Connected browser wallet (Phantom / Solflare) if no local keypair & broadcast requested
  if (!params.signerKeypair) {
    const detected = detectBrowserWallet();
    if (detected.provider && params.broadcastToDevnet && conn) {
      const providerAny = detected.provider as unknown as {
        signAndSendTransaction?: (t: Transaction) => Promise<{ signature: string }>;
        signTransaction?: (t: Transaction) => Promise<Transaction>;
      };
      if (providerAny.signAndSendTransaction) {
        const res = await providerAny.signAndSendTransaction(tx);
        if (lastValidBlockHeight !== undefined) {
          await conn.confirmTransaction(
            { signature: res.signature, blockhash, lastValidBlockHeight },
            'confirmed'
          );
        }
        return {
          signature: res.signature,
          verifiedEd25519: true,
          onChainDevnet: true,
          blockhash,
        };
      }
    }
    throw new Error(
      'No signing keypair available for this wallet. Switch to a local Ed25519 actor wallet or connect Phantom/Solflare in Live Devnet mode.'
    );
  }

  // Path B: Real Ed25519 Keypair signing via @solana/web3.js
  const signers: Keypair[] = [params.signerKeypair];
  if (
    params.transfer?.fromKeypair &&
    !params.transfer.fromKeypair.publicKey.equals(params.signerKeypair.publicKey)
  ) {
    signers.push(params.transfer.fromKeypair);
  }

  tx.sign(...signers);
  const verifiedEd25519 = tx.verifySignatures();
  const rawSig = tx.signature;
  if (!rawSig) {
    throw new Error('Failed to generate Ed25519 transaction signature.');
  }
  const signature = base58Encode(new Uint8Array(rawSig));

  if (!params.broadcastToDevnet || !conn) {
    return {
      signature,
      verifiedEd25519,
      onChainDevnet: false,
      blockhash,
    };
  }

  // Broadcast real signed transaction to Solana Devnet
  try {
    const rawTx = tx.serialize();
    const sentSig = await conn.sendRawTransaction(rawTx, {
      skipPreflight: false,
      preflightCommitment: 'confirmed',
    });
    if (lastValidBlockHeight !== undefined) {
      await conn.confirmTransaction(
        { signature: sentSig, blockhash, lastValidBlockHeight },
        'confirmed'
      );
    }
    return {
      signature: sentSig,
      verifiedEd25519: true,
      onChainDevnet: true,
      blockhash,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Solana Devnet broadcast failed (${msg}). Fund ${params.signerPubkeyStr} on https://faucet.solana.com or switch to Local Ed25519 mode.`
    );
  }
}
