-- Phase 7: Human-readable category event codes (TECH-01, SPORTS-01, etc.)

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS event_code VARCHAR(24);

CREATE UNIQUE INDEX IF NOT EXISTS uq_events_event_code
  ON events (event_code)
  WHERE event_code IS NOT NULL;
