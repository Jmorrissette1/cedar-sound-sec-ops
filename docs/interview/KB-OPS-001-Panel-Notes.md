# Event ingestion & correlation — panel notes

**Reference:** [Operator runbook](../../docs/kb/EVENT-INGESTION.md)
**Evidence status:** MVP procedure

## How to explain it

I preserve source, event ID and UTC timestamp, deduplicate imported records and separate observed events from conclusions. I do not claim real-time monitoring from a snapshot.

## Engineering workflow

1. Collect approved records and sanitize aliases.
2. Import bounded JSON and inspect the event timeline.
3. Replay to check deduplication; export the combined snapshot.

## Evidence available

Event ingestion module and sample data are available; software/Intune lab evidence exists separately.

## Limits and next checks

Continuous forwarding, server retention and complete live collector coverage not established.
