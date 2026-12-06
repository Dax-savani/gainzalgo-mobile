-- Support hourly and daily windows in the same counter table.
-- Existing DATE values cast cleanly to TEXT (YYYY-MM-DD).
ALTER TABLE email_rate_limits
  ALTER COLUMN window_start TYPE TEXT USING window_start::text;
