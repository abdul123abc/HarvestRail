# Agent rules for HarvestRail
1. At the start of every session: read docs/agent-memory/PROGRESS.md (the RESUME HERE block), the last 3 entries of SESSION_LOG.md, HUMAN_TODO.md and KNOWN_ISSUES.md. Do not redo finished work or re-audit the whole repo.
2. Work in small tasks. After EACH task: update PROGRESS.md, append to SESSION_LOG.md, refresh RESUME HERE.
3. Verify before claiming. Run the build/typecheck/tests and record the real result. If you did not run it, write UNVERIFIED. Never say something works unless you checked.
4. Never write secrets into any file: no API keys, seed phrases, private keys, or full .env contents. Use environment variable NAMES only. Never commit .env.
5. Do not fabricate data: no invented prices, transaction links, program IDs, testimonials, or metrics. Placeholders must say TODO.
6. If a task fails twice, log it in KNOWN_ISSUES.md, move to the next task, and tell the human in the final message.
7. Keep the build green at the end of every phase. Commit locally after each phase with a clear message. Do not push or force-push unless the human asks.
8. Keep UI language plain and simple (no blockchain jargon on primary screens).
