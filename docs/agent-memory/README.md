# HarvestRail Agent Memory

This directory is the durable work journal for agents and future sessions.

- `PROJECT_CONTEXT.md` - stable repository facts, architecture, commands and verified configuration.
- `PROGRESS.md` - the phase checklist and the required `RESUME HERE` handoff block.
- `SESSION_LOG.md` - append-only chronological work history.
- `DECISIONS.md` - numbered product and engineering decisions.
- `HUMAN_TODO.md` - actions that require human credentials or real-world choices.
- `KNOWN_ISSUES.md` - verified bugs, blockers and failed approaches.

Protocol:
1. Read `PROGRESS.md`, the last 3 `SESSION_LOG.md` entries, `HUMAN_TODO.md` and `KNOWN_ISSUES.md` at the start of every session.
2. Complete work in small tasks.
3. After each task, update `PROGRESS.md`, append `SESSION_LOG.md`, and refresh the `RESUME HERE` block.
4. Checkpoint after every task, every 3 files, before long-running commands, and before stopping.
5. Verify with real commands and record the exact result.
