# HarvestRail Decisions

## D1 - Durable agent memory is repository-owned
- Date: 2026-11-28
- Decision: Store continuity, progress and decisions in `docs/agent-memory/` and repository instruction files.
- Reason: The master prompt requires work to survive context loss and future sessions.
- Alternatives rejected: Relying only on chat history or session artifacts.

## D2 - Unverified facts stay explicit
- Date: 2026-11-28
- Decision: Mark program deployment, IDLs, network behavior and README claims as TODO or UNVERIFIED until repository evidence is inspected.
- Reason: The master prompt forbids fabricated program IDs, URLs, prices and metrics.
- Alternatives rejected: Assuming the live site or README is authoritative.

## D3 - Use legacy npm peer resolution only as an audited install workaround
- Date: 2026-11-28
- Decision: The Phase 0 build used `npm install --legacy-peer-deps --no-audit --no-fund` because normal npm install conflicts on Vite/esbuild peers.
- Reason: It allowed the existing repository to install and verify without changing dependency versions speculatively.
- Alternatives rejected: Changing Vite or esbuild versions without a separate compatibility decision.

## D4 - Default to English and honest voice fallback
- Date: 2026-11-28
- Decision: ElevenLabs speech features are implemented for English-first use, and no Hausa, Yoruba or Nigerian Pidgin support is claimed.
- Reason: Local-language support was not tested.
- Alternatives rejected: Claiming language support based only on provider model availability.

## D5 - Align esbuild with Vite 8
- Date: 2026-11-28
- Decision: Update the esbuild dev dependency to `^0.28.0` so normal npm resolution satisfies Vite 8 peer requirements.
- Reason: Phase 0 normal install failed with esbuild 0.25.12.
- Alternatives rejected: Keeping legacy-peer-deps as the permanent install path.
