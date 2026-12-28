# Solo Console reliability work plan

1. Correct shared listener lifetime and replay behavior, then cover duplicate subscriptions, synchronous errors, teardown and retries.
2. Protect account transitions from stale profiles and task snapshots, and verify per-user Firestore rules with emulator tests.
3. Exercise offline writes, reconnect and concurrent updates against the Firestore emulator. Document the real conflict model and its limits.
4. Run unit, integration, security and production build checks; repair blockers within the project.
5. Provide reproducible local demo and a synthetic benchmark, with observed measurements and exact test commands.

The Firebase emulator and synthetic accounts are used for local verification. Real-device validation and production cloud configuration require external access.
