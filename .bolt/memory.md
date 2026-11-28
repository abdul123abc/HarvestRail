# Project memory

## Product intent & audience

- **HarvestRail**: Solana-based escrow app for crop batches, likely for agricultural supply-chain participants.
- Core roles: Admin, Cooperative, Inspector, Buyer — each with a distinct role view.
- Includes a practice mode and voice entry feature.
- Onboarding/first-time visitor comprehension is a priority.

## Brand personality & voice

- Practical and process-oriented; emphasizes trust and clarity in multi-party transactions.
- Educational tone for first-time users (explains the end-to-end flow before role selection).
- Plain-language explanations preferred over jargon.

## Visual design & UX direction

- Role picker is the primary entry surface; now structured as a full landing-style page:
  - **Hero**: plain-language explanation of what HarvestRail does — what gets recorded, who confirms it, why neither side goes first; includes "Runs on Solana Devnet" badge and pointer to Practice mode.
  - **"How a sale works"**: five flow steps as numbered cards with one-line descriptions (Cooperative logs batch → Inspector confirms quality → Buyer locks SOL → Inspector confirms delivery → Cooperative gets paid); payout step highlighted.
  - **"Why the money is safe"**: three trust cards — escrow vault, accountable inspector signatures, tamper-proof on-chain records.
  - **"I am a:"** role selection section with four role cards as the main call-to-action.
- Notification UX: success toasts auto-dismiss after ~10s; errors persist until manually dismissed.
- Batch selection currently uses a dropdown — identified as candidate for visual batch cards.
- No empty-state illustration for zero-batch screens yet — flagged as a candidate improvement.
- Build verification (Vite) is expected after UI changes.

## Decisions, constraints & rationale

- Framework: Vite + React.
- Success vs. error notifications handled asymmetrically: successes are low-friction/auto-dismissing to keep the workspace tidy during multi-step demos; errors require explicit dismissal for reliability.
- Entry screen enriched in place rather than adding a separate onboarding route — keeps first-time education contextual to role selection.
- Changes kept focused and incrementally shippable; assistant proposes 1–2 high-impact improvements per pass.

## Open questions & assumptions

- Convert batch selector dropdown into visual batch cards? (suggested follow-up, still pending)
- Add empty-state illustrations when no batches exist? (suggested follow-up, still pending)
- Details of practice mode and voice entry not yet explored — scope and UI unknown.
- Responsive/accessibility requirements not yet specified.