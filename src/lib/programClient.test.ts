import test from 'node:test';
import assert from 'node:assert/strict';
import BN from 'bn.js';
import { Keypair, PublicKey, SystemProgram } from '@solana/web3.js';
import { sha256Hex } from './crypto';
import { createPracticeState } from './practiceMode';
import {
  CROP_TYPES,
  IDL_STATUS,
  PROGRAM_ID,
  createReadonlyProgram,
  deriveActorPda,
  deriveBatchPda,
  deriveOrderPda,
  deriveRegistryPda,
  deriveVaultPda,
  hexTo32Bytes,
  lamportsToSol,
  mapAnchorErrorToFriendlyMessage,
  solToLamports,
  u64ToLeBytes,
} from './programClient';

test('IDL is valid and loads into Anchor Program with all 13 instructions', () => {
  assert.equal(IDL_STATUS.valid, true);
  const { program } = createReadonlyProgram();
  assert.equal(program.programId.toBase58(), '9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW');

  const expectedMethods = [
    'initializeRegistry',
    'registerSelf',
    'approveVerifier',
    'revokeVerifier',
    'createBatch',
    'attestBatch',
    'fundEscrow',
    'attestDelivery',
    'acceptDelivery',
    'settleOrder',
    'refundBuyer',
    'raiseDispute',
    'resolveDispute',
  ];
  for (const name of expectedMethods) {
    assert.ok(typeof program.methods[name] === 'function', `Missing method ${name}`);
  }
});

test('PDA derivation matches exact on-chain seeds', () => {
  const farmer = Keypair.generate().publicKey;
  const batchId = 42;

  const [expectedRegistry] = PublicKey.findProgramAddressSync(
    [Buffer.from('registry')],
    PROGRAM_ID
  );
  assert.equal(deriveRegistryPda().toBase58(), expectedRegistry.toBase58());

  const [expectedActor] = PublicKey.findProgramAddressSync(
    [Buffer.from('actor'), farmer.toBuffer()],
    PROGRAM_ID
  );
  assert.equal(deriveActorPda(farmer).toBase58(), expectedActor.toBase58());

  const [expectedBatch] = PublicKey.findProgramAddressSync(
    [Buffer.from('batch'), farmer.toBuffer(), Buffer.from(u64ToLeBytes(batchId))],
    PROGRAM_ID
  );
  assert.equal(deriveBatchPda(farmer, batchId).toBase58(), expectedBatch.toBase58());

  const [expectedOrder] = PublicKey.findProgramAddressSync(
    [Buffer.from('order'), expectedBatch.toBuffer()],
    PROGRAM_ID
  );
  assert.equal(deriveOrderPda(expectedBatch).toBase58(), expectedOrder.toBase58());

  const [expectedVault] = PublicKey.findProgramAddressSync(
    [Buffer.from('vault'), expectedOrder.toBuffer()],
    PROGRAM_ID
  );
  assert.equal(deriveVaultPda(expectedOrder).toBase58(), expectedVault.toBase58());
});

test('Anchor instructions serialize cleanly against deployed IDL', async () => {
  const { program } = createReadonlyProgram();
  const farmer = Keypair.generate().publicKey;
  const buyer = Keypair.generate().publicKey;
  const verifier = Keypair.generate().publicKey;
  const authority = Keypair.generate().publicKey;

  const registry = deriveRegistryPda();
  const farmerProfile = deriveActorPda(farmer);
  const buyerProfile = deriveActorPda(buyer);
  const verifierProfile = deriveActorPda(verifier);
  const batch = deriveBatchPda(farmer, 1001);
  const order = deriveOrderPda(batch);
  const vault = deriveVaultPda(order);
  const digest = hexTo32Bytes(await sha256Hex('sample-crop-photo'));

  const ixList = await Promise.all([
    program.methods
      .initializeRegistry()
      .accounts({ registry, authority, systemProgram: SystemProgram.programId })
      .instruction(),
    program.methods
      .registerSelf({ farmer: {} })
      .accounts({ profile: farmerProfile, signer: farmer, systemProgram: SystemProgram.programId })
      .instruction(),
    program.methods
      .approveVerifier(verifier)
      .accounts({
        registry,
        verifierProfile,
        authority,
        systemProgram: SystemProgram.programId,
      })
      .instruction(),
    program.methods
      .revokeVerifier()
      .accounts({ registry, verifierProfile, authority })
      .instruction(),
    program.methods
      .createBatch(
        new BN(1001),
        CROP_TYPES[0],
        new BN(solToLamports(0.05)),
        40,
        50,
        new BN(1_700_000_000),
        'Greenfield Valley',
        'Grade A',
        '12.4%',
        digest,
        { photo: {} }
      )
      .accounts({ farmerProfile, batch, farmer, systemProgram: SystemProgram.programId })
      .instruction(),
    program.methods
      .attestBatch('Grade A Confirmed', '12.2%', digest, { pdf: {} })
      .accounts({ verifierProfile, batch, verifier })
      .instruction(),
    program.methods
      .fundEscrow(
        new BN(solToLamports(0.05)),
        new BN(1_700_100_000),
        new BN(30)
      )
      .accounts({
        buyerProfile,
        batch,
        order,
        vault,
        buyer,
        systemProgram: SystemProgram.programId,
      })
      .instruction(),
    program.methods
      .attestDelivery()
      .accounts({ verifierProfile, batch, order, verifier })
      .instruction(),
    program.methods
      .acceptDelivery()
      .accounts({ batch, order, vault, farmer, buyer, systemProgram: SystemProgram.programId })
      .instruction(),
    program.methods
      .settleOrder()
      .accounts({
        batch,
        order,
        vault,
        farmer,
        caller: farmer,
        systemProgram: SystemProgram.programId,
      })
      .instruction(),
    program.methods
      .refundBuyer()
      .accounts({ batch, order, vault, buyer, systemProgram: SystemProgram.programId })
      .instruction(),
    program.methods.raiseDispute().accounts({ order, buyer }).instruction(),
    program.methods
      .resolveDispute(true)
      .accounts({
        registry,
        batch,
        order,
        vault,
        farmer,
        buyer,
        authority,
        systemProgram: SystemProgram.programId,
      })
      .instruction(),
  ]);

  assert.equal(ixList.length, 13);
  for (const ix of ixList) {
    assert.equal(ix.programId.toBase58(), PROGRAM_ID.toBase58());
    assert.ok(ix.data.length >= 8);
  }
});

test('error mapper translates Anchor error codes and names into plain language without jargon', () => {
  const errCode6013 = { error: { errorCode: { number: 6013, code: 'PriceBelowAsking' } } };
  const msg6013 = mapAnchorErrorToFriendlyMessage(errCode6013);
  assert.match(msg6013, /asking price/i);
  assert.doesNotMatch(msg6013, /lamports|PDA/i);

  const errLog = new Error('AnchorError occurred. Error Number: 6017. VerifierCannotBeParty');
  const msg6017 = mapAnchorErrorToFriendlyMessage(errLog);
  assert.match(msg6017, /inspector/i);

  const rejected = new Error('User rejected the request.');
  assert.match(mapAnchorErrorToFriendlyMessage(rejected), /cancelled/i);
});

test('SOL/lamports helpers and practice state use fictional names cleanly', async () => {
  assert.equal(solToLamports(0.05), 50_000_000);
  assert.equal(lamportsToSol(50_000_000), 0.05);

  const practice = await createPracticeState(1_700_000_000);
  assert.equal(practice.snapshot.batches.length, 5);
  assert.equal(practice.nextBatchId, 106);
  assert.deepEqual(
    practice.snapshot.batches.map((b) => b.cropType),
    ['Maize', 'Rice', 'Cassava', 'Tomato', 'Other']
  );
  assert.deepEqual(
    practice.snapshot.batches.map((b) => b.stage),
    ['Verified', 'Created', 'EscrowFunded', 'DeliveryAttested', 'Paid']
  );
  assert.equal(practice.snapshot.batches[0].totalWeightKg, 2000);
  assert.equal(Object.keys(practice.snapshot.orders).length, 3);
});
