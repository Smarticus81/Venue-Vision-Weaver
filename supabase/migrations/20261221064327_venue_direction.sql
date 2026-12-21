-- Additive and safe before either server version. Legacy sessions stay photo-only.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.couple_sessions
  ADD COLUMN IF NOT EXISTS reel_direction TEXT,
  ADD COLUMN IF NOT EXISTS height_difference_cm INTEGER;
COMMIT;
