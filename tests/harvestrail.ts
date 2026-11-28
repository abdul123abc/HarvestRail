import * as anchor from "@coral-xyz/anchor";
import { Program, BN } from "@coral-xyz/anchor";
import { Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram } from "@solana/web3.js";
import { expect } from "chai";
import crypto from "crypto";

describe("harvestrail", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.Harvestrail as Program<any>;

  // Note: initialize_registry enforces ADMIN_PUBKEY = 5KqCHB6oBEnvjzNmwbjqYELxyKQ69ddFVpNiaHhHYFnv.
  // Run these Anchor tests against devnet with your Phantom/CLI admin keypair, or adjust ADMIN_PUBKEY
  // when running purely localnet tests.
  const admin = (provider.wallet as anchor.Wallet).payer;
  const farmer = Keypair.generate();
  const buyer = Keypair.generate();
  const verifier = Keypair.generate();
  const attacker = Keypair.generate();

  const [registryPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("registry")],
    program.programId
  );

  const actorPda = (wallet: PublicKey) =>
    PublicKey.findProgramAddressSync(
      [Buffer.from("actor"), wallet.toBuffer()],
      program.programId
    )[0];

  const airdrop = async (pubkey: PublicKey, sol = 2) => {
    const sig = await provider.connection.requestAirdrop(pubkey, sol * LAMPORTS_PER_SOL);
    await provider.connection.confirmTransaction(sig);
  };

  before(async () => {
    await Promise.all([
      airdrop(farmer.publicKey, 2),
      airdrop(buyer.publicKey, 3),
      airdrop(verifier.publicKey, 1),
      airdrop(attacker.publicKey, 1),
    ]);
  });

  it("blocks non-admin initialize_registry and verifier self-registration", async () => {
    try {
      await program.methods
        .initializeRegistry()
        .accounts({
          registry: registryPda,
          authority: attacker.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([attacker])
        .rpc();
      expect.fail("Should have rejected non-admin initialize_registry");
    } catch (err: any) {
      expect(err.error.errorCode.code).to.equal("UnauthorizedAdmin");
    }

    await program.methods
      .initializeRegistry()
      .accounts({
        registry: registryPda,
        authority: admin.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    try {
      await program.methods
        .registerSelf({ verifier: {} })
        .accounts({
          profile: actorPda(attacker.publicKey),
          signer: attacker.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([attacker])
        .rpc();
      expect.fail("Should have blocked verifier self-registration");
    } catch (err: any) {
      expect(err.error.errorCode.code).to.equal("VerifierRequiresAdminApproval");
    }

    await program.methods
      .registerSelf({ farmer: {} })
      .accounts({
        profile: actorPda(farmer.publicKey),
        signer: farmer.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([farmer])
      .rpc();

    await program.methods
      .registerSelf({ buyer: {} })
      .accounts({
        profile: actorPda(buyer.publicKey),
        signer: buyer.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([buyer])
      .rpc();

    // Negative test: cannot convert existing Farmer into Verifier
    try {
      await program.methods
        .approveVerifier(farmer.publicKey)
        .accounts({
          registry: registryPda,
          verifierProfile: actorPda(farmer.publicKey),
          authority: admin.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
      expect.fail("Should have blocked converting Farmer into Verifier");
    } catch (err: any) {
      expect(err.error.errorCode.code).to.equal("CannotConvertActorRole");
    }

    await program.methods
      .approveVerifier(verifier.publicKey)
      .accounts({
        registry: registryPda,
        verifierProfile: actorPda(verifier.publicKey),
        authority: admin.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    const verifierAccount = await program.account.actorProfile.fetch(actorPda(verifier.publicKey));
    expect(verifierAccount.active).to.equal(true);
  });

  it("enforces asking price, window bounds, delivery separation, and full payout", async () => {
    const batchId = new BN(1);
    const [batchPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("batch"), farmer.publicKey.toBuffer(), batchId.toArrayLike(Buffer, "le", 8)],
      program.programId
    );
    const [orderPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("order"), batchPda.toBuffer()],
      program.programId
    );
    const [vaultPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("vault"), orderPda.toBuffer()],
      program.programId
    );

    const photoHash = Array.from(crypto.createHash("sha256").update("maize-photo-bytes").digest());
    const pdfHash = Array.from(crypto.createHash("sha256").update("inspection-pdf-bytes").digest());
    const now = Math.floor(Date.now() / 1000);
    const askingLamports = new BN(0.5 * LAMPORTS_PER_SOL);

    await program.methods
      .createBatch(
        batchId,
        "Maize",
        askingLamports,
        20,
        50,
        new BN(now - 86400),
        "Kaduna, Nigeria",
        "Grade A Yellow Maize",
        "12.5% moisture sun-dried",
        photoHash,
        { photo: {} }
      )
      .accounts({
        farmerProfile: actorPda(farmer.publicKey),
        batch: batchPda,
        farmer: farmer.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([farmer])
      .rpc();

    await program.methods
      .attestBatch("Grade A Verified", "12.3% moisture meter check", pdfHash, { pdf: {} })
      .accounts({
        verifierProfile: actorPda(verifier.publicKey),
        batch: batchPda,
        verifier: verifier.publicKey,
      })
      .signers([verifier])
      .rpc();

    // Negative test: reject escrow below asking price
    try {
      await program.methods
        .fundEscrow(new BN(0.2 * LAMPORTS_PER_SOL), new BN(now + 86400), new BN(3600))
        .accounts({
          buyerProfile: actorPda(buyer.publicKey),
          batch: batchPda,
          order: orderPda,
          vault: vaultPda,
          buyer: buyer.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([buyer])
        .rpc();
      expect.fail("Should have rejected PriceBelowAsking");
    } catch (err: any) {
      expect(err.error.errorCode.code).to.equal("PriceBelowAsking");
    }

    // Negative test: reject window < 30s
    try {
      await program.methods
        .fundEscrow(askingLamports, new BN(now + 86400), new BN(10))
        .accounts({
          buyerProfile: actorPda(buyer.publicKey),
          batch: batchPda,
          order: orderPda,
          vault: vaultPda,
          buyer: buyer.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([buyer])
        .rpc();
      expect.fail("Should have rejected InvalidAcceptanceWindow");
    } catch (err: any) {
      expect(err.error.errorCode.code).to.equal("InvalidAcceptanceWindow");
    }

    await program.methods
      .fundEscrow(askingLamports, new BN(now + 86400), new BN(3600))
      .accounts({
        buyerProfile: actorPda(buyer.publicKey),
        batch: batchPda,
        order: orderPda,
        vault: vaultPda,
        buyer: buyer.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([buyer])
      .rpc();

    await program.methods
      .attestDelivery()
      .accounts({
        verifierProfile: actorPda(verifier.publicKey),
        batch: batchPda,
        order: orderPda,
        verifier: verifier.publicKey,
      })
      .signers([verifier])
      .rpc();

    const beforeBal = await provider.connection.getBalance(farmer.publicKey);
    await program.methods
      .acceptDelivery()
      .accounts({
        batch: batchPda,
        order: orderPda,
        vault: vaultPda,
        farmer: farmer.publicKey,
        buyer: buyer.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([buyer])
      .rpc();
    const afterBal = await provider.connection.getBalance(farmer.publicKey);

    expect(afterBal - beforeBal).to.equal(askingLamports.toNumber());
  });
});
