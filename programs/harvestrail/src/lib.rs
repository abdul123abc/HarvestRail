use anchor_lang::prelude::*;
use anchor_lang::system_program;

declare_id!("9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW");

/// Registry Admin wallet allowed to call `initialize_registry`: 5KqCHB6oBEnvjzNmwbjqYELxyKQ69ddFVpNiaHhHYFnv
const ADMIN_PUBKEY_BYTES: [u8; 32] = [
    64, 65, 178, 39, 241, 209, 83, 16, 123, 149, 198, 68, 4, 49, 1, 220, 125, 46, 25, 169, 56, 179,
    244, 157, 137, 19, 1, 202, 222, 111, 68, 183,
];

const MIN_ESCROW_LAMPORTS: u64 = 1_000_000; // 0.001 SOL
/// Demo-friendly minimum acceptance window (30s). Production deployments should enforce 24-72 hours.
const MIN_WINDOW_SECS: i64 = 30;
const MAX_WINDOW_SECS: i64 = 30 * 24 * 60 * 60; // 30 days
const MAX_DEADLINE_HORIZON_SECS: i64 = 90 * 24 * 60 * 60; // 90 days

#[program]
pub mod harvestrail {
    use super::*;

    /// Locked registry initializer: only ADMIN_PUBKEY_BYTES can initialize once.
    pub fn initialize_registry(ctx: Context<InitializeRegistry>) -> Result<()> {
        require!(
            ctx.accounts.authority.key().to_bytes() == ADMIN_PUBKEY_BYTES,
            HarvestError::UnauthorizedAdmin
        );

        let registry = &mut ctx.accounts.registry;
        registry.authority = ctx.accounts.authority.key();
        registry.bump = ctx.bumps.registry;
        Ok(())
    }

    /// Farmers and Buyers self-register. Verifiers CANNOT self-register.
    pub fn register_self(ctx: Context<RegisterSelf>, role: ActorRole) -> Result<()> {
        require!(
            role == ActorRole::Farmer || role == ActorRole::Buyer,
            HarvestError::VerifierRequiresAdminApproval
        );

        let clock = Clock::get()?;
        let profile = &mut ctx.accounts.profile;
        profile.wallet = ctx.accounts.signer.key();
        profile.role = role;
        profile.active = true;
        profile.approver = ctx.accounts.signer.key();
        profile.registered_at = clock.unix_timestamp;
        profile.bump = ctx.bumps.profile;

        emit!(ActorRegistered {
            wallet: profile.wallet,
            role,
            active: true,
            timestamp: clock.unix_timestamp,
        });
        Ok(())
    }

    /// Registry authority approves or re-activates a verifier profile.
    /// Existing Farmers or Buyers cannot be converted into Verifiers.
    pub fn approve_verifier(
        ctx: Context<ManageVerifier>,
        verifier_wallet: Pubkey,
    ) -> Result<()> {
        let clock = Clock::get()?;
        let profile = &mut ctx.accounts.verifier_profile;

        if profile.registered_at != 0 {
            require!(
                profile.role == ActorRole::Verifier,
                HarvestError::CannotConvertActorRole
            );
        } else {
            profile.registered_at = clock.unix_timestamp;
        }

        profile.wallet = verifier_wallet;
        profile.role = ActorRole::Verifier;
        profile.active = true;
        profile.approver = ctx.accounts.authority.key();
        profile.bump = ctx.bumps.verifier_profile;

        emit!(VerifierStatusChanged {
            wallet: verifier_wallet,
            active: true,
            authority: ctx.accounts.authority.key(),
            timestamp: clock.unix_timestamp,
        });
        Ok(())
    }

    /// Registry authority revokes a verifier. Historical attestations stay intact on-chain.
    pub fn revoke_verifier(ctx: Context<RevokeVerifier>) -> Result<()> {
        let clock = Clock::get()?;
        let profile = &mut ctx.accounts.verifier_profile;
        require!(
            profile.role == ActorRole::Verifier,
            HarvestError::NotAVerifier
        );
        profile.active = false;

        emit!(VerifierStatusChanged {
            wallet: profile.wallet,
            active: false,
            authority: ctx.accounts.authority.key(),
            timestamp: clock.unix_timestamp,
        });
        Ok(())
    }

    /// Farmer/cooperative creates a crop batch passport with crop type, asking price,
    /// canonical kg math, and local SHA-256 evidence fingerprint.
    pub fn create_batch(
        ctx: Context<CreateBatch>,
        batch_id: u64,
        crop_type: String,
        price_lamports: u64,
        bag_count: u32,
        bag_weight_kg: u32,
        harvest_date: i64,
        location: String,
        grade_claim: String,
        moisture_note: String,
        evidence_hash: [u8; 32],
        evidence_type: EvidenceType,
    ) -> Result<()> {
        let farmer_profile = &ctx.accounts.farmer_profile;
        require!(
            farmer_profile.role == ActorRole::Farmer && farmer_profile.active,
            HarvestError::UnauthorizedFarmer
        );
        require!(
            !crop_type.trim().is_empty() && crop_type.len() <= 16,
            HarvestError::InvalidStringField
        );
        require!(
            price_lamports >= MIN_ESCROW_LAMPORTS,
            HarvestError::EscrowAmountTooSmall
        );
        require!(
            bag_count > 0 && bag_weight_kg > 0,
            HarvestError::InvalidQuantity
        );
        require!(
            !location.trim().is_empty() && location.len() <= 64,
            HarvestError::InvalidStringField
        );
        require!(
            !grade_claim.trim().is_empty() && grade_claim.len() <= 32,
            HarvestError::InvalidStringField
        );
        require!(moisture_note.len() <= 64, HarvestError::InvalidStringField);

        let total_weight_kg = (bag_count as u64)
            .checked_mul(bag_weight_kg as u64)
            .ok_or(HarvestError::MathOverflow)?;

        let clock = Clock::get()?;
        let batch = &mut ctx.accounts.batch;
        batch.batch_id = batch_id;
        batch.farmer = ctx.accounts.farmer.key();
        batch.crop_type = crop_type;
        batch.price_lamports = price_lamports;
        batch.bag_count = bag_count;
        batch.bag_weight_kg = bag_weight_kg;
        batch.total_weight_kg = total_weight_kg;
        batch.harvest_date = harvest_date;
        batch.location = location;
        batch.grade = grade_claim;
        batch.moisture_note = moisture_note;
        batch.farmer_evidence_hash = evidence_hash;
        batch.farmer_evidence_type = evidence_type;
        batch.farmer_evidence_at = clock.unix_timestamp;
        batch.verifier = None;
        batch.attested_grade = String::new();
        batch.attested_moisture_note = String::new();
        batch.verifier_evidence_hash = [0u8; 32];
        batch.verifier_evidence_type = EvidenceType::Pdf;
        batch.verifier_attested_at = None;
        batch.stage = BatchStage::Created;
        batch.created_at = clock.unix_timestamp;
        batch.bump = ctx.bumps.batch;

        emit!(BatchCreated {
            batch: batch.key(),
            farmer: batch.farmer,
            total_weight_kg,
            price_lamports,
            timestamp: clock.unix_timestamp,
        });
        Ok(())
    }

    /// Approved active verifier inspects quality and records inspection fingerprint.
    pub fn attest_batch(
        ctx: Context<AttestBatch>,
        attested_grade: String,
        attested_moisture_note: String,
        evidence_hash: [u8; 32],
        evidence_type: EvidenceType,
    ) -> Result<()> {
        let verifier_profile = &ctx.accounts.verifier_profile;
        require!(
            verifier_profile.role == ActorRole::Verifier && verifier_profile.active,
            HarvestError::UnauthorizedVerifier
        );
        require!(
            !attested_grade.trim().is_empty() && attested_grade.len() <= 32,
            HarvestError::InvalidStringField
        );
        require!(
            attested_moisture_note.len() <= 64,
            HarvestError::InvalidStringField
        );

        let batch = &mut ctx.accounts.batch;
        require!(
            batch.stage == BatchStage::Created,
            HarvestError::InvalidBatchStage
        );

        let clock = Clock::get()?;
        batch.verifier = Some(ctx.accounts.verifier.key());
        batch.attested_grade = attested_grade.clone();
        batch.attested_moisture_note = attested_moisture_note;
        batch.verifier_evidence_hash = evidence_hash;
        batch.verifier_evidence_type = evidence_type;
        batch.verifier_attested_at = Some(clock.unix_timestamp);
        batch.stage = BatchStage::Verified;

        emit!(BatchAttested {
            batch: batch.key(),
            verifier: ctx.accounts.verifier.key(),
            attested_grade,
            timestamp: clock.unix_timestamp,
        });
        Ok(())
    }

    /// Active buyer funds a SOL escrow vault locked to the batch's farmer and asking price.
    pub fn fund_escrow(
        ctx: Context<FundEscrow>,
        amount_lamports: u64,
        delivery_deadline: i64,
        acceptance_window_secs: i64,
    ) -> Result<()> {
        let buyer_profile = &ctx.accounts.buyer_profile;
        require!(
            buyer_profile.role == ActorRole::Buyer && buyer_profile.active,
            HarvestError::UnauthorizedBuyer
        );

        let batch = &mut ctx.accounts.batch;
        require!(
            batch.stage == BatchStage::Verified,
            HarvestError::InvalidBatchStage
        );
        require!(
            ctx.accounts.buyer.key() != batch.farmer,
            HarvestError::BuyerCannotBeFarmer
        );
        require!(
            amount_lamports >= MIN_ESCROW_LAMPORTS,
            HarvestError::EscrowAmountTooSmall
        );
        require!(
            amount_lamports >= batch.price_lamports,
            HarvestError::PriceBelowAsking
        );
        require!(
            acceptance_window_secs >= MIN_WINDOW_SECS
                && acceptance_window_secs <= MAX_WINDOW_SECS,
            HarvestError::InvalidAcceptanceWindow
        );

        let clock = Clock::get()?;
        let max_deadline = clock
            .unix_timestamp
            .checked_add(MAX_DEADLINE_HORIZON_SECS)
            .ok_or(HarvestError::MathOverflow)?;
        require!(
            delivery_deadline > clock.unix_timestamp && delivery_deadline <= max_deadline,
            HarvestError::InvalidDeadline
        );

        system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                system_program::Transfer {
                    from: ctx.accounts.buyer.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                },
            ),
            amount_lamports,
        )?;

        let order = &mut ctx.accounts.order;
        order.batch = batch.key();
        order.farmer = batch.farmer;
        order.buyer = ctx.accounts.buyer.key();
        order.amount_lamports = amount_lamports;
        order.delivery_deadline = delivery_deadline;
        order.acceptance_window_secs = acceptance_window_secs;
        order.delivery_attested = false;
        order.delivery_attested_at = None;
        order.delivery_verifier = None;
        order.disputed = false;
        order.settled = false;
        order.settled_at = None;
        order.vault_bump = ctx.bumps.vault;
        order.bump = ctx.bumps.order;

        batch.stage = BatchStage::EscrowFunded;

        emit!(EscrowFunded {
            order: order.key(),
            batch: batch.key(),
            buyer: order.buyer,
            farmer: order.farmer,
            amount_lamports,
            timestamp: clock.unix_timestamp,
        });
        Ok(())
    }

    /// Stage 1 of delivery confirmation: independent active verifier confirms delivery occurred.
    pub fn attest_delivery(ctx: Context<AttestDelivery>) -> Result<()> {
        let verifier_profile = &ctx.accounts.verifier_profile;
        require!(
            verifier_profile.role == ActorRole::Verifier && verifier_profile.active,
            HarvestError::UnauthorizedVerifier
        );

        let order = &mut ctx.accounts.order;
        let batch = &mut ctx.accounts.batch;
        let verifier_key = ctx.accounts.verifier.key();

        require!(
            verifier_key != batch.farmer && verifier_key != order.buyer,
            HarvestError::VerifierCannotBeParty
        );
        require!(
            !order.settled && !order.disputed,
            HarvestError::OrderCannotBeAttested
        );
        require!(
            !order.delivery_attested,
            HarvestError::DeliveryAlreadyAttested
        );
        require!(
            batch.stage == BatchStage::EscrowFunded,
            HarvestError::InvalidBatchStage
        );

        let clock = Clock::get()?;
        order.delivery_attested = true;
        order.delivery_attested_at = Some(clock.unix_timestamp);
        order.delivery_verifier = Some(verifier_key);
        batch.stage = BatchStage::DeliveryAttested;

        emit!(DeliveryAttested {
            order: order.key(),
            verifier: verifier_key,
            timestamp: clock.unix_timestamp,
        });
        Ok(())
    }

    /// Stage 2A: Buyer accepts delivery immediately and releases escrow to the batch's farmer.
    pub fn accept_delivery(ctx: Context<AcceptDelivery>) -> Result<()> {
        let order = &mut ctx.accounts.order;
        let batch = &mut ctx.accounts.batch;

        require!(
            !order.settled && !order.disputed,
            HarvestError::AlreadySettledOrDisputed
        );
        require!(
            batch.stage == BatchStage::EscrowFunded || batch.stage == BatchStage::DeliveryAttested,
            HarvestError::InvalidBatchStage
        );

        transfer_from_vault(
            &ctx.accounts.vault.to_account_info(),
            &ctx.accounts.farmer.to_account_info(),
            &ctx.accounts.system_program.to_account_info(),
            order.key(),
            order.vault_bump,
            order.amount_lamports,
        )?;

        let clock = Clock::get()?;
        order.settled = true;
        order.settled_at = Some(clock.unix_timestamp);
        batch.stage = BatchStage::Paid;

        emit!(OrderSettled {
            order: order.key(),
            farmer: order.farmer,
            amount_lamports: order.amount_lamports,
            settled_by: ctx.accounts.buyer.key(),
            timestamp: clock.unix_timestamp,
        });
        Ok(())
    }

    /// Stage 2B: After acceptance window passes, anyone can settle if delivery was attested and not disputed.
    pub fn settle_order(ctx: Context<SettleOrder>) -> Result<()> {
        let order = &mut ctx.accounts.order;
        let batch = &mut ctx.accounts.batch;

        require!(
            !order.settled && !order.disputed,
            HarvestError::AlreadySettledOrDisputed
        );
        require!(order.delivery_attested, HarvestError::DeliveryNotAttested);

        let attested_at = order
            .delivery_attested_at
            .ok_or(HarvestError::DeliveryNotAttested)?;
        let clock = Clock::get()?;
        let settle_after = attested_at
            .checked_add(order.acceptance_window_secs)
            .ok_or(HarvestError::MathOverflow)?;
        require!(
            clock.unix_timestamp >= settle_after,
            HarvestError::AcceptanceWindowActive
        );

        transfer_from_vault(
            &ctx.accounts.vault.to_account_info(),
            &ctx.accounts.farmer.to_account_info(),
            &ctx.accounts.system_program.to_account_info(),
            order.key(),
            order.vault_bump,
            order.amount_lamports,
        )?;

        order.settled = true;
        order.settled_at = Some(clock.unix_timestamp);
        batch.stage = BatchStage::Paid;

        emit!(OrderSettled {
            order: order.key(),
            farmer: order.farmer,
            amount_lamports: order.amount_lamports,
            settled_by: ctx.accounts.caller.key(),
            timestamp: clock.unix_timestamp,
        });
        Ok(())
    }

    /// Buyer refund path: if delivery deadline passed without delivery attestation,
    /// returns full vault balance to buyer, resets batch to Verified, and closes order to buyer.
    pub fn refund_buyer(ctx: Context<RefundBuyer>) -> Result<()> {
        let order = &ctx.accounts.order;
        let batch = &mut ctx.accounts.batch;

        require!(
            !order.settled && !order.disputed,
            HarvestError::AlreadySettledOrDisputed
        );
        require!(
            !order.delivery_attested,
            HarvestError::DeliveryAlreadyAttested
        );

        let clock = Clock::get()?;
        require!(
            clock.unix_timestamp >= order.delivery_deadline,
            HarvestError::DeadlineNotReached
        );

        let vault_balance = ctx.accounts.vault.lamports();
        if vault_balance > 0 {
            transfer_from_vault(
                &ctx.accounts.vault.to_account_info(),
                &ctx.accounts.buyer.to_account_info(),
                &ctx.accounts.system_program.to_account_info(),
                order.key(),
                order.vault_bump,
                vault_balance,
            )?;
        }

        batch.stage = BatchStage::Verified;

        emit!(OrderRefunded {
            order: order.key(),
            batch: batch.key(),
            buyer: order.buyer,
            amount_lamports: vault_balance,
            timestamp: clock.unix_timestamp,
        });
        Ok(())
    }

    /// P1: Buyer raises a dispute while delivery is attested and before the acceptance window expires.
    pub fn raise_dispute(ctx: Context<RaiseDispute>) -> Result<()> {
        let order = &mut ctx.accounts.order;

        require!(
            !order.settled && !order.disputed,
            HarvestError::AlreadySettledOrDisputed
        );
        require!(order.delivery_attested, HarvestError::DeliveryNotAttested);

        let attested_at = order
            .delivery_attested_at
            .ok_or(HarvestError::DeliveryNotAttested)?;
        let clock = Clock::get()?;
        let settle_after = attested_at
            .checked_add(order.acceptance_window_secs)
            .ok_or(HarvestError::MathOverflow)?;
        require!(
            clock.unix_timestamp < settle_after,
            HarvestError::AcceptanceWindowElapsed
        );

        order.disputed = true;

        emit!(OrderDisputed {
            order: order.key(),
            buyer: order.buyer,
            timestamp: clock.unix_timestamp,
        });
        Ok(())
    }

    /// P1: Registry authority resolves a disputed order, paying farmer or refunding buyer.
    pub fn resolve_dispute(ctx: Context<ResolveDispute>, pay_farmer: bool) -> Result<()> {
        let order = &mut ctx.accounts.order;
        let batch = &mut ctx.accounts.batch;

        require!(
            order.disputed && !order.settled,
            HarvestError::OrderNotDisputed
        );

        let recipient_info = if pay_farmer {
            ctx.accounts.farmer.to_account_info()
        } else {
            ctx.accounts.buyer.to_account_info()
        };

        let vault_balance = ctx.accounts.vault.lamports();
        if vault_balance > 0 {
            transfer_from_vault(
                &ctx.accounts.vault.to_account_info(),
                &recipient_info,
                &ctx.accounts.system_program.to_account_info(),
                order.key(),
                order.vault_bump,
                vault_balance,
            )?;
        }

        let clock = Clock::get()?;
        order.settled = true;
        order.settled_at = Some(clock.unix_timestamp);
        batch.stage = if pay_farmer {
            BatchStage::Paid
        } else {
            BatchStage::Verified
        };

        emit!(DisputeResolved {
            order: order.key(),
            pay_farmer,
            amount_lamports: vault_balance,
            authority: ctx.accounts.authority.key(),
            timestamp: clock.unix_timestamp,
        });
        Ok(())
    }
}

fn transfer_from_vault<'info>(
    vault: &AccountInfo<'info>,
    recipient: &AccountInfo<'info>,
    system_program: &AccountInfo<'info>,
    order_key: Pubkey,
    vault_bump: u8,
    amount_lamports: u64,
) -> Result<()> {
    let seeds: &[&[u8]] = &[b"vault", order_key.as_ref(), &[vault_bump]];
    let signer_seeds = &[seeds];

    system_program::transfer(
        CpiContext::new_with_signer(
            system_program.clone(),
            system_program::Transfer {
                from: vault.clone(),
                to: recipient.clone(),
            },
            signer_seeds,
        ),
        amount_lamports,
    )
}

#[derive(Accounts)]
pub struct InitializeRegistry<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + RegistryConfig::INIT_SPACE,
        seeds = [b"registry"],
        bump
    )]
    pub registry: Account<'info, RegistryConfig>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct RegisterSelf<'info> {
    #[account(
        init,
        payer = signer,
        space = 8 + ActorProfile::INIT_SPACE,
        seeds = [b"actor", signer.key().as_ref()],
        bump
    )]
    pub profile: Account<'info, ActorProfile>,
    #[account(mut)]
    pub signer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(verifier_wallet: Pubkey)]
pub struct ManageVerifier<'info> {
    #[account(
        seeds = [b"registry"],
        bump = registry.bump,
        has_one = authority
    )]
    pub registry: Account<'info, RegistryConfig>,
    #[account(
        init_if_needed,
        payer = authority,
        space = 8 + ActorProfile::INIT_SPACE,
        seeds = [b"actor", verifier_wallet.as_ref()],
        bump
    )]
    pub verifier_profile: Account<'info, ActorProfile>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct RevokeVerifier<'info> {
    #[account(
        seeds = [b"registry"],
        bump = registry.bump,
        has_one = authority
    )]
    pub registry: Account<'info, RegistryConfig>,
    #[account(
        mut,
        seeds = [b"actor", verifier_profile.wallet.as_ref()],
        bump = verifier_profile.bump
    )]
    pub verifier_profile: Account<'info, ActorProfile>,
    pub authority: Signer<'info>,
}

#[derive(Accounts)]
#[instruction(batch_id: u64)]
pub struct CreateBatch<'info> {
    #[account(
        seeds = [b"actor", farmer.key().as_ref()],
        bump = farmer_profile.bump,
        constraint = farmer_profile.wallet == farmer.key() @ HarvestError::UnauthorizedFarmer
    )]
    pub farmer_profile: Account<'info, ActorProfile>,
    #[account(
        init,
        payer = farmer,
        space = 8 + CropBatch::INIT_SPACE,
        seeds = [b"batch", farmer.key().as_ref(), &batch_id.to_le_bytes()],
        bump
    )]
    pub batch: Account<'info, CropBatch>,
    #[account(mut)]
    pub farmer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct AttestBatch<'info> {
    #[account(
        seeds = [b"actor", verifier.key().as_ref()],
        bump = verifier_profile.bump,
        constraint = verifier_profile.wallet == verifier.key() @ HarvestError::UnauthorizedVerifier
    )]
    pub verifier_profile: Account<'info, ActorProfile>,
    #[account(mut)]
    pub batch: Account<'info, CropBatch>,
    pub verifier: Signer<'info>,
}

#[derive(Accounts)]
pub struct FundEscrow<'info> {
    #[account(
        seeds = [b"actor", buyer.key().as_ref()],
        bump = buyer_profile.bump,
        constraint = buyer_profile.wallet == buyer.key() @ HarvestError::UnauthorizedBuyer
    )]
    pub buyer_profile: Account<'info, ActorProfile>,
    #[account(mut)]
    pub batch: Account<'info, CropBatch>,
    #[account(
        init,
        payer = buyer,
        space = 8 + EscrowOrder::INIT_SPACE,
        seeds = [b"order", batch.key().as_ref()],
        bump
    )]
    pub order: Account<'info, EscrowOrder>,
    /// CHECK: System-owned zero-data PDA vault holding escrow SOL
    #[account(
        mut,
        seeds = [b"vault", order.key().as_ref()],
        bump
    )]
    pub vault: SystemAccount<'info>,
    #[account(mut)]
    pub buyer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct AttestDelivery<'info> {
    #[account(
        seeds = [b"actor", verifier.key().as_ref()],
        bump = verifier_profile.bump,
        constraint = verifier_profile.wallet == verifier.key() @ HarvestError::UnauthorizedVerifier
    )]
    pub verifier_profile: Account<'info, ActorProfile>,
    #[account(mut)]
    pub batch: Account<'info, CropBatch>,
    #[account(
        mut,
        seeds = [b"order", batch.key().as_ref()],
        bump = order.bump,
        has_one = batch
    )]
    pub order: Account<'info, EscrowOrder>,
    pub verifier: Signer<'info>,
}

#[derive(Accounts)]
pub struct AcceptDelivery<'info> {
    #[account(mut)]
    pub batch: Account<'info, CropBatch>,
    #[account(
        mut,
        seeds = [b"order", batch.key().as_ref()],
        bump = order.bump,
        has_one = batch,
        has_one = buyer,
        has_one = farmer
    )]
    pub order: Account<'info, EscrowOrder>,
    /// CHECK: System-owned zero-data vault PDA
    #[account(
        mut,
        seeds = [b"vault", order.key().as_ref()],
        bump = order.vault_bump
    )]
    pub vault: SystemAccount<'info>,
    /// CHECK: Enforced via order.has_one = farmer and batch.farmer == farmer.key()
    #[account(
        mut,
        constraint = farmer.key() == batch.farmer @ HarvestError::InvalidFarmerPayout
    )]
    pub farmer: UncheckedAccount<'info>,
    pub buyer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SettleOrder<'info> {
    #[account(mut)]
    pub batch: Account<'info, CropBatch>,
    #[account(
        mut,
        seeds = [b"order", batch.key().as_ref()],
        bump = order.bump,
        has_one = batch,
        has_one = farmer
    )]
    pub order: Account<'info, EscrowOrder>,
    /// CHECK: System-owned zero-data vault PDA
    #[account(
        mut,
        seeds = [b"vault", order.key().as_ref()],
        bump = order.vault_bump
    )]
    pub vault: SystemAccount<'info>,
    /// CHECK: Enforced via order.has_one = farmer and batch.farmer == farmer.key()
    #[account(
        mut,
        constraint = farmer.key() == batch.farmer @ HarvestError::InvalidFarmerPayout
    )]
    pub farmer: UncheckedAccount<'info>,
    pub caller: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct RefundBuyer<'info> {
    #[account(mut)]
    pub batch: Account<'info, CropBatch>,
    #[account(
        mut,
        close = buyer,
        seeds = [b"order", batch.key().as_ref()],
        bump = order.bump,
        has_one = batch,
        has_one = buyer
    )]
    pub order: Account<'info, EscrowOrder>,
    /// CHECK: System-owned zero-data vault PDA
    #[account(
        mut,
        seeds = [b"vault", order.key().as_ref()],
        bump = order.vault_bump
    )]
    pub vault: SystemAccount<'info>,
    #[account(mut)]
    pub buyer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct RaiseDispute<'info> {
    #[account(
        mut,
        seeds = [b"order", order.batch.as_ref()],
        bump = order.bump,
        has_one = buyer
    )]
    pub order: Account<'info, EscrowOrder>,
    pub buyer: Signer<'info>,
}

#[derive(Accounts)]
pub struct ResolveDispute<'info> {
    #[account(
        seeds = [b"registry"],
        bump = registry.bump,
        has_one = authority
    )]
    pub registry: Account<'info, RegistryConfig>,
    #[account(mut)]
    pub batch: Account<'info, CropBatch>,
    #[account(
        mut,
        seeds = [b"order", batch.key().as_ref()],
        bump = order.bump,
        has_one = batch,
        has_one = buyer,
        has_one = farmer
    )]
    pub order: Account<'info, EscrowOrder>,
    /// CHECK: System-owned zero-data vault PDA
    #[account(
        mut,
        seeds = [b"vault", order.key().as_ref()],
        bump = order.vault_bump
    )]
    pub vault: SystemAccount<'info>,
    /// CHECK: Enforced via order.has_one = farmer and batch.farmer == farmer.key()
    #[account(
        mut,
        constraint = farmer.key() == batch.farmer @ HarvestError::InvalidFarmerPayout
    )]
    pub farmer: UncheckedAccount<'info>,
    /// CHECK: Enforced via order.has_one = buyer
    #[account(mut)]
    pub buyer: UncheckedAccount<'info>,
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[account]
#[derive(InitSpace)]
pub struct RegistryConfig {
    pub authority: Pubkey,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct ActorProfile {
    pub wallet: Pubkey,
    pub role: ActorRole,
    pub active: bool,
    pub approver: Pubkey,
    pub registered_at: i64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct CropBatch {
    pub batch_id: u64,
    pub farmer: Pubkey,
    #[max_len(16)]
    pub crop_type: String,
    pub price_lamports: u64,
    pub bag_count: u32,
    pub bag_weight_kg: u32,
    pub total_weight_kg: u64,
    pub harvest_date: i64,
    #[max_len(64)]
    pub location: String,
    #[max_len(32)]
    pub grade: String,
    #[max_len(64)]
    pub moisture_note: String,
    pub farmer_evidence_hash: [u8; 32],
    pub farmer_evidence_type: EvidenceType,
    pub farmer_evidence_at: i64,
    pub verifier: Option<Pubkey>,
    #[max_len(32)]
    pub attested_grade: String,
    #[max_len(64)]
    pub attested_moisture_note: String,
    pub verifier_evidence_hash: [u8; 32],
    pub verifier_evidence_type: EvidenceType,
    pub verifier_attested_at: Option<i64>,
    pub stage: BatchStage,
    pub created_at: i64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct EscrowOrder {
    pub batch: Pubkey,
    pub farmer: Pubkey,
    pub buyer: Pubkey,
    pub amount_lamports: u64,
    pub delivery_deadline: i64,
    pub acceptance_window_secs: i64,
    pub delivery_attested: bool,
    pub delivery_attested_at: Option<i64>,
    pub delivery_verifier: Option<Pubkey>,
    pub disputed: bool,
    pub settled: bool,
    pub settled_at: Option<i64>,
    pub vault_bump: u8,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum ActorRole {
    Farmer,
    Buyer,
    Verifier,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum EvidenceType {
    Photo,
    Pdf,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum BatchStage {
    Created,
    Verified,
    EscrowFunded,
    DeliveryAttested,
    Paid,
}

#[event]
pub struct ActorRegistered {
    pub wallet: Pubkey,
    pub role: ActorRole,
    pub active: bool,
    pub timestamp: i64,
}

#[event]
pub struct VerifierStatusChanged {
    pub wallet: Pubkey,
    pub active: bool,
    pub authority: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct BatchCreated {
    pub batch: Pubkey,
    pub farmer: Pubkey,
    pub total_weight_kg: u64,
    pub price_lamports: u64,
    pub timestamp: i64,
}

#[event]
pub struct BatchAttested {
    pub batch: Pubkey,
    pub verifier: Pubkey,
    pub attested_grade: String,
    pub timestamp: i64,
}

#[event]
pub struct EscrowFunded {
    pub order: Pubkey,
    pub batch: Pubkey,
    pub buyer: Pubkey,
    pub farmer: Pubkey,
    pub amount_lamports: u64,
    pub timestamp: i64,
}

#[event]
pub struct DeliveryAttested {
    pub order: Pubkey,
    pub verifier: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct OrderSettled {
    pub order: Pubkey,
    pub farmer: Pubkey,
    pub amount_lamports: u64,
    pub settled_by: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct OrderRefunded {
    pub order: Pubkey,
    pub batch: Pubkey,
    pub buyer: Pubkey,
    pub amount_lamports: u64,
    pub timestamp: i64,
}

#[event]
pub struct OrderDisputed {
    pub order: Pubkey,
    pub buyer: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct DisputeResolved {
    pub order: Pubkey,
    pub pay_farmer: bool,
    pub amount_lamports: u64,
    pub authority: Pubkey,
    pub timestamp: i64,
}

#[error_code]
pub enum HarvestError {
    #[msg("Only the hardcoded ADMIN_PUBKEY can initialize the registry.")]
    UnauthorizedAdmin,
    #[msg("Verifiers cannot self-register; registry admin approval is required.")]
    VerifierRequiresAdminApproval,
    #[msg("Account is not a verifier.")]
    NotAVerifier,
    #[msg("Existing Farmer or Buyer profile cannot be converted into a Verifier.")]
    CannotConvertActorRole,
    #[msg("Unauthorized or inactive farmer.")]
    UnauthorizedFarmer,
    #[msg("Unauthorized or inactive verifier.")]
    UnauthorizedVerifier,
    #[msg("Unauthorized or inactive buyer.")]
    UnauthorizedBuyer,
    #[msg("Bag count and bag weight must be greater than zero.")]
    InvalidQuantity,
    #[msg("String field is empty or exceeds max length.")]
    InvalidStringField,
    #[msg("Arithmetic overflow.")]
    MathOverflow,
    #[msg("Batch is not in the required stage for this action.")]
    InvalidBatchStage,
    #[msg("Buyer wallet cannot be the same as the farmer wallet.")]
    BuyerCannotBeFarmer,
    #[msg("Escrow amount must be at least 0.001 SOL.")]
    EscrowAmountTooSmall,
    #[msg("Escrow amount is below the farmer's asking price.")]
    PriceBelowAsking,
    #[msg("Acceptance window must be between 30 seconds and 30 days.")]
    InvalidAcceptanceWindow,
    #[msg("Delivery deadline must be in the future and within 90 days.")]
    InvalidDeadline,
    #[msg("Order cannot be attested because it is already settled or disputed.")]
    OrderCannotBeAttested,
    #[msg("Verifier cannot be the farmer or buyer on the same order.")]
    VerifierCannotBeParty,
    #[msg("Delivery has already been attested.")]
    DeliveryAlreadyAttested,
    #[msg("Order is already settled or disputed.")]
    AlreadySettledOrDisputed,
    #[msg("Delivery must be attested before this action.")]
    DeliveryNotAttested,
    #[msg("Acceptance window has not elapsed yet.")]
    AcceptanceWindowActive,
    #[msg("Acceptance window has already elapsed; dispute is no longer allowed.")]
    AcceptanceWindowElapsed,
    #[msg("Delivery deadline has not passed yet for a buyer refund.")]
    DeadlineNotReached,
    #[msg("Order is not currently disputed.")]
    OrderNotDisputed,
    #[msg("Payout wallet must match the farmer on the batch.")]
    InvalidFarmerPayout,
}
