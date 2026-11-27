import test from 'node:test';
import assert from 'node:assert/strict';
import { Keypair, PublicKey } from '@solana/web3.js';
import { sha256Hex } from './crypto';
import {
  SEEDED_WALLETS,
  acceptDelivery,
  approveVerifier,
  attestBatch,
  attestDelivery,
  computeMetrics,
  createBatch,
  createInitialState,
  filterBatches,
  fundEscrow,
  registerSelf,
  revokeVerifier,
  settleOrder,
} from './protocol';
import { serializeKeypair } from './solanaKeys';
import { LAMPORTS_PER_SOL } from './solanaRpc';

const OFFLINE_OPTS = { skipNetworkFetch: true, broadcastToDevnet: false };

test('blocks verifier self-registration and allows farmer/buyer registration with real Ed25519 signatures', async () => {
  const state = await createInitialState(1_700_000_000);
  const attacker = Keypair.generate();
  await assert.rejects(
    () =>
      registerSelf(
        state,
        attacker.publicKey.toBase58(),
        'Fake Inspector',
        'Verifier',
        1_700_000_005,
        serializeKeypair(attacker),
        OFFLINE_OPTS
      ),
    (err: Error & { code?: string }) => err.code === 'VerifierRequiresAdminApproval'
  );

  const newFarmer = Keypair.generate();
  const farmerPubkey = newFarmer.publicKey.toBase58();
  const next = await registerSelf(
    state,
    farmerPubkey,
    'Ibrahim Danjuma',
    'Farmer',
    1_700_000_010,
    serializeKeypair(newFarmer),
    OFFLINE_OPTS
  );
  assert.equal(next.actors[farmerPubkey].role, 'Farmer');
  assert.equal(next.actors[farmerPubkey].active, true);
  assert.equal(next.transactions[0].verifiedEd25519, true);
  assert.equal(next.transactions[0].onChainDevnet, false);
  assert.ok(next.transactions[0].signature.length >= 80);
});

test('full lifecycle produces verified Ed25519 signatures and real PDAs', async () => {
  const t0 = 1_700_000_000;
  let state = await createInitialState(t0);
  const photoHash = await sha256Hex('test-maize-photo');
  const pdfHash = await sha256Hex('test-inspection-pdf');

  // Verify PDAs are valid Solana PublicKeys
  assert.doesNotThrow(() => new PublicKey(state.registry.pda));
  assert.doesNotThrow(() => new PublicKey(state.batches[0].pda));

  state = await createBatch(
    state,
    SEEDED_WALLETS.FARMER_MUSA,
    {
      bagCount: 20,
      bagWeightKg: 50,
      harvestDate: t0 - 3600,
      location: 'Kafanchan, Nigeria',
      grade: 'Grade A Yellow Maize',
      moistureNote: '12.5% sun-dried',
      evidenceHash: photoHash,
      evidenceType: 'Photo',
      evidenceLabel: 'kafanchan_photo.jpg',
    },
    t0 + 10,
    OFFLINE_OPTS
  );

  const createdBatch = state.batches[0];
  assert.equal(createdBatch.totalWeightKg, 1000);
  assert.equal(createdBatch.stage, 'Created');
  assert.equal(state.transactions[0].verifiedEd25519, true);

  state = await attestBatch(
    state,
    SEEDED_WALLETS.VERIFIER_AMINA,
    createdBatch.pda,
    {
      attestedGrade: 'Grade A Verified',
      attestedMoistureNote: '12.3% digital meter',
      evidenceHash: pdfHash,
      evidenceType: 'Pdf',
      evidenceLabel: 'inspection.pdf',
    },
    t0 + 20,
    OFFLINE_OPTS
  );
  assert.equal(state.batches[0].stage, 'Verified');
  assert.equal(state.transactions[0].verifiedEd25519, true);

  const buyerBefore = state.actors[SEEDED_WALLETS.BUYER_KANO].balanceLamports;
  const farmerBefore = state.actors[SEEDED_WALLETS.FARMER_MUSA].balanceLamports;

  state = await fundEscrow(
    state,
    SEEDED_WALLETS.BUYER_KANO,
    createdBatch.pda,
    0.5,
    t0 + 86400,
    300,
    t0 + 30,
    OFFLINE_OPTS
  );
  assert.equal(state.batches[0].stage, 'EscrowFunded');
  assert.equal(
    buyerBefore - state.actors[SEEDED_WALLETS.BUYER_KANO].balanceLamports,
    0.5 * LAMPORTS_PER_SOL
  );
  assert.equal(state.transactions[0].verifiedEd25519, true);

  const attacker = Keypair.generate().publicKey.toBase58();
  await assert.rejects(
    () =>
      acceptDelivery(
        state,
        SEEDED_WALLETS.BUYER_KANO,
        createdBatch.pda,
        attacker,
        t0 + 40,
        OFFLINE_OPTS
      ),
    (err: Error & { code?: string }) => err.code === 'InvalidFarmerPayout'
  );

  state = await attestDelivery(
    state,
    SEEDED_WALLETS.VERIFIER_AMINA,
    createdBatch.pda,
    t0 + 50,
    OFFLINE_OPTS
  );
  assert.equal(state.batches[0].stage, 'DeliveryAttested');
  assert.equal(state.transactions[0].verifiedEd25519, true);

  state = await acceptDelivery(
    state,
    SEEDED_WALLETS.BUYER_KANO,
    createdBatch.pda,
    undefined,
    t0 + 60,
    OFFLINE_OPTS
  );
  assert.equal(state.batches[0].stage, 'Paid');
  assert.equal(state.transactions[0].verifiedEd25519, true);
  assert.equal(
    state.actors[SEEDED_WALLETS.FARMER_MUSA].balanceLamports - farmerBefore,
    0.5 * LAMPORTS_PER_SOL
  );
});

test('verifier revocation blocks new attestations while preserving history, and settleOrder enforces acceptance window', async () => {
  const t0 = 1_700_000_000;
  let state = await createInitialState(t0);

  const batch1040 = state.batches.find((b) => b.batchId === 1040)!;
  state = await attestDelivery(
    state,
    SEEDED_WALLETS.VERIFIER_AMINA,
    batch1040.pda,
    t0 + 100,
    OFFLINE_OPTS
  );

  await assert.rejects(
    () => settleOrder(state, SEEDED_WALLETS.BUYER_LAGOS, batch1040.pda, t0 + 250, OFFLINE_OPTS),
    (err: Error & { code?: string }) => err.code === 'AcceptanceWindowActive'
  );

  state = await revokeVerifier(
    state,
    SEEDED_WALLETS.ADMIN,
    SEEDED_WALLETS.VERIFIER_AMINA,
    t0 + 260,
    OFFLINE_OPTS
  );
  assert.equal(state.actors[SEEDED_WALLETS.VERIFIER_AMINA].active, false);

  const photoHash = await sha256Hex('batch-photo');
  state = await createBatch(
    state,
    SEEDED_WALLETS.FARMER_MUSA,
    {
      bagCount: 10,
      bagWeightKg: 50,
      harvestDate: t0,
      location: 'Jos, Nigeria',
      grade: 'Grade A',
      moistureNote: '12%',
      evidenceHash: photoHash,
      evidenceType: 'Photo',
      evidenceLabel: 'jos.jpg',
    },
    t0 + 270,
    OFFLINE_OPTS
  );
  const newBatch = state.batches[0];
  await assert.rejects(
    () =>
      attestBatch(
        state,
        SEEDED_WALLETS.VERIFIER_AMINA,
        newBatch.pda,
        {
          attestedGrade: 'Grade A',
          attestedMoistureNote: '12%',
          evidenceHash: photoHash,
          evidenceType: 'Pdf',
          evidenceLabel: 'jos.pdf',
        },
        t0 + 280,
        OFFLINE_OPTS
      ),
    (err: Error & { code?: string }) => err.code === 'UnauthorizedVerifier'
  );

  state = await approveVerifier(
    state,
    SEEDED_WALLETS.ADMIN,
    SEEDED_WALLETS.VERIFIER_AMINA,
    'Dr. Amina Bello (NAERLS)',
    t0 + 290,
    OFFLINE_OPTS
  );
  assert.equal(state.actors[SEEDED_WALLETS.VERIFIER_AMINA].active, true);

  const farmerBefore = state.actors[SEEDED_WALLETS.FARMER_MUSA].balanceLamports;
  state = await settleOrder(
    state,
    SEEDED_WALLETS.BUYER_LAGOS,
    batch1040.pda,
    t0 + 405,
    OFFLINE_OPTS
  );
  assert.equal(state.batches.find((b) => b.batchId === 1040)!.stage, 'Paid');
  assert.equal(state.transactions[0].verifiedEd25519, true);
  assert.equal(
    state.actors[SEEDED_WALLETS.FARMER_MUSA].balanceLamports - farmerBefore,
    0.85 * LAMPORTS_PER_SOL
  );
});

test('dashboard metrics and batch filtering behave deterministically', async () => {
  const state = await createInitialState(1_700_000_000);
  const metrics = computeMetrics(state);
  assert.equal(metrics.totalMaizeKg, 4750);
  assert.equal(metrics.verifiedBatches, 3);
  assert.equal(metrics.lockedEscrowSol, 0.85);
  assert.equal(metrics.settledPayoutSol, 1.1);

  assert.equal(filterBatches(state.batches, 'Verified', '').length, 1);
  assert.equal(filterBatches(state.batches, 'All', 'Zaria').length, 1);
  assert.equal(filterBatches(state.batches, 'All', '1039').length, 1);
});
